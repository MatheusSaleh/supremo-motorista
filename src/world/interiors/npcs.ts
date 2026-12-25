// NPCs internos (interiores I3, #29): quem dá corpo à cadeia de burocracia (data/bureaucracy).
// - NPCs com papel são do elenco (data/elenco.ts, um personagem por papel): de pé em
//   idle (Avatar) ou sentados na pose `Sitting` congelada (como o motorista ao volante: o mixer
//   roda uma vez e para — pose pronta, custo zero por frame).
// - Figurantes da espera são os bonecos baratos estilo Pedestrians (4 InstancedMesh), sentados.
// - O painel de senhas é um canvas por saguão, redesenhado só quando o número muda.
// Desempenho: saguões montam preguiçosamente ao aproximar e somem de longe; os andares de bolso
// montam ao entrar e desmontam ao sair (como os colisores do InteriorManager); no máximo
// MAX_ANIMATED_NPCS mixers rodam ao mesmo tempo — os de pé mais perto do jogador.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Config } from '../../config';
import { t } from '../../core/i18n';
import { createRng } from '../../core/random';
import {
  BureaucracyChain,
  MAX_ANIMATED_NPCS,
  SECURITY_COOLDOWN_S,
  SECURITY_RADIUS,
  formatTicket,
  type NpcLine,
  type NpcRole,
} from '../../data/bureaucracy';
import { Avatar } from '../../player/Avatar';
import type { CharacterAsset } from '../../player/CharacterAsset';
import { createPlayerState, type PlayerState } from '../../player/PlayerState';
import { CROWD_HIP, CROWD_LEG_X, crowdGeometry } from '../../player/cabecudo';
import { ELENCO, variantOf, type Persona } from '../../data/elenco';
import type { LobbyAnchors } from '../Level';
import type { InteriorManager } from './InteriorManager';
import type { NpcSpot, SeatSpot } from './kit';

/** Alvo do E ao alcance (NPC com papel ou o totem de senhas). */
export interface NpcTarget {
  kind: 'npc' | 'ticket';
  role?: NpcRole;
  building: string;
  x: number;
  y: number;
  z: number;
}

/** Aviso para a tela (o Game mostra como toast) gerado pela cadeia. */
export interface NpcEvent {
  kind: 'toast' | 'sound' | 'chainDone';
  text?: string;
  sound?: 'uiConfirm' | 'uiNotify';
  /** chainDone: prédio onde o documento foi entregue ao jogador (o despacho, I4, escuta isto). */
  building?: string;
}

/**
 * Quem pode tomar a conversa da cadeia (o despacho da I4: entregar o papel no destino). Devolve a
 * fala, ou null para deixar a conversa com a cadeia de burocracia.
 */
export type NpcTalkInterceptor = (role: NpcRole, building: string) => { line: NpcLine; advanced: boolean } | null;

const TALK_RADIUS = 2.3;
const TICKET_RADIUS = 1.8;
/** Distância (m) para montar/mostrar os NPCs de um saguão contínuo. */
const LOBBY_RANGE = 80;
/** Além disto (m) o mixer de um NPC de pé não avança (pose congelada onde parou). */
const ANIM_RANGE = 35;
/** Figurantes sentados por saguão/andar, no máximo. */
const MAX_EXTRAS = 8;
/** Altura do quadril sentado (m): topo do assento das cadeiras do kit (~0,49) + folga. */
const SEAT_HIP_Y = 0.53;

interface Rig {
  role: NpcRole;
  building: string;
  x: number;
  y: number;
  z: number;
  baseYaw: number;
  seated: boolean;
  root: THREE.Object3D;
  /** De pé: o Avatar (com mixer). Sentado: null (pose congelada no `root`). */
  avatar: Avatar | null;
  state: PlayerState | null;
  collider: RAPIER.Collider | null;
}

interface LobbySet {
  anchors: LobbyAnchors;
  group: THREE.Group;
  rigs: Rig[];
  extras: SeatedExtras;
  panel: TicketPanelMesh;
  built: boolean;
}

