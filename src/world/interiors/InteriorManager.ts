// Interiores "de bolso" (docs/PLANO-INTERIORES.md, fase I1). Cada espaço (andar) é montado numa
// coordenada fixa fora do mapa (slot × espaçamento), com cena, luzes e colisores próprios. Enquanto o Josué
// está dentro, o Game renderiza a cena do interior em vez da cidade. Os colisores só existem enquanto o
// espaço está em uso. As malhas ficam em cache (montar é barato, mas evita refazer texturas de placa).
//
// A troca acontece com a tela preta: fade out → `apply` (teleporte, troca de cena) → fade in.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { StringKey } from '../../core/i18n';
import type { SpaceId } from '../../net/protocol';
import type { LevelDoor, LevelLift } from '../Level';
import { createInteriorMaterials, type InteriorMaterials, type NpcSpot, type PortalTarget, type SeatSpot, type SpaceBuild } from './kit';
import { SPACES } from './spaces';

/** Onde ficam os bolsos: longe do mapa (±2,6 km), na mesma altura, um a cada SPACING m. */
const POCKET = { x: 7000, y: 0, z: 7000, spacing: 120 };
/** Duração de cada metade do fade (s). */
const FADE_TIME = 0.35;

interface BuiltSpace {
  id: SpaceId;
  build: SpaceBuild;
  origin: THREE.Vector3;
  colliders: RAPIER.Collider[];
}

/** Porta/elevador ao alcance, já em coordenadas de mundo. */
export interface ActivePortal {
  promptKey: StringKey;
  /** Nome do prédio (portas da cidade), para o aviso. */
  nameKey?: StringKey;
  to: PortalTarget;
  /** Porta da cidade (para entrar). */
  door?: LevelDoor;
  /** Elevador/porta do mapa contínuo (LevelLift.id), ex.: a porta dos fundos de um saguão (I5). */
  liftId?: string;
}

export interface WorldSpawn {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export class InteriorManager {
  /** Cena renderizada enquanto o Josué está num interior (luz própria, sem céu nem neblina). */
  readonly scene = new THREE.Scene();
  private readonly mats: InteriorMaterials = createInteriorMaterials();
  private readonly built = new Map<string, BuiltSpace>();
  private current: BuiltSpace | null = null;
  /** Porta da cidade por onde entrou: minimapa, corridas e tráfego usam este ponto enquanto está dentro. */
  private entry: LevelDoor | null = null;
  private readonly doorMarkers: THREE.Mesh[] = [];
  private fade = 0;
  private fadeDir: 0 | 1 | -1 = 0;
  private pending: (() => void) | null = null;
  private pulse = 0;
  private readonly windowDay = new THREE.Color(0xbcd7ec);
  private readonly windowNight = new THREE.Color(0x1b2640);

  constructor(
    private readonly physics: RAPIER.World,
    private readonly doors: readonly LevelDoor[],
    citySceneForMarkers: THREE.Scene,
    private readonly fadeEl: HTMLElement,
    private readonly lifts: readonly LevelLift[] = [],
  ) {
    this.scene.background = new THREE.Color(0x0d0f12);
    this.scene.add(new THREE.HemisphereLight(0xfff8ee, 0x6a6458, 1.25));
    // Marcadores no chão em frente às portas da cidade.
    const geo = new THREE.RingGeometry(0.9, 1.2, 32).rotateX(-Math.PI / 2);
    for (const d of [...doors, ...lifts]) {
      const ring = new THREE.Mesh(geo, this.mats.marker);
      ring.position.set(d.x, d.y + 0.05, d.z);
      ring.userData.noCollision = true;
      citySceneForMarkers.add(ring);
      this.doorMarkers.push(ring);
    }
  }

  /** Pré-compila um andar por vez com as luzes que estarão ativas durante o jogo. */
  async compileShaders(renderer: THREE.WebGLRenderer, camera: THREE.Camera, avatar: THREE.Object3D): Promise<void> {
    const ids = [...new Set(this.doors.map((door) => door.space))];
    // Inclui os andares ligados por elevadores, além dos acessíveis diretamente do térreo.
    for (const id of ids) {
      for (const { to } of this.space(id).build.portals) {
        if (to.kind === 'space' && !ids.includes(to.space)) ids.push(to.space);
      }
    }
    if (!ids.length) return;
    const parent = avatar.parent;
    this.scene.add(avatar);
    try {
      for (const id of ids) {
        const { root } = this.space(id).build;
        this.scene.add(root);
        try {
          await renderer.compileAsync(this.scene, camera);
        } finally {
          root.removeFromParent();
        }
      }
    } finally {
      avatar.removeFromParent();
      parent?.add(avatar);
    }
  }

