// Missão de despacho (interiores I4, #30): o Rádio do Tribunal oferece "buscar o ofício no Protocolo de
// A e entregar no Gabinete de B". Fica em paralelo ao RideManager (o rádio sorteia entre os dois e
// nunca oferece os dois ao mesmo tempo) e reaproveita dele o RideHud (a view tem o mesmo formato), o
// minimapa, o Beacon e a DirectionArrow. Sem DOM: o HUD lê `view`.
//
// Fases: offered → toPickup → insideA → toDropoff → insideB → result. Lá dentro, buscar o papel é a
// cadeia de burocracia da I3 (senha, painel, balcão, carimbo no bolso); entregar é falar com quem
// recebe no destino (o interceptador de conversa do InteriorNpcs). O relógio corre desde o aceite —
// também dentro do prédio, salvo DISPATCH_TIMING.clockRunsInside = false. Nada disto é salvo: ao
// carregar o jogo, um despacho em andamento simplesmente não existe mais (como as corridas).
import * as THREE from 'three';
import type { SoundId } from '../audio/sounds';
import { t, type StringKey } from '../core/i18n';
import type { NpcLine, NpcRole } from '../data/bureaucracy';
import {
  DISPATCH_BUILDINGS,
  DISPATCH_TIMING as T,
  dispatchPayment,
  dispatchTalk,
  dispatchTimeLimit,
  pickDispatch,
  type DispatchTemplate,
} from '../data/dispatch';
import { PAYMENT, type RideConditions } from '../data/rides';
import type { Config } from '../config';
import type { CarEvent } from '../vehicle/Car';
import type { LobbyAnchors } from '../world/Level';
import { MISSION_BUILDINGS, type MissionBuildingId } from '../world/interiors/buildings';
import { Beacon, DirectionArrow } from '../rides/RideVisuals';
import type { RideView } from '../rides/RideManager';

export type DispatchPhase = 'idle' | 'offered' | 'toPickup' | 'insideA' | 'toDropoff' | 'insideB' | 'result';

interface ActiveDispatch {
  template: DispatchTemplate;
  from: LobbyAnchors;
  to: LobbyAnchors;
  timeLimit: number;
  timeLeft: number;
  /** Segundos depois do fim do tempo (a tolerância é DISPATCH_TIMING.lateGrace). */
  overdue: number;
  hasDoc: boolean;
  stats: { crashes: number; props: number; lake: boolean };
}

/** Entrada por frame (vinda do Game). */
export interface DispatchFrame {
  dt: number;
  driving: boolean;
  /** Onde o Josué "está" na cidade (carro, porta do bolso ou ele mesmo): farol e distância. */
  focus: THREE.Vector3Like;
  /** Prédio de missão em que ele está a pé (saguão contínuo ou andar de bolso), ou null. */
  building: string | null;
  /** Em qualquer interior (inclusive outro prédio): a seta some (no bolso, as coordenadas são outras). */
  indoors: boolean;
  carEvents: readonly CarEvent[];
  propsBroken: number;
  splashed: boolean;
  arrowAnchor: THREE.Vector3;
  arrowScale: number;
}

export interface DispatchHooks {
  sound(id: SoundId): void;
  toast(text: string): void;
  /** Dinheiro da conta (o caixa é o mesmo das corridas). */
  pay(amount: number): void;
  /** Despacho aceito: a cadeia de burocracia recomeça do zero para este papel. */
  accepted?(): void;
  /** Papel pego em A: a cadeia de A está concluída e pode ser zerada. */
  pickedUp?(): void;
  finished?(info: { late: boolean; lost: boolean }): void;
}

const COLORS = { pickup: 0xffd34d, dropoff: 0x3ddc84 };

export class DispatchManager {
  phase: DispatchPhase = 'idle';
  private job: ActiveDispatch | null = null;
  private timer = 0;
  /** Prédio em que o Josué está a pé agora (último frame). */
  private where: string | null = null;
  private result: RideView['result'] = null;
  private conditions: RideConditions = { holiday: false, holidayEve: false, rain: false, dry: false, night: false };
  /** Multas reduzidas pelo seguro da Oficina (o Game copia da carreira). */
  penaltyMul = 1;

