// Visitantes ao vivo da vitrine (issue #11): quem está jogando perto do escritório aparece na cena do
// portfólio — a pé, dentro da sala, com o avatar animado; dirigindo, pela janela, na cidade plana.
//
// A conexão é a de espectador do servidor (NetClient em modo `watch`, issue #10): só chegam poses a até
// 800 m da sala, a 10 Hz, sem apelido nenhum — e nada aqui desenha texto de jogador. Sem servidor, nada
// aparece e a vitrine segue como sempre foi (o Showcase nem avisa a página).
//
// Desenho barato, para não pesar no celular:
//  - sala: o mesmo Avatar dos jogadores remotos (clona o personagem já carregado, outra roupa), no
//    máximo MAX_ROOM_AVATARS de cada vez, convertidos com worldToRoom e o piso do jogo (com relevo);
//  - janela: a geometria simples do tráfego (vehicle/simpleCarGeometry) num InstancedMesh só, mais as
//    faixas de farol e lanterna — nenhum modelo de carro é baixado;
//  - só o que cai no enquadramento atual é desenhado e animado.
import * as THREE from 'three';
import type { TrafficObstacle } from '../ambient/trafficMotion';
import type { Config } from '../config';
import { PRESS } from '../data/banker';
import { FACTIONS } from '../data/factions';
import { FLEET } from '../data/vehicles';
import { NetClient } from '../net/NetClient';
import { FLAG, PURSUER_FLAG, type PlayerState as NetPlayerState, type PursuerNetState, type PursuerSideName } from '../net/protocol';
import { SnapshotBuffer } from '../net/SnapshotBuffer';
import { Avatar } from '../player/Avatar';
import type { CharacterAsset } from '../player/CharacterAsset';
import { createPlayerState, moveStateFromSpeed, type PlayerState as WalkerState } from '../player/PlayerState';
import { personaForPlayer } from '../data/elenco';
import { simpleCarGeometry } from '../vehicle/simpleCarGeometry';
import { createTerrain } from '../world/city/terrain';
import { CHAIR, OFFICE, ROOM, officeFloorY, worldToRoom } from '../world/office/geometry';
import {
  FLAT_CAR_Y,
  LENS_EXCLUSION_OPACITY,
  LENS_HIDE_M,
  MAX_ROOM_AVATARS,
  MAX_WINDOW_CARS,
  PURSUER_TTL_S,
  STALE_GRACE_S,
  VISITOR_TTL_S,
  WATCH_INTERP_DELAY_S,
  inLensExclusion,
  isInRoom,
  isStale,
  pickRoomAvatars,
  stallShift,
  yawFromQuaternion,
} from './liveLogic';

/** Um visitante a pé dentro da sala neste quadro (coordenadas da sala), para as reações do Josué. */
export interface RoomGuest {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Distância (m) até a cadeira do Josué, em planta. */
  chairDist: number;
}

interface Visitor {
  buffer: SnapshotBuffer<NetPlayerState>;
  walker: WalkerState;
  vel: { x: number; y: number; z: number };
  avatar: Avatar | null;
  /** Materiais clonados deste avatar (para a semitransparência da zona da lente não vazar no Josué). */
  materials: THREE.Material[];
  lastSeen: number;
  /** Desde quando está além do TTL (carência anti-travamento); null com pose recente. */
  staleAt: number | null;
  inRoom: boolean;
  ghost: boolean;
}

interface Pursuer {
  buffer: SnapshotBuffer<PursuerNetState>;
  lastSeen: number;
  staleAt: number | null;
}

/** Um carro para desenhar pela janela, já amostrado e achatado na cidade plana. */
interface WindowCar {
  x: number;
  z: number;
  yaw: number;
  color: THREE.Color;
  brake: boolean;
  reverse: boolean;
  officeDistSq: number;
}

const FALLBACK_PAINT = 0xd9d9d9;