export class InteriorNpcs {
  /** A cadeia de atendimento do jogador (uma só; a senha amarra o prédio). */
  readonly chain = new BureaucracyChain(createRng(29029));
  private readonly lobbies: LobbySet[] = [];
  private pocket: { spaceId: string; group: THREE.Group; rigs: Rig[]; extras: SeatedExtras } | null = null;
  private bubbleState: { text: string; x: number; y: number; z: number; ttl: number } | null = null;
  private readonly events: NpcEvent[] = [];
  private securityCooldown = 0;
  /** Despacho (I4): conversa que vem antes da cadeia (null = só a cadeia). */
  interceptor: NpcTalkInterceptor | null = null;
  /** Quantos mixers avançaram no último frame (teto: MAX_ANIMATED_NPCS). */
  animatedLastFrame = 0;

  constructor(
    private readonly character: CharacterAsset | null,
    private readonly cfg: Config,
    private readonly physics: RAPIER.World,
    private readonly cityScene: THREE.Scene,
    private readonly interiors: InteriorManager,
    lobbyAnchors: readonly LobbyAnchors[],
  ) {
    for (const anchors of lobbyAnchors) {
      const group = new THREE.Group();
      group.name = `npcs-${anchors.building}`;
      group.visible = false;
      this.cityScene.add(group);
      this.lobbies.push({ anchors, group, rigs: [], extras: new SeatedExtras(), panel: new TicketPanelMesh(anchors.panel), built: false });
    }
  }

  /** Balão de fala ativo (texto + ponto do mundo acima da cabeça de quem fala), ou null. */
  get bubble(): { text: string; x: number; y: number; z: number } | null {
    return this.bubbleState;
  }

  /** NPC/totem ao alcance do E (o mais perto), no contexto atual (bolso ou cidade). */
  near(feet: THREE.Vector3Like): NpcTarget | null {
    let best: NpcTarget | null = null;
    let bestD = Infinity;
    const consider = (target: NpcTarget, radius: number) => {
      const d = Math.hypot(feet.x - target.x, feet.z - target.z);
      if (d <= radius && d < bestD && Math.abs(feet.y - target.y) < 2) {
        best = target;
        bestD = d;
      }
    };
    if (this.interiors.inside) {
      for (const r of this.pocket?.rigs ?? []) consider({ kind: 'npc', role: r.role, building: r.building, x: r.x, y: r.y, z: r.z }, TALK_RADIUS);
    } else {
      for (const l of this.lobbies) {
        if (!l.group.visible) continue;
        for (const r of l.rigs) consider({ kind: 'npc', role: r.role, building: r.building, x: r.x, y: r.y, z: r.z }, TALK_RADIUS);
        const tk = l.anchors.ticket;
        consider({ kind: 'ticket', building: l.anchors.building, x: tk.x, y: tk.y, z: tk.z }, TICKET_RADIUS);
      }
    }
    return best;
  }

  /** Apertou E num alvo: conversa (ou tira a senha) e levanta o balão de fala. */
  interact(target: NpcTarget): void {
    if (target.kind === 'ticket') {
      const { line, taken } = this.chain.takeTicket(target.building);
      // Quem "fala" é a protocolista daquele saguão; sem ela, o balão sai do próprio totem.
      const proto = this.lobbies.find((l) => l.anchors.building === target.building)?.rigs.find((r) => r.role === 'protocolista');
      this.say(line, proto ? { x: proto.x, y: proto.y + 2.05, z: proto.z } : { x: target.x, y: target.y + 1.7, z: target.z });
      if (taken) {
        this.events.push({ kind: 'sound', sound: 'uiConfirm' });
        this.toastHint();
      }
      return;
    }
    const rig = this.rigOf(target);
    const at = { x: target.x, y: target.y + (rig?.seated ? 1.55 : 2.05), z: target.z };
    const taken = this.interceptor?.(target.role!, target.building);
    if (taken) {
      this.say(taken.line, at);
      if (taken.advanced) this.events.push({ kind: 'sound', sound: 'uiConfirm' });
      return;
    }
    const result = this.chain.talk(target.role!, target.building);
    this.say(result.line, at);
    if (result.advanced) {
      this.events.push({ kind: 'sound', sound: 'uiConfirm' });
      this.toastHint();
    }
    if (result.completed) this.events.push({ kind: 'chainDone', building: target.building });
  }

