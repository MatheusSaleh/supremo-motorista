// Corpo "cabeçudo" dos personagens (o mesmo desenho dos vídeos do canal), gerado em código sobre o esqueleto
// Mixamo do jogo: os clips, a IK do volante e a pose do escritório continuam valendo sem mudança.
//  - remodelSkeleton(): encurta as pernas e os braços do esqueleto e acerta os clips para a nova altura do quadril;
//  - personaGeometry(): uma malha só por pessoa (cores nos vértices, pesos nos ossos), guardada em cache.
// Todos dividem o mesmo material: trocar de pessoa é trocar de geometria (CharacterAsset.dress).
import * as THREE from 'three';
import type { Persona, HeadShape } from '../data/elenco';

const B = 'mixamorig';
/** Proporções em relação ao esqueleto original (gente de verdade): pernas curtas, mão e pé pequenos. */
const LEG = 0.62;
const ARM = 0.94;
const FOOT = 0.8;
const FINGER = 0.6;
const SPINE = 1.02;
/** Da medida do desenho da cabeça (nos vídeos) para metros. */
const HEAD = 1.56;
/** Expoente da "superelipse" da cabeça: 2 = oval, mais = quadradona. */
const N = 2.5;

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- esqueleto

const isFinger = (name: string) => /Hand(Thumb|Index|Middle|Ring|Pinky)\d/.test(name);

/** Quanto (rad) a cabeça abaixa na pose sentada para o rosto olhar para a frente. */
const SEATED_NOD = 0.27;

/** Muda as proporções dos ossos (na pose de repouso) e devolve os clips com o quadril na altura nova. */
export function remodelSkeleton(root: THREE.Object3D, clips: readonly THREE.AnimationClip[]): THREE.AnimationClip[] {
  root.updateMatrixWorld(true);
  const y = (name: string) => root.getObjectByName(B + name)!.getWorldPosition(V(0, 0, 0)).y;
  const hips = root.getObjectByName(`${B}Hips`)!;
  const legLength = y('LeftUpLeg') - y('LeftFoot');
  const drop = legLength * (1 - LEG) + y('LeftFoot') * (1 - FOOT);
  const rest = hips.position.y;
  root.traverse((o) => {
    const n = o.name.replace(B, '');
    if (/^(Left|Right)(Leg|Foot)$/.test(n)) o.position.multiplyScalar(LEG);
    else if (/Toe/.test(n)) o.position.multiplyScalar(FOOT);
    else if (/^(Left|Right)(ForeArm|Hand)$/.test(n)) o.position.multiplyScalar(ARM);
    else if (isFinger(n)) o.position.multiplyScalar(FINGER);
    else if (/^(Spine\d?|Neck)$/.test(n)) o.position.multiplyScalar(SPINE);
  });
  hips.position.y -= drop;
  root.updateMatrixWorld(true);
  return clips.map((clip) => {
    const c = clip.clone();
    for (const track of c.tracks) {
      if (track.name === `${B}Head.quaternion` && /sit/i.test(c.name)) {
        // A pose sentada original olha para cima; numa cabeça deste tamanho isso vira nuca no teto.
        const q = new THREE.Quaternion();
        const level = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), SEATED_NOD);
        for (let i = 0; i < track.values.length; i += 4) q.fromArray(track.values, i).multiply(level).toArray(track.values, i);
      }
      if (track.name !== `${hips.name}.position`) continue;
      const v = track.values;
      for (let i = 1; i < v.length; i += 3) {
        // Sentado, o quadril fica quase no chão da pose: só a altura do que sobra de perna muda.
        v[i] = v[i] > rest * 0.5 ? rest - drop - (rest - v[i]) * LEG : v[i];
      }
    }
    return c;
  });
}

// ---------------------------------------------------------------- montagem da malha

/** Pesos de um vértice: até dois ossos. */
type Weights = readonly [bone: string, w: number, other?: string];
type Skin = string | ((p: THREE.Vector3) => Weights);

class BodyBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly si: number[] = [];
  private readonly sw: number[] = [];
  private readonly idx: number[] = [];

  constructor(private readonly boneIndex: (name: string) => number) {}

  /** Acrescenta uma peça já na posição de repouso do corpo. `flat`: faces retas, como madeira talhada. */
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, skin: Skin, flat = false): void {
    let g = geo;
    if (flat && g.index) g = g.toNonIndexed();
    if (flat || !g.attributes.normal) g.computeVertexNormals();
    const c = new THREE.Color(color);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const base = this.pos.length / 3;
    const v = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.r, c.g, c.b);
      const [a, w, b] = typeof skin === 'string' ? ([skin, 1] as const) : skin(v);
      this.si.push(this.boneIndex(a), b ? this.boneIndex(b) : 0, 0, 0);
      this.sw.push(b ? w : 1, b ? 1 - w : 0, 0, 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    if (g !== geo) g.dispose();
    geo.dispose();
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    return g;
  }
}