  private readonly lobbies = new Map<string, LobbyAnchors>();
  private readonly beacon = new Beacon(COLORS.pickup, T.parkingRadius);
  private readonly arrow = new DirectionArrow();
  private readonly bay: ParkingBay;
  private readonly folder: Folder;

  constructor(
    lobbies: readonly LobbyAnchors[],
    scene: THREE.Scene,
    /** Corpo do Josué (Avatar.root): a pasta vai na mão direita dele. */
    holder: THREE.Object3D,
    cfg: Config,
    private readonly hooks: DispatchHooks,
  ) {
    for (const l of lobbies) if ((DISPATCH_BUILDINGS as readonly string[]).includes(l.building)) this.lobbies.set(l.building, l);
    this.bay = new ParkingBay(T.parkingRadius);
    scene.add(this.beacon.root, this.arrow.root, this.bay.root);
    this.folder = new Folder(holder, cfg.character.armBones.right.end);
  }

  /** Há prédios de despacho neste mapa (a arena de teste não tem). */
  get available(): boolean {
    return this.lobbies.size >= 2;
  }

  /** Oferta aberta ou despacho em andamento: o rádio não chama corrida. */
  get busy(): boolean {
    return this.phase !== 'idle';
  }

  /** Aceito e não terminado (vale como "corrida em andamento" para a hora extra). */
  get inProgress(): boolean {
    return this.phase === 'toPickup' || this.phase === 'insideA' || this.phase === 'toDropoff' || this.phase === 'insideB';
  }

  /** Papel na mão (HUD e pasta do Josué). */
  get hasDoc(): boolean {
    return this.inProgress && !!this.job?.hasDoc;
  }

  setConditions(c: RideConditions): void {
    this.conditions = c;
  }

  /**
   * Oferta um despacho (chamado pelo RideManager quando o rádio sorteia despacho). Retorna false se não
   * deu (mapa sem prédios, já ocupado): o rádio segue com uma corrida comum.
   */
  offer(from: THREE.Vector3Like): boolean {
    if (this.phase !== 'idle' || !this.available) return false;
    const pick = pickDispatch([...this.lobbies.keys()] as MissionBuildingId[]);
    if (!pick) return false;
    const a = this.lobbies.get(pick.from)!;
    const b = this.lobbies.get(pick.to)!;
    const timeLimit = dispatchTimeLimit(from, a.parking, b.parking, this.conditions.rain ? PAYMENT.rainTimeMul : 1);
    this.job = { template: pick.template, from: a, to: b, timeLimit, timeLeft: timeLimit, overdue: 0, hasDoc: false, stats: { crashes: 0, props: 0, lake: false } };
    this.result = null;
    this.phase = 'offered';
    this.timer = T.callExpires;
    this.hooks.sound('uiNotify');
    return true;
  }

  /** Debug: oferta agora (mesmo com o rádio ocupado por uma oferta de corrida). */
  offerNow(from: THREE.Vector3Like): boolean {
    if (this.inProgress) return false;
    this.clear();
    return this.offer(from);
  }

  accept(): void {
    if (this.phase !== 'offered' || !this.job) return;
    this.phase = 'toPickup';
    this.placeBeacon();
    this.hooks.accepted?.();
    this.hooks.toast(t('dispatch.accepted'));
    this.hooks.sound('uiConfirm');
  }

  /** A cadeia de burocracia terminou num prédio (o documento foi entregue ao jogador lá). */
  chainCompleted(building: string): void {
    const j = this.job;
    if (!j || j.hasDoc || (this.phase !== 'toPickup' && this.phase !== 'insideA')) return;
    if (building !== j.from.building) {
      this.hooks.toast(t('dispatch.wrongBuilding', { from: this.buildingName(j.from) }));
      return;
    }
    j.hasDoc = true;
    this.phase = 'toDropoff';
    this.placeBeacon();
    this.hooks.pickedUp?.();
    this.hooks.toast(t('dispatch.picked', { doc: t(j.template.docKey), to: this.buildingName(j.to) }));
  }