  /** Avisos gerados desde o último frame (o Game esvazia a cada frame). */
  drainEvents(): NpcEvent[] {
    return this.events.splice(0);
  }

  /** Abandona o atendimento em curso (fim do expediente, menu principal). */
  resetChain(): void {
    this.chain.reset();
    this.bubbleState = null;
  }

  /** Debug: o painel chama a senha do jogador na próxima virada. */
  callMineNow(): void {
    this.chain.callMineNow();
  }

  /** Contadores para depuração/teste no jogo. */
  stats(): { lobbiesBuilt: number; lobbyNpcs: number; pocketNpcs: number; extras: number; animated: number } {
    return {
      lobbiesBuilt: this.lobbies.filter((l) => l.built).length,
      lobbyNpcs: this.lobbies.reduce((n, l) => n + l.rigs.length, 0),
      pocketNpcs: this.pocket?.rigs.length ?? 0,
      extras: this.lobbies.reduce((n, l) => n + l.extras.count, 0) + (this.pocket?.extras.count ?? 0),
      animated: this.animatedLastFrame,
    };
  }

  /**
   * Por frame (só com a simulação rodando): painel, montagem preguiçosa, mixers dos mais perto,
   * NPCs de pé virando para o jogador e o segurança reclamando de quem corre (sem impedir).
   */
  update(dt: number, feet: THREE.Vector3Like, running: boolean): void {
    // Painel de senhas: chama todo mundo, menos você — até chamar você.
    const tick = this.chain.tickPanel(dt);
    if (tick.called !== null) for (const l of this.lobbies) if (l.built) l.panel.setNumber(tick.called);
    if (tick.calledMine) {
      this.events.push({ kind: 'sound', sound: 'uiNotify' });
      this.toastHint();
    }
    if (this.bubbleState && (this.bubbleState.ttl -= dt) <= 0) this.bubbleState = null;
    this.securityCooldown = Math.max(0, this.securityCooldown - dt);

    // Conjunto ativo: o andar de bolso (se dentro) ou os saguões ao alcance.
    const active: Rig[] = [];
    if (this.interiors.inside) {
      this.syncPocket();
      if (this.pocket) active.push(...this.pocket.rigs);
    } else {
      if (this.pocket) this.clearPocket();
      for (const l of this.lobbies) {
        const c = l.anchors.ticket;
        const near = Math.hypot(feet.x - c.x, feet.z - c.z) < LOBBY_RANGE && Math.abs(feet.y - c.y) < 12;
        if (near && !l.built) this.buildLobby(l);
        l.group.visible = near && l.built;
        if (l.group.visible) active.push(...l.rigs);
      }
    }

    // Mixers: só os de pé mais perto, até o teto por andar/saguão.
    const standing = active
      .filter((r) => r.avatar && Math.hypot(feet.x - r.x, feet.z - r.z) < ANIM_RANGE)
      .sort((a, b) => Math.hypot(feet.x - a.x, feet.z - a.z) - Math.hypot(feet.x - b.x, feet.z - b.z));
    this.animatedLastFrame = 0;
    for (const r of standing.slice(0, MAX_ANIMATED_NPCS)) {
      // Perto do jogador, vira para ele (conversa de balcão, não com a parede).
      const d = Math.hypot(feet.x - r.x, feet.z - r.z);
      const target = d < 5 ? Math.atan2(feet.x - r.x, feet.z - r.z) : r.baseYaw;
      const s = r.state!;
      s.yaw += wrapPi(target - s.yaw) * Math.min(1, dt * 6);
      r.avatar!.update(dt, s);
      this.animatedLastFrame++;
    }

    // Segurança: correr aqui dentro rende reclamação, nunca impedimento.
    if (running && this.securityCooldown <= 0 && !this.bubbleState) {
      const guard = active.find((r) => r.role === 'seguranca' && Math.hypot(feet.x - r.x, feet.z - r.z) < SECURITY_RADIUS && Math.abs(feet.y - r.y) < 2);
      if (guard) {
        this.say(this.chain.securityLine(), { x: guard.x, y: guard.y + 2.05, z: guard.z });
        this.securityCooldown = SECURITY_COOLDOWN_S;
      }
    }
  }