/** Grade (linhas × colunas) → geometria. `closed`: a última coluna repete a primeira posição. */
function grid(rows: readonly (readonly THREE.Vector3[])[]): THREE.BufferGeometry {
  const cols = rows[0].length;
  const pos = rows.flatMap((r) => r.flatMap((p) => [p.x, p.y, p.z]));
  const idx: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < cols - 1; k++) {
      const a = i * cols + k;
      idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const place = (g: THREE.BufferGeometry, p: THREE.Vector3, r: readonly [number, number, number] = [0, 0, 0], s: readonly [number, number, number] = [1, 1, 1]) =>
  g.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s)));

// ---------------------------------------------------------------- cabeça

/** Perfis: [altura −1…1, largura, frente, trás]. */
const SHAPES: Record<HeadShape, { rx: number; rz: number; h: number; p: readonly (readonly [number, number, number, number])[] }> = {
  comprida: { rx: 0.118, rz: 0.128, h: 0.186, p: [[-1, 0.42, 0.5, 0.35], [-0.86, 0.7, 0.86, 0.6], [-0.5, 0.86, 0.98, 0.85], [0, 0.95, 1, 1], [0.45, 1, 1, 1.08], [0.8, 0.86, 0.86, 0.95], [1, 0.5, 0.45, 0.5]] },
  pera: { rx: 0.158, rz: 0.138, h: 0.166, p: [[-1, 0.5, 0.55, 0.4], [-0.84, 0.86, 0.95, 0.75], [-0.45, 1.04, 1.06, 0.95], [0, 0.9, 0.97, 0.98], [0.45, 0.72, 0.86, 0.95], [0.8, 0.58, 0.68, 0.76], [1, 0.34, 0.36, 0.4]] },
  triangulo: { rx: 0.142, rz: 0.13, h: 0.168, p: [[-1, 0.2, 0.42, 0.2], [-0.84, 0.42, 0.74, 0.45], [-0.45, 0.72, 0.92, 0.78], [0, 0.95, 0.99, 1], [0.45, 1.04, 1, 1.08], [0.8, 0.9, 0.86, 0.95], [1, 0.52, 0.46, 0.5]] },
  quadrada: { rx: 0.146, rz: 0.134, h: 0.166, p: [[-1, 0.74, 0.7, 0.5], [-0.86, 0.96, 0.96, 0.8], [-0.45, 1.04, 1.02, 0.95], [0, 1, 1, 1], [0.45, 0.97, 0.97, 1.02], [0.8, 0.86, 0.84, 0.9], [1, 0.56, 0.5, 0.52]] },
};

/** Medidas da cabeça na unidade do desenho: origem no centro, +Z = rosto. */
class HeadForm {
  readonly h: number;
  readonly rz0: number;
  private readonly s: (typeof SHAPES)[HeadShape];

  constructor(shape: HeadShape) {
    this.s = SHAPES[shape];
    this.h = this.s.h;
    this.rz0 = this.s.rz;
  }

