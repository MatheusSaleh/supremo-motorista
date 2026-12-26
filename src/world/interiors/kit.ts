// Kit de interiores (docs/PLANO-INTERIORES.md): peças simples (caixas com UV em escala de mundo) para montar
// cômodos de repartição. Tudo em coordenadas locais do espaço (chão em y = 0); o InteriorManager desloca o
// espaço para o "bolso" fora do mapa e cria os colisores a partir das caixas registradas aqui.
import * as THREE from 'three';
import { t, type StringKey } from '../../core/i18n';
import { canvasTexture, textTexture } from '../city/materials';

/** Caixa de colisão (meias-dimensões e centro, locais ao espaço). */
export interface BoxCollider {
  hx: number;
  hy: number;
  hz: number;
  x: number;
  y: number;
  z: number;
}

/** Ponto de chegada (pés) e para onde o Josué olha (0 = +Z). */
export interface SpawnSpec {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Para onde uma porta/elevador leva: de volta à porta da cidade ou a outro espaço. */
export type PortalTarget =
  | { kind: 'city'; door: string }
  | { kind: 'space'; space: string; spawn: string }
  /** Elevador do mapa contínuo (LevelLift): teleporta sem trocar de cena. */
  | { kind: 'world'; x: number; y: number; z: number; yaw: number };

export interface PortalSpec {
  x: number;
  y: number;
  z: number;
  radius: number;
  promptKey: StringKey;
  to: PortalTarget;
}

/** Onde fica um NPC com papel (I3): pés no chão local do espaço, olhando para `yaw` (0 = +Z). */
export interface NpcSpot {
  role: 'protocolista' | 'secretaria' | 'assessor' | 'seguranca';
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Sentado numa cadeira/mesa (pose `Sitting`); senão, de pé em idle. */
  seated: boolean;
}

/** Assento de espera (figurante barato da I3 pode sentar aqui): centro da cadeira e para onde olha. */
export interface SeatSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Resultado da montagem de um espaço (um andar). */
export interface SpaceBuild {
  root: THREE.Group;
  boxes: BoxCollider[];
  floors: readonly FloorSurface[];
  /** Malhas contra as quais a câmera colide. */
  cameraMeshes: THREE.Mesh[];
  spawns: Record<string, SpawnSpec>;
  portals: PortalSpec[];
  /** NPCs com papel deste andar (I3; quem os desenha é interiors/npcs). */
  npcs: NpcSpot[];
  /** Cadeiras de espera deste andar, para os figurantes sentados (I3). */
  seats: SeatSpot[];
}

export type FloorSurface = RoomRect & { surface: 'granilite' | 'carpet' };

export type Side = 'minX' | 'maxX' | 'minZ' | 'maxZ';

export interface Opening {
  side: Side;
  /** Centro da abertura ao longo da parede (coordenada X para paredes minZ/maxZ, Z para minX/maxX). */
  at: number;
  width: number;
  height: number;
}

export interface RoomRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type InteriorMaterials = ReturnType<typeof createInteriorMaterials>;

const WALL = 0.2;

/** Materiais compartilhados por todos os interiores (criados uma vez). */
export function createInteriorMaterials() {
  const std = (color: number, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  return {
    // Granilite de repartição: placas de 1 m com juntas e pontinhos.
    granite: std(0xffffff, 0.55, { map: graniteTexture() }),
    carpet: std(0x5d6b7a, 1),
    wall: std(0xe9e3d6, 0.9),
    wallLow: std(0xb7a68a, 0.85), // rodapé alto / lambri
    ceiling: std(0xf2f0ea, 1),
    wood: std(0x7b5a3c, 0.7),
    woodLight: std(0xb08a5e, 0.7),
    counterTop: std(0x3c3a37, 0.4),
    metal: std(0x9aa0a6, 0.35, { metalness: 0.6 }),
    darkMetal: std(0x4a4f55, 0.45, { metalness: 0.5 }),
    chair: std(0x2f4f6f, 0.8),
    plantPot: std(0x8b5a3c, 0.9),
    plant: std(0x3f7a3a, 0.9),
    paper: std(0xf7f5ee, 0.9),
    doorGlass: std(0x22313a, 0.15, { metalness: 0.3 }),
    // Luminárias e janelas: emissivas (não dependem das luzes; as janelas escurecem à noite).
    lamp: new THREE.MeshBasicMaterial({ color: 0xfffbf0 }),
    window: new THREE.MeshBasicMaterial({ color: 0xbcd7ec }),
    marker: new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
  };
}

/** Monta peças num grupo e registra colisores e malhas de câmera. */
export class RoomKit {
  readonly root = new THREE.Group();
  readonly boxes: BoxCollider[] = [];
  readonly cameraMeshes: THREE.Mesh[] = [];
  /** NPCs com papel e cadeiras de espera registrados durante a montagem (I3, #29). */
  readonly npcSpots: NpcSpot[] = [];
  readonly seatSpots: SeatSpot[] = [];
  /**
   * Peças repetidas (cadeiras, luminárias, puxadores, caixilhos…) esperando virar InstancedMesh:
   * caixas unitárias escaladas por matriz, agrupadas por material, e geometrias avulsas (folhagem).
   * Um andar da I1 tinha ~108 draw calls com uma malha por peça; instanciando, cada grupo vira uma.
   */
  private readonly instBoxes = new Map<THREE.Material, THREE.Matrix4[]>();
  private readonly instGeos = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] }>();