  /**
   * Conversa com um NPC durante o despacho (interceptador do InteriorNpcs). Com o papel na mão, quem
   * recebe no destino encerra o despacho; os outros apontam o caminho. Sem papel, a conversa é da cadeia.
   */
  talk(role: NpcRole, building: string): { line: NpcLine; advanced: boolean } | null {
    const j = this.job;
    if (!j || !this.inProgress) return null;
    const r = dispatchTalk(
      {
        from: j.from.building,
        to: j.to.building,
        recipient: j.template.recipient,
        hasDoc: j.hasDoc,
        late: j.timeLeft <= 0,
        doc: t(j.template.docKey),
        toName: this.buildingName(j.to),
      },
      role,
      building,
    );
    if (!r) return null;
    if (r.delivered) this.finish(false);
    return { line: r.line, advanced: r.delivered };
  }

  /** Abandona tudo (fim do expediente, novo dia, menu principal). Sem pagamento nem estatística. */
  reset(): void {
    this.clear();
    this.timer = 0;
  }

  /** Escândalo: uma oferta aberta é retirada (como no rádio das corridas). */
  scandal(): void {
    if (this.phase === 'offered' || this.phase === 'result') this.clear();
  }

  update(f: DispatchFrame): void {
    this.beacon.update(f.dt, f.focus, T.beaconRevealDistance);
    this.where = f.building;
    const j = this.job;
    switch (this.phase) {
      case 'idle':
        break;
      case 'offered':
        if ((this.timer -= f.dt) <= 0) {
          this.clear();
          this.hooks.toast(t('dispatch.expired'));
        }
        break;
      case 'result':
        if ((this.timer -= f.dt) <= 0) this.clear();
        break;
      default: {
        const inA = f.building === j!.from.building;
        const inB = f.building === j!.to.building;
        if (this.phase === 'toPickup' && inA) this.phase = 'insideA';
        else if (this.phase === 'insideA' && !inA) this.phase = 'toPickup';
        else if (this.phase === 'toDropoff' && inB) this.phase = 'insideB';
        else if (this.phase === 'insideB' && !inB) this.phase = 'toDropoff';
        this.track(f);
      }
    }

    // Seta: só na rua (no bolso as coordenadas são outras; no saguão, o caminho é o balcão).
    const target = this.inProgress && !f.indoors ? this.arrowTarget(f.driving) : null;
    if (target) this.arrow.update(f.dt, f.arrowAnchor, target, f.arrowScale, !!this.job && this.job.timeLeft < 20);
    else this.arrow.hide();
    this.folder.visible = this.hasDoc;
  }

  view(focus: THREE.Vector3Like): Pick<RideView, 'offer' | 'ride' | 'result' | 'target'> {
    const j = this.job;
    const empty = { offer: null, ride: null, result: this.phase === 'result' ? this.result : null, target: null };
    if (!j) return empty;
    if (this.phase === 'offered') {
      const doc = t(j.template.docKey);
      return {
        ...empty,
        offer: {
          title: t('radio.title'),
          text: t('dispatch.call', { reason: t(j.template.reasonKey), doc }),
          route: t('dispatch.route', { from: this.buildingName(j.from), to: this.buildingName(j.to), recipient: t(RECIPIENT_KEYS[j.template.recipient]) }),
          time: t('radio.time', { time: formatClock(j.timeLimit) }),
          expiresIn: this.timer,
          leaning: { text: t('dispatch.tag'), color: '#7fc8ff' },
          favor: false,
          profile: null,
        },
      };
    }
    if (!this.inProgress) return empty;
    const dest = j.hasDoc ? j.to : j.from;
    const distance = Math.hypot(dest.entrance.x - focus.x, dest.entrance.z - focus.z);
    const inside = this.phase === 'insideA' || this.phase === 'insideB';
    const doc = t(j.template.docKey);
    return {
      ...empty,
      ride: {
        title: t(j.hasDoc ? 'dispatch.toDropoff' : 'dispatch.toPickup', { doc }),
        address: inside ? t('dispatch.inside', { building: this.buildingName(dest) }) : this.buildingName(dest),
        distance: inside ? 0 : distance,
        timeLeft: j.timeLeft,
        hint: this.hint(distance),
        urgent: j.timeLeft < 20,
        status: j.timeLeft <= 0 ? t('dispatch.overdue', { s: Math.max(0, Math.ceil(T.lateGrace - j.overdue)) }) : null,
        doc: j.hasDoc ? t('dispatch.docInHand', { doc }) : null,
      },
      target: { x: dest.entrance.x, z: dest.entrance.z, kind: j.hasDoc ? 'dropoff' : 'pickup' },
    };
  }