  private at(k: 1 | 2 | 3, y: number): number {
    const u = clamp(y / this.h, -1, 1);
    const p = this.s.p;
    const i = Math.max(1, p.findIndex((q) => q[0] >= u));
    const x = (u - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
    return lerp(p[i - 1][k], p[i][k], x * x * (3 - 2 * x) * 0.35 + x * 0.65);
  }

  rx(y: number): number { return this.s.rx * this.at(1, y); }
  front(y: number): number { return this.s.rz * this.at(2, y); }
  back(y: number): number { return this.s.rz * this.at(3, y); }

  /** Profundidade do rosto em (x, y). */
  z(x: number, y: number): number {
    return this.front(y) * Math.pow(Math.max(0.001, 1 - Math.pow(Math.abs(x) / this.rx(y), N)), 1 / N);
  }

  /** Ponto da superfície no ângulo fi (0 = nariz, ±π = nuca) e altura u (−1…1), afastado `gap`. */
  point(fi: number, u: number, gap = 0): THREE.Vector3 {
    const y = u * this.h;
    const s = Math.sin(fi);
    const c = Math.cos(fi);
    const e = 2 / N;
    const r = c >= 0 ? this.front(y) : this.back(y);
    return V(
      Math.sign(s) * Math.abs(s) ** e * (this.rx(y) + gap),
      y + (u > 0.6 ? gap * (u - 0.6) * 2.5 : 0),
      Math.sign(c) * Math.abs(c) ** e * (r + gap),
    );
  }

  /** A cabeça inteira, fechada em cima e embaixo. */
  skull(cols = 40, rings = 26): THREE.BufferGeometry {
    const rows: THREE.Vector3[][] = [];
    const cap = (u: number, y: number) => Array.from({ length: cols + 1 }, () => V(0, u * this.h + y, 0));
    rows.push(cap(-1, -0.008));
    for (let i = 0; i <= rings; i++) rows.push(Array.from({ length: cols + 1 }, (_, k) => this.point((k / cols) * Math.PI * 2 - Math.PI, lerp(-1, 1, i / rings))));
    rows.push(cap(1, 0.016));
    return grid(rows);
  }

  /**
   * Cabelo: casca da linha `from(fi)` até `to`, com a borda dobrada até a pele (tem espessura). `close` fecha o
   * alto da cabeça; `arc` = meia-abertura a partir da nuca (π = volta inteira).
   */
  hair(from: (fi: number) => number, gap: (fi: number, u: number) => number, { to = 1, close = true, arc = Math.PI, cols = 56, n = 12 } = {}): THREE.BufferGeometry {
    // A emenda da volta inteira fica na nuca; o arco aberto é centrado nela.
    const mid = arc < Math.PI ? Math.PI : 0;
    const fis = Array.from({ length: cols + 1 }, (_, k) => mid + lerp(-arc, arc, k / cols)).map((f) => (f > Math.PI ? f - Math.PI * 2 : f));
    // Nas pontas de um arco aberto o tufo afina e arredonda, para não ficar um corte reto.
    const edge = (k: number) => (arc < Math.PI ? Math.sqrt(smooth(Math.min(k, cols - k) / 9)) : 1);
    const row = (i: number, thick: number) => fis.map((fi, k) => {
      const low = Math.min(from(fi), to);
      const mid = lerp(low, to, 0.45);
      const e = edge(k);
      const u = lerp(lerp(mid, low, e), lerp(mid, to, e), i / n);
      // Fechado em cima só na careca: a espessura vai a zero nas duas bordas, em curva.
      const round = close ? 1 : Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp(i / n, 0.04, 0.96))));
      return this.point(fi, u, gap(fi, u) * thick * e * round + 0.0005);
    });
    const rows = [row(0, 0)];
    for (let i = 0; i <= n; i++) rows.push(row(i, 1));
    if (close) rows.push(fis.map((fi) => V(0, this.h * to + gap(fi, to) + 0.016, 0)));
    else rows.push(row(n, 0));
    return grid(rows);
  }
}

/** Linha do cabelo: testa alta, costeleta e nuca. */
function hairline(fi: number): number {
  const a = Math.abs(fi) / Math.PI;
  if (a < 0.3) return 0.56;
  if (a < 0.4) return lerp(0.56, -0.05, (a - 0.3) / 0.1);
  if (a < 0.5) return -0.05;
  return lerp(-0.05, -0.42, clamp((a - 0.5) / 0.3, 0, 1));
}

const EYE_R = 0.0305;
const INK = 0x17191f;