  readonly floors: FloorSurface[] = [];

  constructor(readonly mats: InteriorMaterials) {}

  /** Caixa decorativa instanciada (sem colisor nem câmera própria; quem chama registra o colisor se precisar). */
  private ibox(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, yaw = 0): void {
    let list = this.instBoxes.get(mat);
    if (!list) this.instBoxes.set(mat, (list = []));
    list.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
        new THREE.Vector3(w, h, d),
      ),
    );
  }

  private igeo(key: string, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sy = 1): void {
    let e = this.instGeos.get(key);
    if (!e) this.instGeos.set(key, (e = { geo, mat, matrices: [] }));
    e.matrices.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, sy, 1)));
  }

  /** Materializa as peças instanciadas (uma draw call por material/geometria). Chame ao fim da montagem. */
  finish(): void {
    for (const [mat, matrices] of this.instBoxes) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, matrices.length);
      matrices.forEach((mtx, i) => mesh.setMatrixAt(i, mtx));
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
    this.instBoxes.clear();
    for (const { geo, mat, matrices } of this.instGeos.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
      matrices.forEach((mtx, i) => mesh.setMatrixAt(i, mtx));
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
    this.instGeos.clear();
  }

  /**
   * Caixa com UV em escala de mundo (texturas repetem a cada `uvScale` m). `collide` cria colisor;
   * `camera` faz a câmera colidir (paredes, teto, móveis grandes).
   */
  box(
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    opts: { collide?: boolean; camera?: boolean; uvScale?: number } = {},
  ): THREE.Mesh {
    const { collide = true, camera = collide, uvScale = 1 } = opts;
    const mesh = new THREE.Mesh(worldUvBox(w, h, d, uvScale), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    if (collide) this.boxes.push({ hx: w / 2, hy: h / 2, hz: d / 2, x, y, z });
    if (camera) this.cameraMeshes.push(mesh);
    return mesh;
  }

  /**
   * Cômodo: piso, teto e quatro paredes (com aberturas). `skip` omite paredes compartilhadas com o cômodo
   * vizinho (a parede fica só de um lado). As paredes ficam do lado de fora do retângulo.
   */
  room(
    r: RoomRect,
    height: number,
    opts: { floor?: THREE.Material; openings?: Opening[]; skip?: Side[]; wainscot?: boolean } = {},
  ): void {
    const m = this.mats;
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;
    this.floors.push({ ...r, surface: opts.floor === m.carpet ? 'carpet' : 'granilite' });
    this.box(w + 2 * WALL, 0.2, d + 2 * WALL, opts.floor ?? m.granite, cx, -0.1, cz);
    this.box(w + 2 * WALL, 0.2, d + 2 * WALL, m.ceiling, cx, height + 0.1, cz);
    const openings = opts.openings ?? [];
    const sides: Side[] = ['minX', 'maxX', 'minZ', 'maxZ'];
    for (const side of sides) {
      if (opts.skip?.includes(side)) continue;
      const alongX = side === 'minZ' || side === 'maxZ';
      const from = alongX ? r.minX - WALL : r.minZ - WALL;
      const to = alongX ? r.maxX + WALL : r.maxZ + WALL;
      const fixed = side === 'minX' ? r.minX - WALL / 2 : side === 'maxX' ? r.maxX + WALL / 2 : side === 'minZ' ? r.minZ - WALL / 2 : r.maxZ + WALL / 2;
      this.wall(alongX, fixed, from, to, height, openings.filter((o) => o.side === side), opts.wainscot ?? true);
    }
  }

  /** Parede reta com aberturas (portas): segmentos cheios + verga acima de cada abertura. */
  wall(alongX: boolean, fixed: number, from: number, to: number, height: number, openings: Opening[], wainscot = true): void {
    const m = this.mats;
    const cuts = openings.map((o) => [o.at - o.width / 2, o.at + o.width / 2, o.height] as const).sort((a, b) => a[0] - b[0]);
    const seg = (a: number, b: number, y0: number, y1: number) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const len = b - a;
      const mid = (a + b) / 2;
      const h = y1 - y0;
      // Material próprio por trecho de parede: a câmera o dissolve em dithering (alphaHash) quando ele
      // fica entre ela e o Josué, sem precisar encurtar a distância de uma vez (CameraRig.fadeOccluder).
      const wm = m.wall.clone();
      wm.alphaHash = true;
      const segMesh = alongX ? this.box(len, h, WALL, wm, mid, y0 + h / 2, fixed, { uvScale: 2 }) : this.box(WALL, h, len, wm, fixed, y0 + h / 2, mid, { uvScale: 2 });
      segMesh.userData.fadeOccluder = true;
      // Lambri (faixa baixa mais escura), só visual e levemente saliente dos dois lados.
      if (wainscot && y0 === 0) {
        if (alongX) this.box(len, 0.9, WALL + 0.04, m.wallLow, mid, 0.45, fixed, { collide: false, camera: false });
        else this.box(WALL + 0.04, 0.9, len, m.wallLow, fixed, 0.45, mid, { collide: false, camera: false });
      }
    };
    let cursor = from;
    for (const [a, b, h] of cuts) {
      seg(cursor, a, 0, height);
      seg(a, b, h, height); // verga
      cursor = b;
    }
    seg(cursor, to, 0, height);
  }

  /** Painéis de luz no teto (grade), só visuais e instanciados. */
  ceilingLights(r: RoomRect, height: number, spacing = 3): void {
    for (let x = r.minX + spacing / 2; x < r.maxX; x += spacing)
      for (let z = r.minZ + spacing / 2; z < r.maxZ; z += spacing) this.ibox(1.2, 0.04, 0.6, this.mats.lamp, x, height - 0.02, z);
  }

  /** Luz pontual (sem sombra) para dar volume ao cômodo. */
  light(x: number, y: number, z: number, intensity = 9, distance = 14): void {
    const l = new THREE.PointLight(0xfff3e0, intensity, distance, 1.6);
    l.position.set(x, y, z);
    this.root.add(l);
  }

  /** Janela "falsa" (painel emissivo encostado na parede), voltada para dentro. */
  window(side: Side, fixed: number, at: number, width: number, y: number, height: number): void {
    const alongX = side === 'minZ' || side === 'maxZ';
    const inward = side === 'minX' || side === 'minZ' ? 1 : -1;
    const off = fixed + inward * 0.02;
    if (alongX) this.box(width, height, 0.02, this.mats.window, at, y, off, { collide: false });
    else this.box(0.02, height, width, this.mats.window, off, y, at, { collide: false });
    // Caixilho (instanciado).
    const frame = this.mats.darkMetal;
    if (alongX) {
      this.ibox(width + 0.1, 0.08, 0.06, frame, at, y + height / 2, off);
      this.ibox(width + 0.1, 0.08, 0.06, frame, at, y - height / 2, off);
    } else {
      this.ibox(0.06, 0.08, width + 0.1, frame, off, y + height / 2, at);
      this.ibox(0.06, 0.08, width + 0.1, frame, off, y - height / 2, at);
    }
  }

  /** Placa com texto (canvas), voltada para `yaw` (0 = olhando para +Z). */
  sign(textKey: StringKey, x: number, y: number, z: number, yaw: number, width = 2, opts: { sub?: StringKey; bg?: string; fg?: string } = {}): void {
    this.signText(t(textKey), x, y, z, yaw, width, { ...opts, sub: opts.sub ? t(opts.sub) : undefined });
  }

  /** Como `sign`, com o texto já resolvido (plaquetas numeradas dos andares gerados por seed). */
  signText(text: string, x: number, y: number, z: number, yaw: number, width = 2, opts: { sub?: string; bg?: string; fg?: string } = {}): void {
    const h = width / 4;
    const tex = textTexture(512, 128, (ctx) => {
      ctx.fillStyle = opts.bg ?? '#1f3b5a';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = opts.fg ?? '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${opts.sub ? 50 : 60}px sans-serif`;
      ctx.fillText(text, 256, opts.sub ? 48 : 66, 490);
      if (opts.sub) {
        ctx.font = '30px sans-serif';
        ctx.fillText(opts.sub, 256, 100, 490);
      }
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, h), new THREE.MeshBasicMaterial({ map: tex }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    this.root.add(mesh);
  }

  /** Porta de elevador (duas folhas de inox + moldura), encostada numa parede; `yaw` = frente. */
  elevatorDoor(x: number, z: number, yaw: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const m = this.mats;
    const add = (w: number, h: number, d: number, mat: THREE.Material, px: number, py: number, pz: number) => {
      const mesh = new THREE.Mesh(worldUvBox(w, h, d, 1), mat);
      mesh.position.set(px, py, pz);
      g.add(mesh);
    };
    add(1.6, 2.5, 0.08, m.darkMetal, 0, 1.25, 0.04);
    add(0.68, 2.3, 0.05, m.metal, -0.35, 1.15, 0.1);
    add(0.68, 2.3, 0.05, m.metal, 0.35, 1.15, 0.1);
    add(0.12, 0.2, 0.04, m.lamp, 0.95, 1.2, 0.08); // botão
    this.root.add(g);
  }

  /** Porta comum fechada (decorativa) com plaqueta, encostada numa parede; `yaw` = frente. */
  officeDoor(x: number, z: number, yaw: number, plate?: StringKey): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const m = this.mats;
    const leaf = new THREE.Mesh(worldUvBox(0.95, 2.15, 0.06, 1), m.wood);
    leaf.position.set(0, 1.075, 0.03);
    g.add(leaf);
    const knob = new THREE.Mesh(worldUvBox(0.06, 0.06, 0.08, 1), m.metal);
    knob.position.set(0.35, 1.0, 0.08);
    g.add(knob);
    this.root.add(g);
    if (plate) {
      const fx = Math.sin(yaw) * 0.07;
      const fz = Math.cos(yaw) * 0.07;
      this.sign(plate, x + fx, 1.75, z + fz, yaw, 0.6, { bg: '#d8c9a3', fg: '#2b2b2b' });
    }
  }

  /** Cadeira de escritório virada para +Z (assento, encosto, coluna e base); cabe alguém sentado nela. */
  deskChair(x: number, z: number): void {
    const m = this.mats;
    this.ibox(0.52, 0.08, 0.5, m.chair, x, 0.45, z);
    this.ibox(0.5, 0.55, 0.06, m.chair, x, 0.8, z - 0.27);
    this.ibox(0.07, 0.36, 0.07, m.darkMetal, x, 0.23, z);
    this.ibox(0.5, 0.05, 0.07, m.darkMetal, x, 0.03, z);
    this.ibox(0.07, 0.05, 0.5, m.darkMetal, x, 0.03, z);
    this.boxes.push({ hx: 0.3, hy: 0.5, hz: 0.3, x, y: 0.5, z });
  }

  /** Fileira de cadeiras de espera (assentos instanciados, um colisor só para a fileira). */
  chairRow(x: number, z: number, count: number, alongX: boolean, faceSign: 1 | -1): void {
    const m = this.mats;
    const len = count * 0.6;
    for (let i = 0; i < count; i++) {
      const o = -len / 2 + 0.3 + i * 0.6;
      const cx = alongX ? x + o : x;
      const cz = alongX ? z : z + o;
      this.ibox(0.5, 0.08, 0.5, m.chair, cx, 0.45, cz);
      // Figurantes da I3 sentam nestas cadeiras: frente = lado oposto ao encosto.
      this.seatSpots.push({ x: cx, y: 0, z: cz, yaw: alongX ? (faceSign > 0 ? 0 : Math.PI) : faceSign > 0 ? Math.PI / 2 : -Math.PI / 2 });
      const bx = alongX ? cx : cx - faceSign * 0.23;
      const bz = alongX ? cz - faceSign * 0.23 : cz;
      this.ibox(alongX ? 0.5 : 0.06, 0.5, alongX ? 0.06 : 0.5, m.chair, bx, 0.75, bz);
    }
    // Estrutura metálica e colisor da fileira inteira.
    this.ibox(alongX ? len : 0.1, 0.06, alongX ? 0.1 : len, m.darkMetal, x, 0.38, z);
    this.boxes.push({ hx: alongX ? len / 2 : 0.3, hy: 0.5, hz: alongX ? 0.3 : len / 2, x, y: 0.5, z });
  }

  /** Vaso com planta (vaso e folhagem instanciados; colisor fino). */
  plant(x: number, z: number): void {
    const m = this.mats;
    this.ibox(0.5, 0.5, 0.5, m.plantPot, x, 0.25, z);
    this.boxes.push({ hx: 0.25, hy: 0.25, hz: 0.25, x, y: 0.25, z });
    this.igeo('folhagem', new THREE.IcosahedronGeometry(0.45, 0), m.plant, x, 0.95, z, 1.3);
  }

  /** Mesa com tampo e pilha de papéis. */
  desk(x: number, z: number, w: number, d: number, papers = true): void {
    const m = this.mats;
    this.box(w, 0.05, d, m.woodLight, x, 0.76, z, { collide: false });
    this.box(w - 0.1, 0.72, 0.04, m.wood, x, 0.37, z - d / 2 + 0.05, { collide: false, camera: false });
    this.boxes.push({ hx: w / 2, hy: 0.4, hz: d / 2, x, y: 0.4, z });
    if (papers) {
      for (let i = 0; i < 4; i++) this.ibox(0.3, 0.06, 0.4, m.paper, x - w / 4 + i * 0.07, 0.82 + i * 0.06, z + (i % 2) * 0.03);
    }
  }

  /** Arquivo de aço (gaveteiro alto). */
  fileCabinet(x: number, z: number, yaw: number): void {
    const m = this.mats;
    const alongX = Math.abs(Math.sin(yaw)) < 0.5;
    this.box(alongX ? 0.5 : 0.6, 1.35, alongX ? 0.6 : 0.5, m.darkMetal, x, 0.675, z);
    for (let i = 0; i < 4; i++) {
      const fx = Math.sin(yaw) * 0.31;
      const fz = Math.cos(yaw) * 0.31;
      this.ibox(alongX ? 0.2 : 0.02, 0.03, alongX ? 0.02 : 0.2, m.metal, x + fx, 0.25 + i * 0.32, z + fz);
    }
  }

  /** Marcador amarelo no chão (onde fica uma porta/elevador interativo). */
  marker(x: number, z: number, radius: number): void {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.75, radius, 32).rotateX(-Math.PI / 2), this.mats.marker);
    ring.position.set(x, 0.02, z);
    ring.userData.marker = true;
    this.root.add(ring);
  }
}

/** BoxGeometry com UV proporcional ao tamanho de cada face (texturas em escala de mundo). */
function worldUvBox(w: number, h: number, d: number, scale: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // Ordem das faces: +X, −X, +Y, −Y, +Z, −Z (4 vértices cada).
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / scale, (uv.getY(i) * dims[f][1]) / scale);
    }
  return g;
}

function graniteTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#cfc8ba';
    ctx.fillRect(0, 0, 128, 128);
    // Pontinhos determinísticos (granilite).
    let s = 12345;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
      const v = 120 + Math.floor(rnd() * 90);
      ctx.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      ctx.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
    ctx.fillStyle = '#9e978a';
    ctx.fillRect(0, 0, 128, 2);
    ctx.fillRect(0, 0, 2, 128);
  });
}