  dispose(): void {
    this.clearPocket();
    for (const l of this.lobbies) {
      for (const r of l.rigs) this.disposeRig(r);
      l.extras.dispose();
      l.panel.dispose();
      l.group.removeFromParent();
    }
    this.lobbies.length = 0;
  }

  // ---------------------------------------------------------------- montagem

  private buildLobby(l: LobbySet): void {
    l.built = true;
    for (const s of l.anchors.npcs) l.rigs.push(this.makeRig(s.role, sameRole(l.rigs, s.role), l.anchors.building, s.x, s.y, s.z, s.yaw, s.seated, l.group));
    l.extras.fill(l.anchors.seats, hashCode(l.anchors.building));
    l.group.add(l.extras.root, l.panel.mesh);
    l.panel.setNumber(this.chain.called);
  }

  /** Monta/desmonta os NPCs do andar de bolso conforme o espaço atual. */
  private syncPocket(): void {
    const spaceId = this.interiors.spaceId;
    if (this.pocket?.spaceId === spaceId) return;
    this.clearPocket();
    const origin = this.interiors.origin;
    if (!spaceId || !origin) return;
    const group = new THREE.Group();
    group.name = `npcs-${spaceId}`;
    this.interiors.scene.add(group);
    const building = this.interiors.buildingId;
    const rigs: Rig[] = [];
    for (const s of this.interiors.npcSpots as readonly NpcSpot[]) {
      rigs.push(this.makeRig(s.role, sameRole(rigs, s.role), building, origin.x + s.x, origin.y + s.y, origin.z + s.z, s.yaw, s.seated, group));
    }
    const extras = new SeatedExtras();
    extras.fill(
      this.interiors.seatSpots.map((s: SeatSpot) => ({ x: origin.x + s.x, y: origin.y + s.y, z: origin.z + s.z, yaw: s.yaw })),
      hashCode(spaceId),
    );
    group.add(extras.root);
    this.pocket = { spaceId, group, rigs, extras };
  }

  private clearPocket(): void {
    if (!this.pocket) return;
    for (const r of this.pocket.rigs) this.disposeRig(r);
    this.pocket.extras.dispose();
    this.pocket.group.removeFromParent();
    this.pocket = null;
  }