  dispose(): void {
    this.beacon.dispose();
    this.arrow.dispose();
    this.bay.dispose();
    this.folder.dispose();
  }

  // -------------------------------------------------------------------------

  private hint(distance: number): string | null {
    const j = this.job!;
    if (this.phase === 'insideA') return t('dispatch.hint.pickup');
    if (this.phase === 'insideB') return t('dispatch.hint.deliver', { recipient: t(RECIPIENT_KEYS[j.template.recipient]) });
    // Papel pego e ainda dentro do prédio de origem: hora de voltar para o carro.
    if (j.hasDoc && this.where !== null) return t('dispatch.hint.leave');
    return distance < T.nearDoor ? t('dispatch.hint.park') : null;
  }

  /** Relógio e estatísticas do carro (multas) enquanto o despacho anda. */
  private track(f: DispatchFrame): void {
    const j = this.job!;
    const inside = this.phase === 'insideA' || this.phase === 'insideB';
    if (T.clockRunsInside || !inside) {
      if (j.timeLeft > 0) j.timeLeft = Math.max(0, j.timeLeft - f.dt);
      else if ((j.overdue += f.dt) >= T.lateGrace) {
        this.finish(true);
        return;
      }
    }
    if (!f.driving) return;
    for (const e of f.carEvents) if (e.type === 'impact' && e.strength > 5) j.stats.crashes++;
    j.stats.props += f.propsBroken;
    if (f.splashed) j.stats.lake = true;
  }

  private finish(lost: boolean): void {
    const j = this.job!;
    const late = !lost && j.timeLeft <= 0;
    const { lines, total } = dispatchPayment({
      late,
      lost,
      timeLeft: j.timeLeft,
      night: this.conditions.night,
      crashes: j.stats.crashes,
      props: j.stats.props,
      lake: j.stats.lake,
      penaltyMul: this.penaltyMul,
      fines: { crash: PAYMENT.crashPenalty, prop: PAYMENT.propPenalty, lake: PAYMENT.lakePenalty },
    });
    this.hooks.pay(total);
    const title: StringKey = lost ? 'dispatch.result.title.lost' : late ? 'dispatch.result.title.late' : 'dispatch.result.title.ok';
    this.result = { title: t(title), lines: lines.map((l) => ({ label: t(l.key, l.params), value: l.value })), total, late: late || lost };
    if (lost) this.hooks.toast(t('dispatch.lostToast'));
    this.hooks.sound(late || lost ? 'uiError' : 'uiConfirm');
    this.hooks.finished?.({ late, lost });
    this.job = null;
    this.beacon.hide();
    this.bay.hide();
    this.arrow.hide();
    this.folder.visible = false;
    this.phase = 'result';
    this.timer = T.resultSeconds;
  }

  private clear(): void {
    this.job = null;
    this.result = null;
    this.phase = 'idle';
    this.beacon.hide();
    this.bay.hide();
    this.arrow.hide();
    this.folder.visible = false;
  }

  /** Farol e vaga marcada em frente ao prédio da vez. */
  private placeBeacon(): void {
    const j = this.job!;
    const l = j.hasDoc ? j.to : j.from;
    const color = j.hasDoc ? COLORS.dropoff : COLORS.pickup;
    this.beacon.place(l.parking.x, l.parking.y, l.parking.z, color);
    this.bay.place(l.parking, color);
  }

  /** De carro, a seta aponta a vaga; a pé, a porta. */
  private arrowTarget(driving: boolean): { x: number; z: number } {
    const j = this.job!;
    const l = j.hasDoc ? j.to : j.from;
    return driving ? l.parking : l.entrance;
  }