function buildHead(b: BodyBuilder, p: Persona, toBody: THREE.Matrix4): void {
  const M = new HeadForm(p.head);
  const H = M.h;
  const bone = `${B}Head`;
  const add = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => b.add(g.applyMatrix4(toBody), color, bone);
  const skin = new THREE.Color(p.skin);
  const shade = (k: number) => skin.clone().multiplyScalar(k);
  const ball = (seg = 14) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));

  add(M.skull(), skin);

  // Orelhas.
  for (const s of [1, -1]) {
    const x = M.rx(0) * 0.98;
    add(place(ball(12), V(s * (x + 0.006 * p.ear), 0, -0.012), [0, s * -0.45, s * -0.12], [0.017 * p.ear, 0.036 * p.ear, 0.026 * p.ear]), skin);
    add(place(ball(10), V(s * (x + 0.013 * p.ear), 0, -0.002), [0, s * -0.45, s * -0.12], [0.009 * p.ear, 0.023 * p.ear, 0.017 * p.ear]), shade(0.8));
  }

  // Nariz: gota com a ponta corada.
  const [nw, nh, nd] = p.nose;
  const zn = M.z(0, -0.012);
  const profile = [[0, 0.5], [0.42, 0.42], [0.62, 0.05], [1, -0.45], [0.95, -0.8], [0.5, -1], [0, -1.02]].map(([x, y]) => new THREE.Vector2(x, y));
  const drop = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(14).map((q) => q.setX(Math.max(0.0001, q.x))).reverse(), 16);
  add(place(drop, V(0, -0.012, zn + 0.004 * nd), [-0.32, 0, 0], [0.0225 * nw, 0.036 * nh, 0.03 * nd]), shade(0.94));
  add(place(ball(12), V(0, -0.034 - 0.008 * nh, zn + 0.021 * nd), [0, 0, 0], [0.02 * nw, 0.016 * nh, 0.016 * nd]), skin.clone().lerp(new THREE.Color(0xd8483a), 0.22));

  buildHair(M, p, add);

  // Olhos: globo saltado com pálpebra pesada.
  const eyeY = 0.028;
  const eyeX = M.rx(eyeY) * 0.41;
  for (const s of [1, -1]) {
    const eye = new THREE.Matrix4().compose(V(s * eyeX, eyeY, M.z(eyeX, eyeY) - 0.011), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 0.12, 0)), V(1, 1, 1));
    const part = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => add(g.applyMatrix4(eye), color);
    const disc = (r: number, open: number) => new THREE.SphereGeometry(r, 18, 5, 0, Math.PI * 2, 0, open).rotateX(Math.PI / 2);
    part(new THREE.SphereGeometry(EYE_R, 20, 14), 0xfbf6ea);
    part(disc(EYE_R * 1.012, 0.5), p.iris ?? 0x5a3418);
    part(disc(EYE_R * 1.03, 0.27), 0x0f0f12);
    part(place(new THREE.SphereGeometry(0.0042, 8, 6), V(0.006, 0.009, EYE_R * 1.01)), 0xffffff);
    const lid = (r: number, turn: number) => new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(turn);
    part(lid(EYE_R * 1.1, -0.62), skin);
    part(lid(EYE_R * 1.09, Math.PI + 0.42), skin);
  }

  // Sobrancelhas e bigode.
  for (const s of [1, -1]) {
    const y = eyeY + 0.05;
    add(place(new THREE.CapsuleGeometry(1, 2.6, 4, 8), V(s * eyeX, y, M.z(eyeX, y) + 0.004), [0, s * 0.32, Math.PI / 2 + s * (p.smile < 0 ? 0.16 : -0.06)], [0.0088 * p.brow, 0.0118, 0.009]), p.hair);
    if (p.mustache) add(place(new THREE.CapsuleGeometry(1, 2.2, 4, 8), V(s * 0.024, -0.054, M.z(0.024, -0.054) + 0.007), [0, s * 0.3, Math.PI / 2 - s * 0.28], [0.0115, 0.0125, 0.011]), p.hair);
    // Bochecha corada, colada na curva do rosto.
    const cx = M.rx(-0.04) * 0.6;
    const disc = Array.from({ length: 3 }, (_, i) => Array.from({ length: 19 }, (_, k) => {
      const a = (k / 18) * Math.PI * 2;
      const x = s * cx + Math.cos(a) * 0.021 * (i / 2);
      const yy = -0.04 + Math.sin(a) * 0.021 * (i / 2);
      return V(x, yy, M.z(x, yy) + 0.0022);
    }));
    add(grid(disc.reverse()), skin.clone().lerp(new THREE.Color(0xd9402e), 0.24));
  }

  if (p.glasses) {
    const frame = 0x22252c;
    const r = 0.037;
    for (const s of [1, -1]) {
      add(place(new THREE.TorusGeometry(r, 0.0048, 6, 22), V(s * eyeX, eyeY, M.z(eyeX, eyeY) + 0.017), [0, s * 0.16, 0]), frame);
      add(place(new THREE.BoxGeometry(0.005, 0.006, 0.1), V(s * (M.rx(eyeY) + 0.002), eyeY + 0.004, M.front(eyeY) * 0.45)), frame);
    }
    add(place(new THREE.BoxGeometry(Math.max(0.006, eyeX * 2 - r * 2 + 0.006), 0.0055, 0.006), V(0, eyeY + 0.006, M.z(0, eyeY) + 0.017)), frame);
  }

  // Boca: um traço que acompanha a curva do rosto.
  const my = -H * (p.mustache ? 0.6 : 0.52);
  const mouth = Array.from({ length: 9 }, (_, i) => {
    const u = i / 4 - 1;
    const x = u * 0.034;
    const y = my + p.smile * (u * u - 0.4) * 0.02 + u * 0.0025;
    return V(x, y, M.z(x, y) + 0.001);
  });
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouth), 16, 0.0034, 6), INK);
}