  /** Piso do andar ativo, consultado pelas coordenadas dos pés no bolso. */
  surfaceAt(feet: THREE.Vector3Like): string | undefined {
    const space = this.current;
    if (!space) return undefined;
    const x = feet.x - space.origin.x;
    const z = feet.z - space.origin.z;
    return space.build.floors.find((f) => x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ)?.surface;
  }

  /** Está num interior? */
  get inside(): boolean {
    return this.current !== null;
  }

  /** Id do espaço atual ('' = cidade), também usado no multiplayer. */
  get spaceId(): SpaceId {
    return this.current?.id ?? '';
  }

  /** Em transição (tela escurecendo/clareando): o jogador não se mexe nem interage. */
  get busy(): boolean {
    return this.fadeDir !== 0;
  }

  /** Ponto da cidade que representa o Josué enquanto está dentro (a porta por onde entrou). */
  get anchor(): THREE.Vector3Like | null {
    return this.current ? this.entry : null;
  }

  /** Malhas do interior atual para a colisão da câmera. */
  get cameraMeshes(): readonly THREE.Object3D[] {
    return this.current?.build.cameraMeshes ?? [];
  }

  /** Origem (bolso) do espaço atual em coordenadas de mundo, para os NPCs da I3. */
  get origin(): THREE.Vector3 | null {
    return this.current?.origin ?? null;
  }

  /** NPCs com papel do andar atual (coordenadas locais do espaço). */
  get npcSpots(): readonly NpcSpot[] {
    return this.current?.build.npcs ?? [];
  }

  /** Cadeiras de espera do andar atual (figurantes sentados). */
  get seatSpots(): readonly SeatSpot[] {
    return this.current?.build.seats ?? [];
  }

  /** Prédio do andar atual, pela porta (do saguão) de onde se subiu; '' fora de um bolso. */
  get buildingId(): string {
    return this.current ? (this.entry?.building ?? '') : '';
  }

  /** Porta/elevador ao alcance de `feet` (no interior atual ou nas portas da cidade). */
  nearPortal(feet: THREE.Vector3Like): ActivePortal | null {
    if (this.busy) return null;
    const cur = this.current;
    if (cur) {
      const o = cur.origin;
      for (const p of cur.build.portals) {
        if (Math.hypot(feet.x - (o.x + p.x), feet.z - (o.z + p.z)) <= p.radius && Math.abs(feet.y - (o.y + p.y)) < 1.5) return { promptKey: p.promptKey, to: p.to };
      }
      return null;
    }
    for (const d of this.doors) {
      if (Math.hypot(feet.x - d.x, feet.z - d.z) <= 1.6 && Math.abs(feet.y - d.y) < 2) {
        return { promptKey: d.promptKey ?? 'interior.prompt.enter', nameKey: d.nameKey, to: { kind: 'space', space: d.space, spawn: d.spawn }, door: d };
      }
    }
    for (const l of this.lifts) {
      if (Math.hypot(feet.x - l.x, feet.z - l.z) <= l.radius && Math.abs(feet.y - l.y) < 1.5) return { promptKey: l.promptKey, to: { kind: 'world', ...l.to }, liftId: l.id };
    }
    return null;
  }

  /** Começa uma transição: escurece, roda `apply` com a tela preta e clareia. */
  transition(apply: () => void): void {
    if (this.busy) return;
    this.pending = apply;
    this.fadeDir = 1;
  }

  /** Cancela uma transição que ainda não trocou de cena (ex.: o dia acabou no meio do fade). */
  cancel(): void {
    this.pending = null;
    if (this.fadeDir === 1) this.fadeDir = -1;
  }