export class LiveVisitors {
  private readonly net: NetClient;
  private readonly visitors = new Map<number, Visitor>();
  private readonly pursuers = new Map<number, Pursuer>();
  private readonly cars: THREE.InstancedMesh;
  private readonly headlights: THREE.InstancedMesh;
  private readonly taillights: THREE.InstancedMesh;
  /** Quem está na sala neste quadro (preenchido no update; reusado entre quadros). */
  readonly guests: RoomGuest[] = [];
  private entries: RoomGuest[] = [];
  private playerTotal = 0;
  private prevNow: number | null = null;
  private gameFloor: number | null = null;
  private readonly pos = new THREE.Vector3();
  private readonly rot = new THREE.Quaternion();
  private readonly local = { x: 0, y: 0, z: 0 };
  private readonly world = new THREE.Vector3();
  private readonly sphere = new THREE.Sphere();
  private readonly frustum = new THREE.Frustum();
  private readonly projView = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly off = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly color = new THREE.Color();
  private readonly windowCars: WindowCar[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly room: THREE.Group,
    private readonly cfg: Config,
    private readonly asset: CharacterAsset | null,
    url: string,
  ) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25, vertexColors: true });
    this.cars = new THREE.InstancedMesh(simpleCarGeometry(), bodyMat, MAX_WINDOW_CARS);
    this.headlights = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.18, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_WINDOW_CARS);
    this.taillights = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.16, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_WINDOW_CARS);
    for (const mesh of [this.cars, this.headlights, this.taillights]) {
      mesh.count = 0;
      mesh.frustumCulled = false; // as instâncias andam; o recorte por carro é feito à mão no update
      mesh.name = 'visitantes-ao-vivo';
      mesh.setColorAt(0, this.color); // cria o buffer de cores das instâncias
      scene.add(mesh);
    }

    const now = () => performance.now() / 1000;
    this.net = new NetClient(
      url,
      {
        status: () => {}, // sem servidor, a vitrine segue em silêncio (nenhum aviso na página pública)
        reset: () => this.clear(),
        welcome: () => {},
        host: () => {},
        join: () => {}, // espectadores não recebem join/rename: apelido nunca chega aqui
        leave: (id) => this.removeVisitor(id),
        rename: () => {},
        state: (id, state) => {
          let vis = this.visitors.get(id);
          if (!vis) {
            vis = { buffer: new SnapshotBuffer(), walker: createPlayerState(String(id), ''), vel: { x: 0, y: 0, z: 0 }, avatar: null, materials: [], lastSeen: 0, staleAt: null, inRoom: false, ghost: false };
            this.visitors.set(id, vis);
          }
          vis.lastSeen = now();
          vis.buffer.push(state, vis.lastSeen);
        },
        message: () => {},
        pursuers: (states) => {
          const t = now();
          for (const s of states) {
            let p = this.pursuers.get(s.slot);
            if (!p) this.pursuers.set(s.slot, (p = { buffer: new SnapshotBuffer(), lastSeen: 0, staleAt: null }));
            p.lastSeen = t;
            p.buffer.push(s, t);
          }
        },
      },
      { min: cfg.multiplayer.reconnectMin, max: cfg.multiplayer.reconnectMax },
      'watch',
    );
  }

  /** Liga a conexão de espectador (o Showcase chama só com a cena pronta e à vista). */
  connect(): void {
    this.net.setEnabled(true, '');
  }

  /** Desliga e some com todos os visitantes (o `reset` do NetClient limpa). */
  disconnect(): void {
    this.net.setEnabled(false, '');
  }

  /** Jogadores com pose recente na área (sala + janela; perseguidores não contam). */
  get playerCount(): number {
    return this.playerTotal;
  }

  /** Todas as poses de carros deste quadro, inclusive antes de entrarem no recorte da janela. */
  get trafficObstacles(): readonly TrafficObstacle[] {
    return this.windowCars;
  }

  /** Quem entrou na sala desde a última chamada (para o Josué olhar uma vez por entrada). */
  drainEntries(): RoomGuest[] {
    const out = this.entries;
    this.entries = [];
    return out;
  }

  /** Por quadro (antes de desenhar). `lightsOn` 0..1: noite/temporal, como nas luzes da cidade. */
  update(dt: number, camera: THREE.Camera, lightsOn: number): void {
    const now = performance.now() / 1000;
    // Página travada por segundos: adianta os "vistos" pelo tempo travado, senão todo mundo expira e volta.
    const shift = this.prevNow === null ? 0 : stallShift(now - this.prevNow);
    this.prevNow = now;
    if (shift > 0) {
      for (const vis of this.visitors.values()) vis.lastSeen += shift;
      for (const p of this.pursuers.values()) p.lastSeen += shift;
    }
    const when = now - WATCH_INTERP_DELAY_S;
    const maxExtra = this.cfg.multiplayer.maxExtrapolation;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    for (const [slot, p] of this.pursuers) {
      if (!isStale(now, p.lastSeen, PURSUER_TTL_S)) p.staleAt = null;
      else if (p.staleAt === null) p.staleAt = now;
      else if (now - p.staleAt > STALE_GRACE_S) this.pursuers.delete(slot);
    }

    this.guests.length = 0;
    this.windowCars.length = 0;
    let players = 0;
    for (const [id, vis] of this.visitors) {
      if (!isStale(now, vis.lastSeen, VISITOR_TTL_S)) vis.staleAt = null;
      else if (vis.staleAt === null) vis.staleAt = now; // além do TTL, mas ainda na carência: segue desenhando
      else if (now - vis.staleAt > STALE_GRACE_S) {
        this.removeVisitor(id);
        continue;
      }
      const s = vis.buffer.sample(when, this.pos, this.rot, maxExtra, (st) => (st.flags & FLAG.ON_FOOT) === 0);
      if (!s) continue;
      players++;
      if (s.flags & FLAG.ON_FOOT) this.placeWalker(id, vis, s, dt, camera);
      else {
        vis.inRoom = false;
        if (vis.avatar) vis.avatar.root.visible = false;
        this.windowCars.push(this.flatCar(this.pos, s, playerPaint(s)));
      }
    }
    this.playerTotal = players;
    this.capRoomAvatars();

    for (const p of this.pursuers.values()) {
      const s = p.buffer.sample(when, this.pos, this.rot, maxExtra);
      if (!s) continue;
      this.windowCars.push(this.flatCar(this.pos, s, pursuerPaint(s.side)));
    }
    this.drawCars(lightsOn);
  }

  dispose(): void {
    this.disconnect();
    for (const mesh of [this.cars, this.headlights, this.taillights]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }

  /** Pose do jogo (com relevo) → carro na cidade plana: mesmo x/z e rumo, y trocado pela rua plana. */
  private flatCar(pos: THREE.Vector3, s: NetPlayerState | PursuerNetState, paint: number): WindowCar {
    const dx = pos.x - OFFICE.x;
    const dz = pos.z - OFFICE.z;
    return {
      x: pos.x,
      z: pos.z,
      yaw: yawFromQuaternion(s),
      color: new THREE.Color(paint),
      brake: 'target' in s ? (s.flags & PURSUER_FLAG.BRAKE) !== 0 : (s.flags & FLAG.BRAKE) !== 0,
      reverse: 'target' in s ? (s.flags & PURSUER_FLAG.REVERSE) !== 0 : (s.flags & FLAG.REVERSE) !== 0,
      officeDistSq: dx * dx + dz * dz,
    };
  }

  private drawCars(lightsOn: number): void {
    const seen = this.windowCars
      .filter((c) => this.frustum.intersectsSphere(this.sphere.set(this.v.set(c.x, FLAT_CAR_Y, c.z), 3)))
      .sort((a, b) => a.officeDistSq - b.officeDistSq)
      .slice(0, MAX_WINDOW_CARS);
    // Como no jogo (lanternas e faróis pela Atmosphere): de dia quase nada, à noite acesos; o freio
    // acende a lanterna mais forte e a ré troca o vermelho pelo branco.
    const front = 0.12 + 1.1 * lightsOn;
    const rear = 0.1 + 0.9 * lightsOn;
    seen.forEach((c, i) => {
      this.q.setFromAxisAngle(this.up, c.yaw);
      this.m.compose(this.v.set(c.x, FLAT_CAR_Y, c.z), this.q, this.one);
      this.cars.setMatrixAt(i, this.m);
      this.cars.setColorAt(i, c.color);
      this.headlights.setMatrixAt(i, this.off.makeTranslation(0, 0.1, 2.18).premultiply(this.m));
      this.headlights.setColorAt(i, this.color.setRGB(front, front * 0.94, front * 0.78));
      this.taillights.setMatrixAt(i, this.off.makeTranslation(0, 0.12, -2.18).premultiply(this.m));
      if (c.reverse) this.taillights.setColorAt(i, this.color.setScalar(rear));
      else this.taillights.setColorAt(i, this.color.setRGB(rear * (c.brake ? 2 : 1), rear * 0.08, rear * 0.08));
    });
    for (const mesh of [this.cars, this.headlights, this.taillights]) {
      mesh.count = seen.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** A pé: dentro da sala vira avatar animado no lugar exato; lá fora, a vitrine não desenha (só carros). */
  private placeWalker(id: number, vis: Visitor, s: NetPlayerState, dt: number, camera: THREE.Camera): void {
    const yaw = yawFromQuaternion(s);
    const { position, yaw: localYaw } = worldToRoom(this.pos, yaw, this.gameFloorY(), this.local);
    const inside = isInRoom(position, ROOM);
    if (inside && !vis.inRoom) this.entries.push({ id, x: position.x, y: position.y, z: position.z, chairDist: chairDistance(position) });
    vis.inRoom = inside;
    if (!inside) {
      if (vis.avatar) vis.avatar.root.visible = false;
      return;
    }
    const guest: RoomGuest = { id, x: position.x, y: position.y, z: position.z, chairDist: chairDistance(position) };
    this.guests.push(guest);

    const avatar = (vis.avatar ??= this.makeAvatar(id, vis));
    const w = vis.walker;
    w.x = position.x;
    w.y = Math.max(0, position.y); // os pés nunca afundam no piso da sala por erro de conversão
    w.z = position.z;
    w.yaw = localYaw;
    w.speed = Math.abs(s.speed);
    const vel = vis.buffer.velocity(vis.vel);
    w.moveState = moveStateFromSpeed(w.speed, (s.flags & FLAG.AIRBORNE) !== 0, vel.y, this.cfg.player.walkSpeed, this.cfg.player.runSpeed);

    // Fora do enquadramento (ex.: o recorte retrato), nem anima: só guarda a posição para a volta.
    this.room.localToWorld(this.world.set(position.x, position.y + 1, position.z));
    const framed = this.frustum.intersectsSphere(this.sphere.set(this.world, 1.2));
    // Zona de exclusão da lente: perto da câmera, semitransparente; colado nela, some (ver LENS_HIDE_M).
    // A distância é em planta: a câmera fica a ~1,7 m do chão, e quem está nos pés dela já tampa o quadro.
    const lensDist = Math.hypot(this.world.x - camera.position.x, this.world.z - camera.position.z);
    const shown = framed && lensDist > LENS_HIDE_M;
    avatar.root.visible = shown; // o teto de avatares pode desligar de novo em capRoomAvatars
    if (shown) avatar.update(dt, w);
    else {
      avatar.root.position.set(w.x, w.y, w.z);
      avatar.root.rotation.y = w.yaw;
    }

    const ghost = inLensExclusion(lensDist);
    if (ghost !== vis.ghost) {
      vis.ghost = ghost;
      for (const mat of vis.materials) {
        mat.opacity = ghost ? LENS_EXCLUSION_OPACITY : 1;
        mat.depthWrite = !ghost;
      }
    }
  }

  /** Com a sala cheia, só os MAX_ROOM_AVATARS mais perto da cadeira aparecem. */
  private capRoomAvatars(): void {
    if (this.guests.length <= MAX_ROOM_AVATARS) return;
    const keep = new Set(pickRoomAvatars(this.guests, MAX_ROOM_AVATARS));
    for (const g of this.guests) {
      const vis = this.visitors.get(g.id);
      if (vis?.avatar && !keep.has(g.id)) vis.avatar.root.visible = false;
    }
  }

  private makeAvatar(id: number, vis: Visitor): Avatar {
    const avatar = new Avatar(this.asset, this.cfg, personaForPlayer(id));
    avatar.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true;
      // Materiais próprios deste boneco: a transparência da zona da lente não pode atingir o Josué,
      // que compartilha os materiais do modelo original.
      const clone = (m: THREE.Material) => {
        const c = m.clone();
        c.transparent = true;
        vis.materials.push(c);
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(clone) : clone(o.material);
    });
    this.room.add(avatar.root);
    return avatar;
  }

  /**
   * Piso da sala no mundo do jogo (com relevo): as poses vêm de lá, então a conversão para a sala usa
   * este piso — o resultado local é o mesmo da vitrine plana. Calculado na primeira pose a pé, fora do
   * caminho de carregamento da página.
   */
  private gameFloorY(): number {
    if (this.gameFloor === null) {
      try {
        this.gameFloor = officeFloorY(createTerrain().heightAt);
      } catch {
        this.gameFloor = officeFloorY(() => 0);
      }
    }
    return this.gameFloor;
  }

  private removeVisitor(id: number): void {
    const vis = this.visitors.get(id);
    if (!vis) return;
    vis.avatar?.dispose();
    vis.materials.forEach((m) => m.dispose());
    this.visitors.delete(id);
  }

  private clear(): void {
    for (const id of [...this.visitors.keys()]) this.removeVisitor(id);
    this.pursuers.clear();
    this.guests.length = 0;
    this.windowCars.length = 0;
    this.entries = [];
    this.playerTotal = 0;
    this.cars.count = this.headlights.count = this.taillights.count = 0;
  }
}

function chairDistance(local: { x: number; z: number }): number {
  return Math.hypot(local.x - CHAIR.x, local.z - CHAIR.z);
}

/** Pintura do carro do jogador (a mesma da frota); sem pintura definida, um cinza claro. */
function playerPaint(s: NetPlayerState): number {
  return FLEET[s.vehicle]?.paint ?? FALLBACK_PAINT;
}

/** Pintura do perseguidor pelo lado, como no jogo (Pursuers.setPaint). */
function pursuerPaint(side: PursuerSideName): number {
  return side === 'imprensa' ? PRESS.color : FACTIONS[side].color;
}