function buildHair(M: HeadForm, p: Persona, add: (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => void): void {
  const H = M.h;
  const blob = (x: number, y: number, z: number, r: readonly [number, number, number], rot: readonly [number, number, number] = [0, 0, 0]) =>
    add(place(new THREE.SphereGeometry(1, 14, 10), V(x, y, z), rot, r), p.hair);
  const cap = (extra: number) => add(M.hair(hairline, (_, u) => 0.012 + extra * clamp(u, 0, 1) ** 2), p.hair);
  switch (p.hairStyle) {
    case 'careca':
      break;
    case 'curto':
      cap(0.014);
      break;
    case 'topete':
      cap(0.014);
      for (let i = 0; i < 5; i++) blob(-0.05 + i * 0.026, H * (0.92 + 0.05 * i), M.front(H * 0.7) * 0.78 - i * 0.004, [0.03, 0.05 + 0.006 * i, 0.036], [0.3, 0, -0.5 - 0.1 * i]);
      break;
    case 'lateral': // careca em cima, tufos dos lados
      add(M.hair((fi) => Math.min(0.3, hairline(fi)), (fi, u) => 0.026 * (1 + 0.2 * Math.sin(fi * 9 + u * 7)), { to: 0.5, close: false, arc: Math.PI * 0.62 }), p.hair);
      break;
    case 'capacete':
      add(M.hair((fi) => {
        const a = Math.abs(fi) / Math.PI;
        return a < 0.26 ? 0.42 : lerp(0.42, -0.78, smooth((a - 0.26) / 0.05));
      }, (_, u) => 0.029 + 0.02 * clamp(1 - Math.abs(u), 0, 1) + 0.012 * clamp(u, 0, 1)), p.hair);
      break;
    case 'coque':
      cap(0);
      blob(0, H + 0.03, -0.03, [0.058, 0.05, 0.055]);
      break;
    case 'rabo':
      cap(0.01);
      {
        // Fio do rabo: [altura, profundidade, grossura], preenchido por gomos que se encaixam.
        const path = new THREE.CatmullRomCurve3([[0.98, -0.5, 0.034], [1.02, -0.85, 0.042], [0.72, -1.2, 0.044], [0.25, -1.38, 0.042], [-0.25, -1.36, 0.036], [-0.65, -1.26, 0.022]].map((q) => V(...(q as [number, number, number]))));
        for (let i = 0; i <= 12; i++) {
          const { x: y, y: z, z: r } = path.getPoint(i / 12);
          blob(0.045 + 0.035 * (1 - y), y * H, z * M.rz0, [r, r * 1.2, r], [0.2, 0, 0]);
        }
      }
      add(place(new THREE.TorusGeometry(0.022, 0.008, 6, 14), V(0.045, 0.98 * H, -M.rz0 * 0.42), [0.9, 0, 0]), 0x8c2f39);
      break;
  }
}

// ---------------------------------------------------------------- corpo

/** Tronco: [altura 0 (barra do paletó) … 1 (gola), meia-largura, meia-profundidade], em metros. */
const TORSO: readonly (readonly [number, number, number])[] = [
  [0, 0.178, 0.126], [0.05, 0.176, 0.126], [0.3, 0.158, 0.114], [0.55, 0.164, 0.118], [0.8, 0.17, 0.116], [0.91, 0.146, 0.1], [0.97, 0.098, 0.082], [1, 0.07, 0.07],
];

function buildTorso(b: BodyBuilder, p: Persona, rest: (name: string) => THREE.Vector3): void {
  const hips = rest('Hips');
  const neck = rest('Neck');
  const y0 = hips.y - 0.035;
  const y1 = neck.y + 0.02;
  const zc = (rest('Spine1').z + hips.z) / 2;
  const belly = p.belly ?? 0;
  const chest = p.chest ?? 0;
  const slim = p.slim ?? 0;

  const size = (v: number): { rx: number; rz: number; dz: number } => {
    const i = Math.max(1, TORSO.findIndex((q) => q[0] >= v));
    const x = clamp((v - TORSO[i - 1][0]) / (TORSO[i][0] - TORSO[i - 1][0]), 0, 1);
    let rx = lerp(TORSO[i - 1][1], TORSO[i][1], smooth(x));
    let rz = lerp(TORSO[i - 1][2], TORSO[i][2], smooth(x));
    const kb = belly * Math.exp(-(((v - 0.3) / 0.26) ** 2));
    const kc = chest * Math.exp(-(((v - 0.75) / 0.18) ** 2));
    const thin = 1 - 0.14 * slim * smooth(v / 0.3) * (1 - smooth((v - 0.85) / 0.1));
    rx *= thin * (1 + 0.24 * kb + 0.1 * kc);
    rz *= thin * (1 + 0.45 * kb + 0.12 * kc);
    if (p.feminine) {
      const waist = Math.exp(-(((v - 0.42) / 0.16) ** 2));
      rx *= 1 - 0.16 * waist + 0.05 * (1 - smooth(v / 0.25));
      rz *= 1 - 0.1 * waist;
    }
    return { rx, rz, dz: 0.022 * kb };
  };
  const e = 2 / 2.25;
  const ring = (v: number, grow = 0): THREE.Vector3[] => {
    const { rx, rz, dz } = size(v);
    return Array.from({ length: 29 }, (_, k) => {
      const a = (k / 28) * Math.PI * 2 - Math.PI;
      const s = Math.sin(a);
      const c = Math.cos(a);
      return V(Math.sign(s) * Math.abs(s) ** e * (rx + grow), lerp(y0, y1, v), zc + dz + Math.sign(c) * Math.abs(c) ** e * (rz + grow));
    });
  };

  // Pesos: do quadril para o peito, trocando de osso aos poucos.
  const chain = ['Hips', 'Spine', 'Spine1', 'Spine2'].map((n) => ({ name: B + n, y: rest(n).y }));
  const skin = (q: THREE.Vector3): Weights => {
    let i = chain.length - 1;
    while (i > 0 && q.y < chain[i].y) i--;
    const next = chain[i + 1];
    if (!next) return [chain[i].name, 1];
    return [chain[i].name, 1 - smooth((q.y - chain[i].y) / (next.y - chain[i].y)), next.name];
  };

  const inner = ring(0, -0.012);
  const rows = [Array.from({ length: 29 }, () => V(0, y0 + 0.01, zc)), inner, ring(0, 0.006), ring(0.045, 0.006), ring(0.05)];
  for (let i = 1; i <= 14; i++) rows.push(ring(lerp(0.05, 0.97, i / 14)));
  rows.push(ring(1));
  b.add(grid(rows), p.suit, skin, true);

  // Frente do paletó: lapela, camisa e gravata acompanham a curva do peito.
  const surface = (x: number, y: number): number => {
    const { rx, rz, dz } = size(clamp((y - y0) / (y1 - y0), 0, 1));
    return zc + dz + rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.25)), 1 / 2.25);
  };
  const patch = (rowsAt: readonly (readonly [number, number])[], off: number, color: THREE.ColorRepresentation) => {
    // rowsAt: [altura, meia-largura], de baixo para cima.
    const fine: THREE.Vector3[][] = [];
    for (let i = 0; i < rowsAt.length - 1; i++) {
      const [ya, wa] = rowsAt[i];
      const [yb, wb] = rowsAt[i + 1];
      for (let k = i ? 1 : 0; k <= 8; k++) {
        const y = lerp(ya, yb, k / 8);
        const w = lerp(wa, wb, k / 8);
        fine.push(Array.from({ length: 9 }, (_, j) => { const x = lerp(-w, w, j / 8); return V(x, y, surface(x, y) + off); }));
      }
    }
    b.add(grid(fine), color, skin);
  };
  const top = lerp(y0, y1, 0.93);
  const len = (y1 - y0) * 0.42;
  const suit = new THREE.Color(p.suit);
  patch([[top - len * 1.1, 0.001], [top - len * 0.32, 0.057], [top, 0.066]], 0.006, suit.clone().lerp(new THREE.Color(0xffffff), 0.13));
  patch([[top - len * 0.95, 0.001], [top, 0.05]], 0.0105, 0xf1efe8);
  if (p.tie !== undefined) {
    patch([[top - len * 0.86, 0.001], [top - len * 0.7, 0.0165], [top - len * 0.2, 0.008]], 0.0145, p.tie);
    patch([[top - len * 0.2, 0.0085], [top - len * 0.08, 0.0145]], 0.017, p.tie);
  }

  // Pescoço (preso à cabeça em cima e ao peito embaixo) e o fundilho da calça.
  const head = rest('Head');
  const neckGeo = new THREE.CylinderGeometry(0.056, 0.064, head.y - neck.y + 0.07, 14, 3).translate(0, (head.y + neck.y) / 2, (head.z + neck.z) / 2);
  b.add(neckGeo, new THREE.Color(p.skin).multiplyScalar(0.92), (q) => [`${B}Neck`, 1 - smooth((q.y - neck.y) / (head.y - neck.y + 0.03)), `${B}Head`]);
  b.add(place(new THREE.SphereGeometry(1, 12, 8), V(0, hips.y - 0.05, zc), [0, 0, 0], [0.13 * (1 + 0.15 * belly), 0.075, 0.1]), new THREE.Color(p.pants).multiplyScalar(0.92), `${B}Hips`, true);
}