  update(dt: number): void {
    this.pulse += dt;
    const op = 0.35 + 0.2 * Math.sin(this.pulse * 3);
    this.mats.marker.opacity = op;
    if (this.fadeDir !== 0) {
      this.fade += (this.fadeDir * dt) / FADE_TIME;
      if (this.fadeDir === 1 && this.fade >= 1) {
        this.fade = 1;
        const apply = this.pending;
        this.pending = null;
        apply?.();
        this.fadeDir = -1;
      } else if (this.fadeDir === -1 && this.fade <= 0) {
        this.fade = 0;
        this.fadeDir = 0;
      }
    }
    this.fadeEl.style.opacity = this.fade.toFixed(3);
    this.fadeEl.hidden = this.fade <= 0;
  }

  /**
   * Entra num espaço (monta se preciso, cria os colisores, solta o anterior). `door` é a porta da cidade
   * quando a entrada vem da rua. Retorna o ponto de chegada em coordenadas de mundo.
   */
  enter(spaceId: string, spawnId: string, door?: LevelDoor): WorldSpawn {
    const space = this.space(spaceId);
    if (this.current !== space) {
      this.release();
      this.current = space;
      this.scene.add(space.build.root);
      const o = space.origin;
      for (const b of space.build.boxes) {
        this.current.colliders.push(this.physics.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(o.x + b.x, o.y + b.y, o.z + b.z)));
      }
    }
    if (door) this.entry = door;
    const s = space.build.spawns[spawnId] ?? Object.values(space.build.spawns)[0];
    return { x: space.origin.x + s.x, y: space.origin.y + s.y, z: space.origin.z + s.z, yaw: s.yaw };
  }

  /** Sai para a cidade pela porta `doorId` (ou pela porta de entrada). Retorna o ponto do lado de fora. */
  exitToCity(doorId?: string): WorldSpawn | null {
    const door = this.doors.find((d) => d.id === doorId) ?? this.entry;
    this.release();
    this.entry = null;
    if (!door) return null;
    return { x: door.x, y: door.y + 0.15, z: door.z, yaw: door.yaw }; // um pouco acima: cai no piso
  }

  /** Janelas falsas acompanham o dia (0) e a noite (1). */
  setNight(night: number): void {
    this.mats.window.color.lerpColors(this.windowDay, this.windowNight, Math.min(1, Math.max(0, night)));
  }

  dispose(): void {
    this.release();
    for (const b of this.built.values()) {
      b.build.root.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          // Placas têm material e textura próprios; os do kit são compartilhados (liberados abaixo).
          const mat = o.material as THREE.MeshBasicMaterial;
          if (mat.map) {
            mat.map.dispose();
            mat.dispose();
          }
          // Trechos de parede têm material próprio (dithering da câmera, kit.ts).
          if (o.userData.fadeOccluder && !Array.isArray(o.material)) (o.material as THREE.Material).dispose();
        }
      });
    }
    for (const m of Object.values(this.mats)) {
      if (m instanceof THREE.Material) {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        m.dispose();
      }
    }
    for (const r of this.doorMarkers) r.removeFromParent();
  }

  private space(id: string): BuiltSpace {
    let s = this.built.get(id);
    if (s) return s;
    const def = SPACES.get(id);
    if (!def) throw new Error(`[interiores] espaço desconhecido: ${id}`);
    const origin = new THREE.Vector3(POCKET.x + def.slot * POCKET.spacing, POCKET.y, POCKET.z);
    const build = def.build(this.mats);
    build.root.position.copy(origin);
    build.root.updateMatrixWorld(true);
    // Raycast da câmera com BVH (installBVH já trocou o raycast padrão das malhas).
    for (const m of build.cameraMeshes) m.geometry.computeBoundsTree();
    // Interior estático: sem recálculo de matrizes por frame.
    build.root.traverse((o) => {
      o.matrixAutoUpdate = false;
      o.matrixWorldAutoUpdate = false;
    });
    s = { id: def.id, build, origin, colliders: [] };
    this.built.set(id, s);
    return s;
  }

  /** Solta o espaço atual: tira da cena e remove os colisores. */
  private release(): void {
    const cur = this.current;
    if (!cur) return;
    for (const c of cur.colliders) this.physics.removeCollider(c, false);
    cur.colliders.length = 0;
    this.scene.remove(cur.build.root);
    this.current = null;
  }
}