  /** `twin`: quantos do mesmo papel já estão no lugar (cada um ganha outra cara). */
  private makeRig(role: NpcRole, twin: number, building: string, x: number, y: number, z: number, yaw: number, seated: boolean, parent: THREE.Object3D): Rig {
    const who = variantOf(ELENCO[role], twin);
    const asset = this.character;
    const rig: Rig = { role, building, x, y, z, baseYaw: yaw, seated, root: new THREE.Group(), avatar: null, state: null, collider: null };
    if (seated && asset) {
      rig.root = this.seatedBody(asset, who);
    } else {
      const avatar = new Avatar(asset, this.cfg, who);
      const state = createPlayerState(`npc-${role}`, role);
      Object.assign(state, { x, y, z, yaw });
      avatar.update(0.01, state); // pose inicial já no lugar, mesmo antes do primeiro frame animado
      rig.avatar = avatar;
      rig.state = state;
      rig.root = avatar.root;
      if (seated) rig.root.position.y = y; // sem modelo (placeholder): em pé junto à cadeira, e segue o jogo
    }
    rig.root.position.set(x, y, z);
    if (!rig.avatar) rig.root.rotation.y = yaw;
    parent.add(rig.root);
    // Corpo parado: o Josué não atravessa quem trabalha (figurantes ficam nas cadeiras, que já colidem).
    rig.collider = this.physics.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.32).setTranslation(x, y + 0.87, z));
    return rig;
  }

  /** Clone sentado: pose final do clip `Sitting`, com o quadril assentado na altura da cadeira. */
  private seatedBody(asset: CharacterAsset, who: Persona): THREE.Group {
    const body = cloneSkinned(asset.template);
    asset.dress(body, who);
    const root = new THREE.Group();
    root.add(body);
    const c = this.cfg.character;
    const clip = asset.clips.find((cl) => cl.name.toLowerCase().includes(c.sitClip.toLowerCase()));
    if (clip) {
      const mixer = new THREE.AnimationMixer(body);
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
      // Pose final, parada. O mixer é só descartado: parar a ação devolveria os ossos à pose de repouso (em T).
      mixer.update(clip.duration + 0.01);
    }
    // Assenta: desloca o corpo para o quadril cair na altura do assento, centrado na cadeira.
    const hipsName = c.hipsBone;
    const hips = body.getObjectByName(hipsName) ?? body.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(hipsName));
    if (hips) {
      root.updateMatrixWorld(true);
      const p = hips.getWorldPosition(new THREE.Vector3());
      body.position.x -= p.x;
      body.position.z -= p.z;
      body.position.y += SEAT_HIP_Y - p.y;
    }
    return root;
  }

  private disposeRig(r: Rig): void {
    if (r.collider) this.physics.removeCollider(r.collider, false);
    if (r.avatar) r.avatar.dispose();
    else r.root.removeFromParent();
  }

  private rigOf(target: NpcTarget): Rig | undefined {
    const sets = this.interiors.inside ? [this.pocket?.rigs ?? []] : this.lobbies.map((l) => l.rigs);
    for (const rigs of sets) {
      const r = rigs.find((x) => x.role === target.role && x.building === target.building && Math.hypot(x.x - target.x, x.z - target.z) < 0.5);
      if (r) return r;
    }
    return undefined;
  }

  private say(line: NpcLine, at: { x: number; y: number; z: number }): void {
    const text = t(line.key, line.params);
    this.bubbleState = { text, ...at, ttl: Math.min(6, 2.4 + text.length * 0.045) };
  }

  private toastHint(): void {
    const hint = this.chain.hint();
    if (hint) this.events.push({ kind: 'toast', text: t(hint.key, hint.params) });
  }
}

/** Painel de senhas de um saguão: plano com canvas, redesenhado só quando o número muda. */
class TicketPanelMesh {
  readonly mesh: THREE.Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly tex: THREE.CanvasTexture;
  private shown = -1;

  constructor(at: { x: number; y: number; z: number; yaw: number }) {
    this.canvas.width = 512;
    this.canvas.height = 160;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.53), new THREE.MeshBasicMaterial({ map: this.tex }));
    this.mesh.position.set(at.x, at.y, at.z);
    this.mesh.rotation.y = at.yaw;
    this.mesh.userData.noCollision = true;
  }

  setNumber(n: number): void {
    if (n === this.shown) return;
    this.shown = n;
    const ctx = this.canvas.getContext('2d')!;
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, 512, 160);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff4d3d';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(t('interior.sign.painel', { ticket: formatTicket(n) }), 256, 62, 490);
    ctx.fillStyle = '#ffd34d';
    ctx.font = '34px sans-serif';
    ctx.fillText(t('interior.sign.painelSub'), 256, 126, 490);
    this.tex.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.tex.dispose();
  }
}