/** Gomo de braço ou perna entre duas juntas: cilindro facetado, mais largo em cima, com a junta redonda. */
function segment(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, sides = 8): THREE.BufferGeometry {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1).rotateY(Math.PI / sides).translate(0, len / 2, 0);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize())).translate(from.x, from.y, from.z);
}

function buildLimbs(b: BodyBuilder, p: Persona, rest: (name: string) => THREE.Vector3): void {
  const thick = 1 - 0.12 * (p.slim ?? 0) + 0.1 * (p.belly ?? 0) + 0.12 * (p.chest ?? 0);
  const joint = (at: THREE.Vector3, r: number) => new THREE.IcosahedronGeometry(r, 1).translate(at.x, at.y, at.z);
  for (const side of ['Left', 'Right']) {
    const shoulder = rest(`${side}Arm`);
    const elbow = rest(`${side}ForeArm`);
    const wrist = rest(`${side}Hand`);
    const upper = `${B}${side}Arm`;
    const lower = `${B}${side}ForeArm`;
    const hand = `${B}${side}Hand`;
    const suit = new THREE.Color(p.suit);
    const ra = 0.052 * thick;
    const rb = 0.044 * thick;
    b.add(joint(shoulder, ra * 1.16), suit, upper, true);
    b.add(segment(shoulder, elbow, ra, rb * 1.06), suit, upper, true);
    b.add(joint(elbow, rb * 1.08), suit, lower, true);
    const along = wrist.clone().sub(elbow).normalize();
    b.add(segment(elbow, wrist, rb, rb * 0.94), suit, lower, true);
    // Punho da camisa e a mão: bola facetada com o dedão.
    b.add(segment(wrist.clone().addScaledVector(along, -0.004), wrist.clone().addScaledVector(along, 0.01), rb * 0.8, rb * 0.8), 0xf1efe8, hand, true);
    const palm = wrist.clone().addScaledVector(along, 0.052);
    b.add(place(new THREE.IcosahedronGeometry(1, 1), palm, [0, 0, 0], [0.052, 0.04, 0.046]), p.skin, hand, true);
    const thumb = rest(`${side}HandThumb2`).sub(wrist).normalize();
    b.add(place(new THREE.IcosahedronGeometry(0.019, 1), palm.clone().addScaledVector(thumb, 0.044)), p.skin, hand, true);

    const hip = rest(`${side}UpLeg`);
    const knee = rest(`${side}Leg`);
    const ankle = rest(`${side}Foot`);
    const pants = new THREE.Color(p.pants);
    const thigh = `${B}${side}UpLeg`;
    const shin = `${B}${side}Leg`;
    const foot = `${B}${side}Foot`;
    const rt = 0.076 * (1 - 0.08 * (p.slim ?? 0) + 0.06 * (p.belly ?? 0));
    b.add(segment(hip.clone().setY(hip.y + 0.02), knee, rt * 1.04, rt * 0.94), pants, thigh, true);
    b.add(joint(knee, rt * 0.93), pants, shin, true);
    b.add(segment(knee, ankle.clone().setY(ankle.y - 0.03), rt * 0.93, rt * 0.88), pants, shin, true);
    // Sapato: bico redondo e sola fina, assentado no chão.
    const toe = rest(`${side}ToeBase`);
    const yaw = Math.atan2(toe.x - ankle.x, toe.z - ankle.z) * 0.6;
    const at = V(ankle.x, 0, ankle.z);
    const shoe = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => b.add(g.rotateY(yaw).translate(at.x, at.y, at.z), color, foot, true);
    shoe(place(new THREE.IcosahedronGeometry(1, 2), V(0, 0.045, 0.045), [0, 0, 0], [0.062, 0.042, 0.115]), p.shoes);
    shoe(place(new THREE.CylinderGeometry(1, 1, 1, 14), V(0, 0.009, 0.045), [0, 0, 0], [0.064, 0.018, 0.118]), new THREE.Color(p.shoes).lerp(new THREE.Color(0x8d8781), 0.25));
  }
}