  private buildingName(l: LobbyAnchors): string {
    const def = MISSION_BUILDINGS[l.building as MissionBuildingId];
    return def ? t(def.nameKey) : l.building;
  }
}

const RECIPIENT_KEYS: Record<DispatchTemplate['recipient'], StringKey> = {
  assessor: 'dispatch.recipient.assessor',
  protocolista: 'dispatch.recipient.protocolista',
};

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A vaga marcada: moldura amarela pintada no chão, com "OFICIAL" escrito (só durante o despacho). */
class ParkingBay {
  readonly root = new THREE.Group();
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly tex: THREE.CanvasTexture;

  constructor(radius: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 18;
    ctx.strokeRect(12, 12, 232, 488);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(128, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('OFICIAL', 0, 0);
    ctx.restore();
    this.tex = new THREE.CanvasTexture(canvas);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    // 2,6 × 5,2 m (uma vaga de carro), dentro do anel do farol.
    const scale = Math.min(1, radius / 3);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6 * scale, 5.2 * scale).rotateX(-Math.PI / 2), this.mat);
    mesh.userData.noCollision = true;
    mesh.userData.cameraIgnore = true;
    this.root.add(mesh);
    this.root.visible = false;
  }

  place(at: { x: number; y: number; z: number; yaw: number }, color: number): void {
    this.root.position.set(at.x, at.y + 0.06, at.z);
    this.root.rotation.y = at.yaw;
    this.mat.color.set(color);
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.tex.dispose();
    this.mat.dispose();
  }
}

/**
 * A pasta do papel na mão direita do Josué. O osso da mão do modelo pode ter escala (armature do
 * Mixamo): a pasta compensa a escala de mundo do osso para ficar com o tamanho certo.
 */
class Folder {
  private readonly root = new THREE.Group();
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private attached = false;

  constructor(
    private readonly holder: THREE.Object3D,
    private readonly boneName: string,
  ) {
    const cover = new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.8 });
    const paper = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.9 });
    const strap = new THREE.MeshStandardMaterial({ color: 0x8b1e1e, roughness: 0.6 });
    this.materials.push(cover, paper, strap);
    // Pasta de papelão (24 × 33 cm, fechada), com folhas aparecendo e o elástico vermelho.
    const coverGeo = new THREE.BoxGeometry(0.24, 0.33, 0.018);
    const paperGeo = new THREE.BoxGeometry(0.22, 0.31, 0.012);
    const strapGeo = new THREE.BoxGeometry(0.245, 0.012, 0.022);
    this.geometries.push(coverGeo, paperGeo, strapGeo);
    const body = new THREE.Mesh(coverGeo, cover);
    const sheets = new THREE.Mesh(paperGeo, paper);
    sheets.position.set(0.006, 0.012, 0);
    for (const y of [-0.09, 0.09]) {
      const s = new THREE.Mesh(strapGeo, strap);
      s.position.y = y;
      this.root.add(s);
    }
    this.root.add(body, sheets);
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.userData.noCollision = true;
      }
    });
    this.root.visible = false;
  }

  set visible(on: boolean) {
    if (on && !this.attached) this.attach();
    this.root.visible = on;
  }

  /** Prende no osso da mão (ou, sem modelo, ao lado do corpo do placeholder). */
  private attach(): void {
    this.attached = true;
    const bone = this.holder.getObjectByName(this.boneName) ?? this.holder.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(this.boneName));
    if (!bone) {
      this.root.position.set(0.35, 0.95, 0.05);
      this.holder.add(this.root);
      return;
    }
    this.holder.updateMatrixWorld(true);
    const s = bone.getWorldScale(new THREE.Vector3()).x / this.holder.getWorldScale(new THREE.Vector3()).x || 1;
    // Espaço do osso da mão do Mixamo: +Y segue os dedos. A pasta fica presa entre os dedos e o polegar,
    // pendurada ao longo da mão, de lado (a lombada para fora).
    this.root.scale.setScalar(1 / s);
    this.root.position.set(0.02 / s, 0.13 / s, 0.03 / s);
    this.root.rotation.set(0, Math.PI / 2, 0);
    bone.add(this.root);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const m of this.materials) m.dispose();
    for (const g of this.geometries) g.dispose();
  }
}