const EXTRA_SHIRTS = [0x2b2d31, 0xf2f2f2, 0x1f5aa6, 0xc0392b, 0x2e7d32, 0xf2c94c, 0x8e44ad, 0x5b6770];
const EXTRA_PANTS = [0x1f1f22, 0x2b3a55, 0x3e3a33, 0x5b5b5b];
const EXTRA_SKINS = [0xf1d1b5, 0xe0ac7d, 0xc68642, 0x8d5524, 0x5c3a21, 0xf6e0c8];
const EXTRA_HAIRS = [0x17110e, 0x231913, 0x4a3626, 0x8d8a86, 0xb9b6b0];

/**
 * Figurantes sentados na espera: os mesmos bonecos baratos dos pedestres (tronco, cabeça e pernas
 * em 4 InstancedMesh), parados nas cadeiras — matrizes calculadas uma única vez ao montar.
 */
class SeatedExtras {
  readonly root = new THREE.Group();
  count = 0;
  private readonly meshes: THREE.InstancedMesh[] = [];

  fill(seats: readonly { x: number; y: number; z: number; yaw: number }[], seed: number): void {
    const rng = createRng(seed * 31 + 7);
    // Sorteio determinístico: algumas cadeiras ocupadas, com respiro entre um figurante e outro.
    const order = seats.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const picked = order.slice(0, Math.min(MAX_EXTRAS, Math.ceil(seats.length / 2))).map((i) => seats[i]);
    this.count = picked.length;
    if (!picked.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const make = (geo: THREE.BufferGeometry, name: string, material = mat) => {
      const mesh = new THREE.InstancedMesh(geo, material, picked.length);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      if (material === mat) mesh.setColorAt(0, new THREE.Color());
      this.root.add(mesh);
      this.meshes.push(mesh);
      return mesh;
    };
    const geo = crowdGeometry();
    const torso = make(geo.torso, 'figurantes-tronco');
    const head = make(geo.head, 'figurantes-cabeca');
    const hair = make(geo.hair, 'figurantes-cabelo');
    const face = make(geo.face, 'figurantes-rosto', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    const legL = make(geo.leg, 'figurantes-perna-e');
    const legR = make(geo.leg.clone(), 'figurantes-perna-d');
    const m = new THREE.Matrix4();
    const leg = new THREE.Matrix4();
    const tmp = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pick = (list: number[]) => new THREE.Color(list[Math.floor(rng() * list.length)]);
    picked.forEach((s, i) => {
      // Sentado: o boneco sobe ou desce até o quadril encostar no assento (~0,55 com a folga da coxa).
      q.setFromAxisAngle(up, s.yaw);
      m.compose(new THREE.Vector3(s.x, s.y + SEAT_HIP_Y + 0.02 - CROWD_HIP, s.z), q, new THREE.Vector3(1, 1, 1));
      for (const mesh of [torso, head, hair, face]) mesh.setMatrixAt(i, m);
      for (const [mesh, sx] of [
        [legL, CROWD_LEG_X],
        [legR, -CROWD_LEG_X],
      ] as const) {
        leg.makeRotationX(-1.25).setPosition(sx, CROWD_HIP, 0); // coxas para a frente, como quem espera (há horas)
        mesh.setMatrixAt(i, tmp.multiplyMatrices(m, leg));
      }
      torso.setColorAt(i, pick(EXTRA_SHIRTS));
      head.setColorAt(i, pick(EXTRA_SKINS));
      hair.setColorAt(i, pick(EXTRA_HAIRS));
      const pants = pick(EXTRA_PANTS);
      legL.setColorAt(i, pants);
      legR.setColorAt(i, pants);
    });
    for (const mesh of this.meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.meshes.length = 0;
    this.root.removeFromParent();
    this.count = 0;
  }
}

/** Quantos do mesmo papel já foram montados. */
function sameRole(rigs: readonly Rig[], role: NpcRole): number {
  return rigs.filter((r) => r.role === role).length;
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return h;
}

function wrapPi(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