// ---------------------------------------------------------------- multidão

/** Altura do quadril do boneco da multidão (m): a perna gira a partir daqui. */
export const CROWD_HIP = 0.57;
/** Afastamento de cada perna do centro do corpo (m). */
export const CROWD_LEG_X = 0.085;

/**
 * Peças leves do mesmo desenho para pedestres e figurantes (instancing, ~900 triângulos por pessoa): tronco com os
 * braços, cabeça, cabelo e perna recebem a cor por instância; o rosto já vem pintado nos vértices. Pés em y = 0,
 * menos a perna, que tem o quadril na origem.
 */
export function crowdGeometry(): Record<'torso' | 'head' | 'hair' | 'face' | 'leg', THREE.BufferGeometry> {
  const merge = (build: (add: (g: THREE.BufferGeometry, color?: THREE.ColorRepresentation, flat?: boolean) => void) => void) => {
    const b = new BodyBuilder(() => 0);
    build((g, color = 0xffffff, flat = false) => b.add(g, color, 'corpo', flat));
    const g = b.build();
    g.deleteAttribute('skinIndex');
    g.deleteAttribute('skinWeight');
    return g;
  };
  const tinted = (g: THREE.BufferGeometry) => { g.deleteAttribute('color'); return g; };
  const M = new HeadForm('comprida');
  const chin = 1.1;
  const head = new THREE.Matrix4().compose(V(0, chin + M.h * HEAD, 0.02), new THREE.Quaternion(), V(HEAD * 1.12, HEAD, HEAD));
  const inHead = (g: THREE.BufferGeometry) => g.applyMatrix4(head);
  const eyeY = 0.028;
  const eyeX = M.rx(eyeY) * 0.42;
  return {
    torso: tinted(merge((add) => {
      const e = 2 / 2.25;
      const ring = (y: number, rx: number, rz: number) => Array.from({ length: 13 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2 - Math.PI;
        const s = Math.sin(a);
        const c = Math.cos(a);
        return V(Math.sign(s) * Math.abs(s) ** e * rx, y, Math.sign(c) * Math.abs(c) ** e * rz);
      });
      add(grid([ring(CROWD_HIP - 0.03, 0.02, 0.02), ring(CROWD_HIP - 0.03, 0.172, 0.12), ring(0.76, 0.155, 0.112), ring(0.97, 0.166, 0.112), ring(1.06, 0.12, 0.09), ring(1.13, 0.06, 0.06)]), 0xffffff, true);
      for (const s of [1, -1]) {
        add(new THREE.IcosahedronGeometry(0.058, 0).translate(s * 0.19, 1.0, 0), 0xffffff, true);
        add(segment(V(s * 0.19, 1.0, 0), V(s * 0.235, 0.6, 0.03), 0.05, 0.042, 6), 0xffffff, true);
      }
    })),
    head: tinted(merge((add) => {
      add(inHead(M.skull(16, 9)));
      add(inHead(place(new THREE.SphereGeometry(1, 8, 6), V(0, -0.02, M.z(0, -0.02)), [0, 0, 0], [0.022, 0.034, 0.03])));
      for (const s of [1, -1]) {
        add(inHead(place(new THREE.SphereGeometry(1, 7, 5), V(s * M.rx(0), 0, -0.012), [0, 0, 0], [0.018, 0.04, 0.028])));
        add(new THREE.IcosahedronGeometry(0.05, 0).translate(s * 0.238, 0.56, 0.035), 0xffffff, true);
      }
    })),
    hair: tinted(merge((add) => add(inHead(M.hair(hairline, () => 0.014, { cols: 20, n: 3 }))))),
    face: merge((add) => {
      for (const s of [1, -1]) {
        const z = M.z(eyeX, eyeY);
        add(inHead(place(new THREE.SphereGeometry(1, 10, 7), V(s * eyeX, eyeY, z - 0.008), [0, 0, 0], [EYE_R, EYE_R * 0.8, EYE_R])), 0xfbf6ea);
        add(inHead(place(new THREE.SphereGeometry(1, 7, 5), V(s * eyeX, eyeY - 0.002, z + 0.014), [0, 0, 0], [0.0125, 0.0125, 0.01])), 0x14110f);
        add(inHead(place(new THREE.BoxGeometry(0.05, 0.013, 0.014), V(s * eyeX, eyeY + 0.045, M.z(eyeX, eyeY + 0.045) + 0.003))), 0x2a1c14);
      }
      const y = -M.h * 0.55;
      add(inHead(place(new THREE.BoxGeometry(0.056, 0.007, 0.01), V(0, y, M.z(0.02, y) + 0.001))), INK);
    }),
    leg: tinted(merge((add) => {
      add(segment(V(0, 0.02, 0), V(0, 0.06 - CROWD_HIP, 0), 0.077, 0.066, 7), 0xffffff, true);
      add(place(new THREE.IcosahedronGeometry(1, 1), V(0, 0.042 - CROWD_HIP, 0.04), [0, 0, 0], [0.062, 0.042, 0.11]), 0xffffff, true);
    })),
  };
}

/** Material único do elenco (as cores vêm dos vértices). */
export const personaMaterial = new THREE.MeshStandardMaterial({ name: 'cabecudo', vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, shadowSide: THREE.BackSide });

/**
 * Fábrica das malhas para um esqueleto já remodelado, que precisa estar na pose de repouso agora (as posições dos
 * ossos são lidas aqui). Cada pessoa é gerada uma vez só, no primeiro uso.
 */
export function createWardrobe(bones: readonly THREE.Bone[]): (p: Persona) => THREE.BufferGeometry {
  const index = new Map(bones.map((o, i) => [o.name, i]));
  const at = new Map(bones.map((o) => [o.name.replace(B, ''), o.getWorldPosition(V(0, 0, 0))]));
  const rest = (name: string) => {
    const v = at.get(name);
    if (!v) throw new Error(`[cabecudo] osso ausente: ${name}`);
    return v.clone();
  };
  const cache = new Map<string, THREE.BufferGeometry>();
  return (p) => {
    let g = cache.get(p.id);
    if (g) return g;
    const b = new BodyBuilder((name) => index.get(name) ?? 0);
    buildTorso(b, p, rest);
    buildLimbs(b, p, rest);
    // O queixo encosta na gola, qualquer que seja a altura da cabeça.
    const center = V(0, rest('Neck').y + 0.035 + SHAPES[p.head].h * HEAD, rest('Head').z + 0.012);
    buildHead(b, p, new THREE.Matrix4().compose(center, new THREE.Quaternion(), V(HEAD, HEAD, HEAD)));
    g = b.build();
    g.name = `cabecudo-${p.id}`;
    cache.set(p.id, g);
    return g;
  };
}
