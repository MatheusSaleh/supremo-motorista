// Corpo "cabeçudo" dos personagens (o mesmo desenho dos vídeos do canal), gerado em código sobre o esqueleto
// Mixamo do jogo: os clips, a IK do volante e a pose do escritório continuam valendo sem mudança.
//  - remodelSkeleton(): encurta as pernas e os braços do esqueleto e acerta os clips para a nova altura do quadril;
//  - personaGeometry(): uma malha só por pessoa (cores nos vértices, pesos nos ossos), guardada em cache.
// Todos dividem o mesmo material: trocar de pessoa é trocar de geometria (CharacterAsset.dress).
import * as THREE from 'three';
import type { GlassesStyle, HatStyle, HeadShape, PatternStyle, Persona, PrintStyle } from '../data/elenco';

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
/** Cor da peça inteira, ou por ponto (estampas): nas faces retas, o ponto é o centro do triângulo. */
type Paint = THREE.ColorRepresentation | ((p: THREE.Vector3) => THREE.Color);

class BodyBuilder {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly si: number[] = [];
  private readonly sw: number[] = [];
  private readonly idx: number[] = [];

  constructor(private readonly boneIndex: (name: string) => number) {}

  /** Acrescenta uma peça já na posição de repouso do corpo. `flat`: faces retas, como madeira talhada. */
  add(geo: THREE.BufferGeometry, color: Paint, skin: Skin, flat = false): void {
    let g = geo;
    if (flat && g.index) g = g.toNonIndexed();
    if (flat || !g.attributes.normal) g.computeVertexNormals();
    const paint = typeof color === 'function' ? color : null;
    let c = paint ? new THREE.Color() : new THREE.Color(color as THREE.ColorRepresentation);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const base = this.pos.length / 3;
    const v = V(0, 0, 0);
    const center = V(0, 0, 0);
    for (let i = 0; i < p.count; i++) {
      if (paint && flat && i % 3 === 0) {
        center.set(0, 0, 0);
        for (let k = 0; k < 3; k++) center.add(v.fromBufferAttribute(p, i + k));
        c = paint(center.divideScalar(3));
      }
      v.fromBufferAttribute(p, i);
      if (paint && !flat) c = paint(v);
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
  redonda: { rx: 0.156, rz: 0.142, h: 0.156, p: [[-1, 0.4, 0.46, 0.36], [-0.84, 0.74, 0.8, 0.68], [-0.45, 0.97, 0.98, 0.95], [0, 1.03, 1.02, 1.02], [0.45, 0.96, 0.97, 1.02], [0.8, 0.72, 0.72, 0.78], [1, 0.4, 0.38, 0.4]] },
  ovo: { rx: 0.136, rz: 0.132, h: 0.184, p: [[-1, 0.34, 0.42, 0.3], [-0.85, 0.64, 0.78, 0.58], [-0.45, 0.86, 0.96, 0.86], [0, 0.98, 1, 1], [0.45, 1.05, 1.02, 1.1], [0.8, 0.88, 0.84, 0.94], [1, 0.48, 0.42, 0.46]] },
};

/** Medidas da cabeça na unidade do desenho: origem no centro, +Z = rosto. */
class HeadForm {
  readonly h: number;
  readonly rz0: number;
  private readonly s: (typeof SHAPES)[HeadShape];

  constructor(shape: HeadShape, private readonly wide = 1) {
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

  rx(y: number): number { return this.s.rx * this.wide * this.at(1, y); }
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

  /**
   * Placa colada no rosto (barba, franja), de fi = −half a +half, entre as linhas `lo` e `hi`: afina até a pele
   * em cima e dos lados. `chin` fecha a placa por baixo do queixo (use com lo = −1).
   */
  plate(half: number, lo: (fi: number) => number, hi: (fi: number) => number, gap: number, chin = false, cols = 32, n = 8): THREE.BufferGeometry {
    const fis = Array.from({ length: cols + 1 }, (_, k) => lerp(-half, half, k / cols));
    const rows: THREE.Vector3[][] = [];
    if (chin) rows.push(fis.map(() => V(0, -this.h - 0.008 - gap, 0)));
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      rows.push(fis.map((fi, k) => {
        const side = Math.sqrt(smooth(Math.min(k, cols - k) / 3));
        const thick = Math.sqrt(smooth((1 - v) / 0.3)) * (chin ? 1 : Math.sqrt(smooth(v / 0.3)));
        const low = lo(fi);
        const q = this.point(fi, lerp(low, Math.max(low, hi(fi)), v), gap * side * thick + 0.0006);
        if (chin) q.y -= gap * (1 - v) * side;
        return q;
      }));
    }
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
  const M = new HeadForm(p.head, p.headWide);
  const H = M.h;
  const bone = `${B}Head`;
  const add = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => b.add(g.applyMatrix4(toBody), color, bone);
  const skin = new THREE.Color(p.skin);
  const shade = (k: number) => skin.clone().multiplyScalar(k);
  const ball = (seg = 14) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));

  add(M.skull(), skin);

  // Orelhas (e brinco).
  for (const s of [1, -1]) {
    const x = M.rx(0) * 0.98;
    add(place(ball(12), V(s * (x + 0.006 * p.ear), 0, -0.012), [0, s * -0.45, s * -0.12], [0.017 * p.ear, 0.036 * p.ear, 0.026 * p.ear]), skin);
    add(place(ball(10), V(s * (x + 0.013 * p.ear), 0, -0.002), [0, s * -0.45, s * -0.12], [0.009 * p.ear, 0.023 * p.ear, 0.017 * p.ear]), shade(0.8));
    if (p.earring !== undefined) add(place(new THREE.TorusGeometry(0.0125, 0.0034, 6, 16), V(s * (x + 0.01 * p.ear), -0.036 * p.ear - 0.009, -0.006), [0, s * 0.5, 0]), p.earring);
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
  const eyeR = EYE_R * (p.eyeSize ?? 1);
  const eyeX = M.rx(eyeY) * 0.41 * (p.eyeGap ?? 1);
  const open = p.eyeOpen ?? 0;
  for (const s of [1, -1]) {
    const eye = new THREE.Matrix4().compose(V(s * eyeX, eyeY, M.z(eyeX, eyeY) - 0.011), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 0.12, 0)), V(1, 1, 1));
    const part = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => add(g.applyMatrix4(eye), color);
    const disc = (r: number, angle: number) => new THREE.SphereGeometry(r, 18, 5, 0, Math.PI * 2, 0, angle).rotateX(Math.PI / 2);
    part(new THREE.SphereGeometry(eyeR, 20, 14), 0xfbf6ea);
    part(disc(eyeR * 1.012, 0.5), p.iris ?? 0x5a3418);
    part(disc(eyeR * 1.03, 0.27), 0x0f0f12);
    part(place(new THREE.SphereGeometry(0.0042, 8, 6), V(0.006, 0.009, eyeR * 1.01)), 0xffffff);
    const lid = (r: number, turn: number) => new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(turn);
    const upper = -0.62 - open * (open < 0 ? 0.42 : 0.5);
    part(lid(eyeR * 1.1, upper), p.eyeShadow ?? skin);
    part(lid(eyeR * 1.09, Math.PI + 0.42 + open * 0.2), skin);
    if (p.lashes) {
      // Cílios na beira da pálpebra de cima, abrindo para fora.
      for (let i = 0; i < 5; i++) {
        const a = s * (-0.35 + i * 0.32);
        const lash = new THREE.ConeGeometry(0.0026, 0.019, 5).translate(0, 0.009, 0).rotateX(0.95).translate(0, 0, eyeR * 1.09).rotateY(a);
        part(lash.rotateX(upper + 0.04), INK);
      }
    }
  }

  // Sobrancelhas, bigode e bochechas.
  const mouthW = 0.034 * (p.mouthSize ?? 1);
  const facial = p.beardColor ?? p.hair;
  for (const s of [1, -1]) {
    const y = eyeY + 0.05 + (eyeR - EYE_R) * 0.9 + Math.max(0, open) * 0.008;
    add(place(new THREE.CapsuleGeometry(1, 2.6, 4, 8), V(s * eyeX, y, M.z(eyeX, y) + 0.004), [0, s * 0.32, Math.PI / 2 + s * (p.smile < 0 ? 0.16 : -0.06)], [0.0088 * p.brow, 0.0118, 0.009]), p.hair);
    if (p.mustache) buildMustache(M, p, s, (g) => add(g, facial));
    // Bochecha corada, colada na curva do rosto.
    const blush = p.blush ?? 1;
    if (blush > 0.05) {
      const cx = M.rx(-0.04) * 0.6;
      const r = 0.021 * (0.8 + 0.2 * blush);
      const disc = Array.from({ length: 3 }, (_, i) => Array.from({ length: 19 }, (_, k) => {
        const a = (k / 18) * Math.PI * 2;
        const x = s * cx + Math.cos(a) * r * (i / 2);
        const yy = -0.04 + Math.sin(a) * r * (i / 2);
        return V(x, yy, M.z(x, yy) + 0.0022);
      }));
      add(grid(disc.reverse()), skin.clone().lerp(new THREE.Color(0xd9402e), Math.min(0.6, 0.24 * blush)));
    }
  }

  buildMark(M, p, skin, add);
  if (p.beard) buildBeard(M, p, skin, facial, add);
  if (p.glasses) buildGlasses(M, p.glassesStyle ?? 'redondo', p.glassesColor ?? 0x22252c, eyeX, eyeY, (p.eyeSize ?? 1) * 0.037, add);

  // Boca: um traço que acompanha a curva do rosto.
  const my = -H * (p.mustache ? 0.6 : 0.52);
  const curve = (u: number, dy = 0, off = 0.001) => {
    const x = u * mouthW;
    const y = my + dy + p.smile * (u * u - 0.4) * 0.02 + u * 0.0025;
    return V(x, y, M.z(x, y) + off);
  };
  const line = (dy: number, r: number, off = 0.001, w = 1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => curve((i / 4 - 1) * w, dy * (1 - (i / 4 - 1) ** 2), off))), 16, r, 6);
  /** Boca aberta para baixo do traço, com a altura `deep` no meio. */
  const gap = (deep: number, off: number, w = 1) => grid(Array.from({ length: 5 }, (_, j) => Array.from({ length: 13 }, (_, i) => {
    const u = i / 6 - 1;
    return curve(u * w, -deep * Math.sqrt(1 - u * u) * (1 - j / 4), off);
  })));
  const mouth = p.mouth ?? 'traco';
  if (mouth === 'dentes') {
    const deep = 0.021;
    add(gap(deep, 0.0025), 0xfdfaf2);
    add(line(0, 0.003, 0.003), INK);
    add(line(-deep, 0.003, 0.003), INK);
    for (const u of [-0.45, 0, 0.45]) {
      const a = curve(u, 0, 0.0032);
      const h = deep * Math.sqrt(1 - u * u);
      add(place(new THREE.BoxGeometry(0.0014, h, 0.0012), V(a.x, a.y - h / 2, a.z)), 0xb9b2a6);
    }
  } else if (mouth === 'aberta' || mouth === 'lingua') {
    const deep = mouth === 'aberta' ? 0.034 : 0.024;
    add(gap(deep, 0.0025, 0.85), 0x3a1016);
    add(line(-deep, 0.0032, 0.003, 0.85), INK);
    add(line(0, 0.0032, 0.003, 0.85), INK);
    const c = curve(0, -deep * 0.72, 0.003);
    if (mouth === 'aberta') add(place(ball(12), V(c.x, c.y, c.z - 0.002), [0, 0, 0], [mouthW * 0.45, deep * 0.24, 0.005]), 0xd8606a);
    else add(place(ball(12), V(c.x + mouthW * 0.15, c.y - 0.012, c.z + 0.004), [-0.25, 0, 0], [mouthW * 0.42, 0.024, 0.0075]), 0xe0707a);
  } else if (mouth === 'batom') {
    const lip = p.lip ?? 0xc23a48;
    add(line(0.0045, 0.0062, 0.0005, 0.92), lip);
    add(line(-0.006, 0.0078, 0.0005, 0.86), lip);
    add(line(-0.0005, 0.0024, 0.0065, 0.95), INK);
  } else {
    add(line(0, 0.0034), INK);
  }
}

type AddHead = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation) => void;

/** Meio bigode (lado s). */
function buildMustache(M: HeadForm, p: Persona, s: number, add: (g: THREE.BufferGeometry) => void): void {
  const at = (x: number, y: number, off: number) => V(s * x, y, M.z(x, y) + off);
  const hair = (points: THREE.Vector3[], r: number) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, r, 7));
  switch (p.mustacheStyle ?? 'grosso') {
    case 'fino':
      hair([at(0.004, -0.057, 0.003), at(0.02, -0.06, 0.003), at(0.036, -0.068, 0.002)], 0.0042);
      break;
    case 'guidao':
      add(place(new THREE.CapsuleGeometry(1, 2, 4, 8), at(0.021, -0.055, 0.007), [0, s * 0.3, Math.PI / 2 - s * 0.2], [0.0105, 0.012, 0.01]));
      hair([at(0.034, -0.06, 0.008), at(0.05, -0.063, 0.009), at(0.063, -0.052, 0.01), at(0.064, -0.036, 0.011), at(0.054, -0.031, 0.012)], 0.0052);
      break;
    case 'morsa':
      for (let i = 0; i < 4; i++) add(place(new THREE.SphereGeometry(1, 10, 8), at(0.009 + i * 0.0135, -0.06 - i * i * 0.0022, 0.007), [0, 0, s * (0.15 + i * 0.12)], [0.0125, 0.024 - i * 0.002, 0.012]));
      break;
    default:
      add(place(new THREE.CapsuleGeometry(1, 2.2, 4, 8), at(0.024, -0.054, 0.007), [0, s * 0.3, Math.PI / 2 - s * 0.28], [0.0115, 0.0125, 0.011]));
  }
}

function buildBeard(M: HeadForm, p: Persona, skin: THREE.Color, color: number, add: AddHead): void {
  const H = M.h;
  // Borda de cima: por baixo da boca na frente e subindo até a costeleta.
  const jaw = (top: number) => (fi: number) => {
    const a = Math.abs(fi);
    return a < 0.32 ? -0.72 : lerp(-0.72, top, smooth((a - 0.32) / 0.75));
  };
  const chin = (r: readonly [number, number, number], y: number, z: number) => add(place(new THREE.SphereGeometry(1, 14, 10), V(0, y, z), [0, 0, 0], r), color);
  switch (p.beard) {
    case 'rala':
      add(M.plate(1.7, () => -0.98, jaw(-0.02), 0.0016, true), skin.clone().lerp(new THREE.Color(color), 0.36));
      break;
    case 'barbicha':
      chin([0.017, 0.026, 0.016], -H * 0.98, M.front(-H * 0.9) * 0.95);
      break;
    case 'cavanhaque':
      add(M.plate(0.55, () => -1, () => -0.72, 0.014, true, 16), color);
      chin([0.034, 0.03, 0.026], -H * 1.02, M.front(-H * 0.95) * 0.75);
      break;
    case 'cheia':
      add(M.plate(1.75, () => -1, jaw(0.0), 0.017, true), color);
      chin([M.rx(-H * 0.8) * 0.72, 0.034, 0.055], -H * 1.02, M.front(-H * 0.9) * 0.42);
      break;
    case 'longa':
      add(M.plate(1.75, () => -1, jaw(0.0), 0.02, true), color);
      for (const [r, y, z] of [[0.62, 1.05, 0.55], [0.5, 1.28, 0.66], [0.34, 1.5, 0.74], [0.18, 1.68, 0.78]]) chin([M.rx(-H * 0.8) * r, 0.034, 0.05 * r + 0.02], -H * y, M.front(-H * 0.9) * z);
      break;
  }
}

function buildMark(M: HeadForm, p: Persona, skin: THREE.Color, add: AddHead): void {
  const dot = (x: number, y: number, r: number, color: THREE.ColorRepresentation) => add(place(new THREE.SphereGeometry(1, 7, 5), V(x, y, M.z(x, y) + 0.0012), [0, 0, 0], [r, r, 0.0022]), color);
  switch (p.mark) {
    case 'sardas': {
      const c = skin.clone().lerp(new THREE.Color(0x7a3a1a), 0.42);
      for (const s of [1, -1]) for (const [x, y] of [[0.03, -0.022], [0.043, -0.03], [0.056, -0.022], [0.037, -0.04], [0.052, -0.042], [0.067, -0.034]]) dot(s * x, y, 0.0031, c);
      for (const [x, y] of [[-0.018, -0.018], [0.02, -0.014]]) dot(x, y, 0.0028, c);
      break;
    }
    case 'pinta':
      dot(M.rx(-0.05) * 0.42, -0.056, 0.0052, 0x2a1712);
      break;
    case 'cicatriz': {
      const c = skin.clone().lerp(new THREE.Color(0xf3b7a8), 0.55);
      const x = -M.rx(-0.03) * 0.56;
      const on = (dx: number, y: number) => V(x + dx, y, M.z(x + dx, y) + 0.0016);
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([on(0.012, -0.008), on(0.002, -0.03), on(-0.006, -0.058)]), 10, 0.0026, 5), c);
      for (const [dx, y] of [[0.007, -0.02], [0.001, -0.034], [-0.004, -0.048]]) add(new THREE.TubeGeometry(new THREE.LineCurve3(on(dx - 0.009, y + 0.002), on(dx + 0.009, y - 0.002)), 2, 0.0019, 5), c);
      break;
    }
    case 'curativo': {
      const x = M.rx(-0.04) * 0.6;
      const turn = Math.atan2(M.z(x - 0.01, -0.035) - M.z(x + 0.01, -0.035), 0.02);
      const at = V(x, -0.036, M.z(x, -0.036) + 0.002);
      add(place(new THREE.CapsuleGeometry(1, 2.4, 4, 10), at, [0, turn, 1.2], [0.0095, 0.0115, 0.003]), 0xe9c39a);
      add(place(new THREE.BoxGeometry(0.015, 0.014, 0.0072), at, [0, turn, 1.2 - Math.PI / 2]), 0xf6e2c6);
      break;
    }
  }
}

function buildGlasses(M: HeadForm, style: GlassesStyle, frame: number, eyeX: number, eyeY: number, r: number, add: AddHead): void {
  const z = M.z(eyeX, eyeY) + 0.017 + (r - 0.037) * 0.6;
  const wide = r * 2 > eyeX * 2 - 0.004 ? (eyeX * 2 - 0.004) / (r * 2) : 1; // olhos juntos: a lente estreita
  const dark = style === 'escuro' || style === 'aviador';
  const square = style === 'quadrado' || style === 'escuro';
  for (const s of style === 'monoculo' ? [1] : [1, -1]) {
    const turn: readonly [number, number, number] = [0, s * 0.16, 0];
    const at = V(s * eyeX, eyeY - (style === 'aviador' ? 0.004 : 0), z);
    // Quadrado: o mesmo aro com quatro lados.
    const ring = square ? new THREE.TorusGeometry(r * 1.32, 0.0062, 4, 4).rotateZ(Math.PI / 4) : new THREE.TorusGeometry(r, 0.0048, 6, 22);
    const sx = wide * (style === 'aviador' ? 1.06 : 1);
    const sy = square ? 0.86 : style === 'gatinho' ? 0.86 : 1;
    add(place(ring, at, turn, [sx, sy, 1]), frame);
    if (dark) {
      const lens = square ? new THREE.CylinderGeometry(r * 1.32, r * 1.32, 0.004, 4).rotateX(Math.PI / 2).rotateZ(0) : new THREE.CylinderGeometry(r, r, 0.004, 22).rotateX(Math.PI / 2);
      if (square) lens.rotateZ(Math.PI / 4);
      add(place(lens, at, turn, [sx, sy, 1]), style === 'aviador' ? 0x3a4a3c : 0x14161b);
    }
    if (style === 'gatinho') add(place(new THREE.ConeGeometry(0.0095, 0.03, 6), V(s * (eyeX + r * 0.92 * wide), eyeY + r * 0.74, z - 0.004), [0, 0, -s * 0.85], [1, 1, 0.6]), frame);
    if (style === 'monoculo') {
      const side = at.x + r;
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(side, eyeY - 0.01, z), V(side + 0.012, eyeY - 0.07, z - 0.004), V(side - 0.004, -M.h * 0.95, z - 0.02)]), 14, 0.0022, 5), frame);
      return;
    }
    add(place(new THREE.BoxGeometry(0.005, 0.006, 0.1), V(s * (M.rx(eyeY) + 0.002), eyeY + 0.004, M.front(eyeY) * 0.45)), frame);
  }
  add(place(new THREE.BoxGeometry(Math.max(0.006, eyeX * 2 - r * 2 * wide + 0.006), 0.0055, 0.006), V(0, eyeY + 0.006, Math.max(M.z(0, eyeY) + 0.006, z))), frame);
}

/** Chapéus que cobrem o alto da cabeça: o cabelo de cima fica achatado por baixo deles. */
const COVERS: ReadonlySet<HatStyle> = new Set(['bone', 'quepe', 'cartola', 'panama', 'cangaceiro', 'gorro', 'obra']);

function buildHair(M: HeadForm, p: Persona, add: AddHead): void {
  const H = M.h;
  const covered = p.hat !== undefined && COVERS.has(p.hat);
  const blob = (x: number, y: number, z: number, r: readonly [number, number, number], rot: readonly [number, number, number] = [0, 0, 0], seg = 14) =>
    add(place(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.72)), V(x, y, z), rot, r), p.hair);
  const cap = (extra: number, base = 0.012) => add(M.hair(hairline, (_, u) => base + (covered ? 0 : extra) * clamp(u, 0, 1) ** 2), p.hair);
  /** Cabelo solto atrás: mechas em volta da nuca, de `from` rad até as costas, com a altura `down` abaixo do queixo. */
  const drape = (down: number, from: number, r: number) => {
    const n = 13;
    for (let i = 0; i < n; i++) {
      const fi = lerp(from, Math.PI * 2 - from, i / (n - 1));
      const wrap = fi > Math.PI ? fi - Math.PI * 2 : fi;
      const top = M.point(wrap, 0.35, 0.004);
      const low = M.point(wrap, -0.35, 0.01);
      const end = V(low.x * 0.95, -H * down + 0.018 * Math.cos(i * 2.1), low.z * 0.92 - 0.008);
      const path = new THREE.CatmullRomCurve3([top, low, end]);
      // Mecha lisa: um tubo só, arredondado nas duas pontas.
      add(new THREE.TubeGeometry(path, 10, r, 8, false), p.hair);
      blob(top.x, top.y, top.z, [r, r, r], [0, 0, 0], 8);
      blob(end.x, end.y, end.z, [r, r * 1.5, r], [0, 0, 0], 8);
    }
  };
  buildHat(M, p, add);
  switch (p.hairStyle) {
    case 'careca':
      break;
    case 'curto':
      cap(0.014);
      break;
    case 'topete':
      cap(0.014);
      if (!covered) for (let i = 0; i < 5; i++) blob(-0.05 + i * 0.026, H * (0.92 + 0.05 * i), M.front(H * 0.7) * 0.78 - i * 0.004, [0.03, 0.05 + 0.006 * i, 0.036], [0.3, 0, -0.5 - 0.1 * i]);
      break;
    case 'lateral': // careca em cima, tufos dos lados
      add(M.hair((fi) => Math.min(0.3, hairline(fi)), (fi, u) => 0.026 * (1 + 0.2 * Math.sin(fi * 9 + u * 7)), { to: 0.5, close: false, arc: Math.PI * 0.62 }), p.hair);
      break;
    case 'capacete':
      add(M.hair((fi) => {
        const a = Math.abs(fi) / Math.PI;
        return a < 0.26 ? 0.42 : lerp(0.42, -0.78, smooth((a - 0.26) / 0.05));
      }, (_, u) => (0.029 + 0.02 * clamp(1 - Math.abs(u), 0, 1) + 0.012 * clamp(u, 0, 1)) * (covered && u > 0.3 ? 0.5 : 1)), p.hair);
      break;
    case 'coque':
      cap(0);
      if (covered) blob(0, H * 0.05, -M.back(0) - 0.03, [0.05, 0.046, 0.044]);
      else blob(0, H + 0.03, -0.03, [0.058, 0.05, 0.055]);
      break;
    case 'rabo':
      cap(0.01);
      {
        // Fio do rabo: [altura, profundidade, grossura], preenchido por gomos que se encaixam.
        const path = new THREE.CatmullRomCurve3([[0.98, -0.5, 0.034], [1.02, -0.85, 0.042], [0.72, -1.2, 0.044], [0.25, -1.38, 0.042], [-0.25, -1.36, 0.036], [-0.65, -1.26, 0.022]].map((q) => V(...(q as [number, number, number]))));
        for (let i = covered ? 6 : 0; i <= 12; i++) {
          const { x: y, y: z, z: r } = path.getPoint(i / 12);
          blob(0.045 + 0.035 * (1 - y), y * H, z * M.rz0, [r, r * 1.2, r], [0.2, 0, 0]);
        }
      }
      if (!covered) add(place(new THREE.TorusGeometry(0.022, 0.008, 6, 14), V(0.045, 0.98 * H, -M.rz0 * 0.42), [0.9, 0, 0]), 0x8c2f39);
      break;
    case 'franja':
      cap(0.018, 0.016);
      add(M.plate(0.95, (fi) => 0.36 + 0.03 * Math.sin(fi * 11), () => 0.78, 0.02), p.hair);
      break;
    case 'black':
      add(M.hair((fi) => Math.min(0.5, hairline(fi) + 0.02), (fi, u) => {
        const puff = 0.056 + 0.03 * clamp(u, 0, 1) + 0.004 * Math.sin(fi * 13) * Math.cos(u * 17);
        return !covered || u > 0.3 ? 0.014 : puff * (0.45 + 0.55 * smooth((u + 0.45) / 0.35));
      }, { n: 18 }), p.hair);
      // A copa redonda; abaixo da testa, a frente dela recua para dentro da cabeça e deixa o rosto livre.
      if (!covered) {
        const afro = afroBall(M);
        const ball = new THREE.SphereGeometry(1, 32, 22).scale(...afro.r).translate(0, afro.y, -0.012);
        const at = ball.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < at.count; i++) {
          const [x, y] = [at.getX(i), at.getY(i)];
          const z = at.getZ(i) * (at.getZ(i) > 0 ? 0.86 : 1);
          const bump = 1 + 0.018 * Math.sin(x * 70) * Math.cos(y * 60 + z * 65);
          const back = 1 - smooth((y - H * 0.42) / (H * 0.12));
          at.setXYZ(i, x * bump, y, z > 0.03 ? lerp(z * bump, 0.03, back) : z * bump);
        }
        ball.computeVertexNormals();
        add(ball, p.hair);
      }
      break;
    case 'cacheado':
      cap(0.01, 0.014);
      for (let ring = 0; ring < 6; ring++) {
        const u = 0.98 - ring * 0.23;
        if (covered && u > 0.3) continue;
        const n = [5, 11, 14, 14, 11, 9][ring];
        for (let i = 0; i < n; i++) {
          const fi = ((i + (ring % 2) * 0.5) / n) * Math.PI * 2 - Math.PI;
          if (u < hairline(fi) + 0.02) continue;
          const q = M.point(fi, u, 0.018);
          const r = 0.029 + 0.005 * Math.sin(i * 5 + ring * 3);
          blob(q.x, q.y + (ring === 0 ? 0.012 : 0), q.z, [r, r, r], [0, 0, 0], 8);
        }
      }
      break;
    case 'moicano': {
      // Lados raspados e a crista de trás para a frente.
      const shaved = new THREE.Color(p.skin).lerp(new THREE.Color(p.hair), 0.45);
      add(M.hair(hairline, () => 0.003), shaved);
      const path = new THREE.CatmullRomCurve3([M.point(0, 0.62), V(0, H + 0.004, M.front(H) * 0.6), V(0, H + 0.012, -0.03), M.point(Math.PI, 0.7), M.point(Math.PI, 0.1)]);
      for (let i = covered ? 8 : 0; i <= 11; i++) {
        const q = path.getPoint(i / 11);
        const out = q.clone().setX(0).normalize();
        const tall = 0.062 * (1 - 0.45 * Math.abs(i / 11 - 0.38) * 1.6);
        q.addScaledVector(out, tall * 0.55);
        blob(0, q.y, q.z, [0.016, tall, 0.026], [Math.atan2(out.z, out.y), 0, 0], 10);
      }
      break;
    }
    case 'longo':
      cap(0.016, 0.016);
      drape(1.75, 1.75, 0.034);
      break;
    case 'mullet':
      cap(0.016, 0.013);
      drape(1.3, 2.15, 0.031);
      break;
    case 'trancas':
      cap(0.008, 0.013);
      for (const s of [1, -1]) {
        const x = M.rx(-0.02) + 0.014;
        const path = new THREE.CatmullRomCurve3([V(s * (x - 0.012), -0.015, -0.045), V(s * (x + 0.006), -H * 0.6, -0.02), V(s * x, -H * 1.15, 0.035), V(s * (x - 0.012), -H * 1.7, 0.07)]);
        for (let i = 0; i <= 9; i++) {
          const q = path.getPoint(i / 9);
          blob(q.x, q.y, q.z, [0.021 - i * 0.0007, 0.02, 0.021 - i * 0.0007], [0, 0, (i % 2 ? 1 : -1) * 0.5], 9);
        }
        const end = path.getPoint(1);
        add(place(new THREE.TorusGeometry(0.0125, 0.0058, 6, 12), V(end.x, end.y - 0.014, end.z), [Math.PI / 2, 0, 0]), 0xd8442e);
        blob(end.x, end.y - 0.036, end.z + 0.002, [0.014, 0.022, 0.014], [0, 0, 0], 9);
      }
      break;
    case 'chiquinhas':
      cap(0.006, 0.013);
      for (const s of [1, -1]) {
        const y = covered ? -H * 0.15 : H * 0.62;
        const x = M.rx(y);
        add(place(new THREE.TorusGeometry(0.02, 0.0085, 6, 14), V(s * (x + 0.012), y, -0.02), [0, Math.PI / 2, 0]), 0xd8442e);
        blob(s * (x + 0.052), y + 0.012, -0.022, [0.046, 0.05, 0.047]);
        blob(s * (x + 0.07), y - 0.03, -0.022, [0.036, 0.042, 0.038]);
      }
      break;
  }
}

/** Copa do black power: altura do centro e raios. */
const afroBall = (M: HeadForm) => ({ y: M.h * 0.3, r: [M.rx(M.h * 0.3) + 0.085, M.h * 0.7 + 0.1, M.back(M.h * 0.4) + 0.075] as const });

function buildHat(M: HeadForm, p: Persona, add: AddHead): void {
  if (!p.hat) return;
  const H = M.h;
  // Coroa, chapéu de festa, fone e laço não escondem o cabelo: sobem (e alargam) para ficar por cima dele.
  const big = p.hairStyle === 'black';
  const lift = big ? afroBall(M).y + afroBall(M).r[1] - H - 0.012 : p.hairStyle === 'cacheado' ? 0.026 : 0;
  const color = new THREE.Color(p.hatColor ?? 0x24262b);
  const dark = color.clone().multiplyScalar(0.62);
  const GOLD = 0xe0b23a;
  /** Casca que acompanha a cabeça, da altura `u` para cima. */
  const dome = (u: number, gap: number, tall = 0, tone: THREE.ColorRepresentation = color) => add(M.hair(() => u, (_, v) => gap + tall * clamp((v - u) / (1 - u), 0, 1) ** 2, { n: 8 }), tone);
  /** Peças redondas (abas, copas) no contorno da cabeça na altura y; `grow` afasta do contorno. */
  const round = (g: THREE.BufferGeometry, y: number, grow: number, tone: THREE.ColorRepresentation, tilt = 0) => {
    const f = (M.front(y) + M.back(y)) / 2;
    add(place(g, V(0, y, (M.front(y) - M.back(y)) / 2), [tilt, 0, 0], [M.rx(y) + grow, 1, f + grow]), tone);
  };
  const cylinder = (top: number, bottom: number, h: number) => new THREE.CylinderGeometry(top, bottom, h, 32).translate(0, h / 2, 0);
  const visor = (y: number, long: number, tone: THREE.ColorRepresentation) =>
    add(place(new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -Math.PI / 2, Math.PI), V(0, y, M.front(y) * 0.72), [0.16, 0, 0], [M.rx(y) * 0.92, 0.0075, M.front(y) * 0.28 + long]), tone);
  switch (p.hat) {
    case 'bone':
      dome(0.42, 0.026, 0.012);
      visor(H * 0.47, 0.1, dark);
      add(place(new THREE.SphereGeometry(0.009, 8, 6), V(0, H + 0.056, 0)), dark);
      break;
    case 'quepe': {
      const y = H * 0.48;
      round(cylinder(1.06, 1, 0.045), y, 0.024, dark);
      round(cylinder(1.3, 1.06, 0.034), y + 0.045, 0.024, color, -0.05);
      round(new THREE.SphereGeometry(1.3, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.028, 1), y + 0.079, 0.024, color, -0.05);
      visor(y + 0.004, 0.062, 0x14161b);
      add(place(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 8), V(0, y + 0.034, M.front(y) + 0.036), [Math.PI / 2 - 0.1, 0, 0]), GOLD);
      break;
    }
    case 'cartola': {
      const y = H * 0.56;
      round(cylinder(1.5, 1.5, 0.008), y, 0.026, color);
      round(cylinder(1.08, 0.98, 0.21), y, 0.024, color);
      round(cylinder(1.02, 1.01, 0.036), y + 0.008, 0.028, 0x8e2424);
      break;
    }
    case 'panama': {
      const y = H * 0.54;
      round(cylinder(1.52, 1.6, 0.009), y, 0.026, color, 0.03);
      round(cylinder(0.82, 1, 0.105), y, 0.026, color);
      round(new THREE.SphereGeometry(0.82, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.02, 1), y + 0.105, 0.026, color);
      round(cylinder(0.97, 1.01, 0.028), y + 0.008, 0.029, 0x24262b);
      break;
    }
    case 'cangaceiro': {
      dome(0.42, 0.028, 0.01);
      // Aba virada em meia-lua, na frente e atrás, com as estrelas.
      const w = M.rx(H * 0.5) + 0.075;
      const shape = new THREE.Shape();
      shape.moveTo(-w, 0.02);
      shape.quadraticCurveTo(-w * 0.72, 0.15, 0, 0.158);
      shape.quadraticCurveTo(w * 0.72, 0.15, w, 0.02);
      shape.quadraticCurveTo(0, -0.05, -w, 0.02);
      for (const s of [1, -1]) {
        const z = s > 0 ? M.front(H * 0.5) + 0.03 : -M.back(H * 0.5) - 0.036;
        add(place(new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false, curveSegments: 14 }), V(0, H * 0.46, z), [s * -0.1, 0, 0]), s > 0 ? color : dark);
        if (s < 0) continue;
        for (const [x, y] of [[0, 0.085], [-w * 0.48, 0.066], [w * 0.48, 0.066]]) add(place(new THREE.ExtrudeGeometry(printShape('estrela', 0.021), { depth: 0.005, bevelEnabled: false }), V(x, H * 0.46 + y, z + 0.01 - y * 0.1), [-0.1, 0, 0]), GOLD);
      }
      break;
    }
    case 'gorro':
      dome(0.4, 0.03, 0.03);
      round(new THREE.TorusGeometry(1, 0.14, 8, 32).rotateX(Math.PI / 2).scale(1, 0.17, 1), H * 0.42, 0.024, dark);
      add(place(new THREE.IcosahedronGeometry(0.036, 1), V(0, H + 0.098, -0.004)), 0xf1efe8);
      break;
    case 'obra':
      dome(0.42, 0.032, 0.014);
      round(cylinder(1.14, 1.2, 0.009), H * 0.42, 0.03, color);
      visor(H * 0.44, 0.045, color);
      for (const x of [-0.032, 0, 0.032]) add(place(new THREE.TorusGeometry(1, 0.05, 6, 24, Math.PI).rotateY(Math.PI / 2), V(x, H * 0.5, -0.004), [0, 0, 0], [0.13, H * 0.5 + 0.055 - Math.abs(x) * 0.2, M.rz0 + 0.02]), dark);
      break;
    case 'coroa': {
      const y = big ? H + lift - 0.022 : H * 0.74 + lift;
      const grow = lift && !big ? 0.02 : 0;
      round(new THREE.CylinderGeometry(1.06, 1, 0.04, 32, 1, true).translate(0, 0.02, 0), y, 0.026 + grow, GOLD);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const x = Math.sin(a) * (M.rx(y) + 0.03 + grow);
        const z = Math.cos(a) * ((M.front(y) + M.back(y)) / 2 + 0.03 + grow) + (M.front(y) - M.back(y)) / 2;
        add(place(new THREE.ConeGeometry(0.024, 0.055, 4), V(x, y + 0.064, z), [0, a, 0], [1, 1, 0.35]), GOLD);
        add(place(new THREE.SphereGeometry(0.0095, 8, 6), V(x, y + 0.02, z)), i % 2 ? 0xf1efe8 : color);
      }
      break;
    }
    case 'festa':
      add(place(new THREE.ConeGeometry(0.078, 0.2, 24), V(0.03, H + lift + 0.098, 0), [0, 0, -0.16]), color);
      add(place(new THREE.TorusGeometry(0.062, 0.0065, 6, 24).rotateX(Math.PI / 2), V(0.021, H + lift + 0.05, 0), [0, 0, -0.16]), 0xf2c23a);
      add(place(new THREE.TorusGeometry(0.036, 0.0065, 6, 24).rotateX(Math.PI / 2), V(0.032, H + lift + 0.112, 0), [0, 0, -0.16]), 0xf1efe8);
      add(place(new THREE.IcosahedronGeometry(0.026, 1), V(0.047, H + lift + 0.2, 0)), 0xf2c23a);
      break;
    case 'fone':
      add(place(new THREE.TorusGeometry(1, 0.07, 8, 30, Math.PI), V(0, 0, -0.012), [0, 0, 0], [M.rx(0) + 0.03 + (big ? 0.05 : lift), H + lift + 0.034, 0.17]), dark);
      for (const s of [1, -1]) {
        add(place(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 20), V(s * (M.rx(0) + 0.028 + (big ? 0.045 : lift)), 0, -0.01), [0, 0, Math.PI / 2]), color);
        add(place(new THREE.TorusGeometry(0.036, 0.012, 8, 20), V(s * (M.rx(0) + 0.014 + (big ? 0.045 : lift)), 0, -0.01), [0, Math.PI / 2, 0]), 0x22252c);
      }
      break;
    case 'laco':
      for (const s of [1, -1]) add(place(new THREE.ConeGeometry(0.042, 0.075, 12), V(0.055 + s * 0.04, H + lift + 0.012 - s * 0.012, M.front(H * 0.8) * 0.55), [0, 0, s * Math.PI / 2 - 0.3], [1, 1, 0.5]), color);
      add(place(new THREE.SphereGeometry(0.019, 10, 8), V(0.055, H + lift + 0.012, M.front(H * 0.8) * 0.55 + 0.006)), dark);
      break;
  }
}

/** Desenhos da estampa (e das estrelas do chapéu), centrados na origem. */
function printShape(kind: PrintStyle, r: number): THREE.Shape {
  const s = new THREE.Shape();
  switch (kind) {
    case 'estrela':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const k = i % 2 ? r * 0.44 : r;
        if (i) s.lineTo(Math.sin(a) * k, Math.cos(a) * k);
        else s.moveTo(0, r);
      }
      break;
    case 'coracao':
      s.moveTo(0, -r);
      s.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.95, r * 1.15, 0, r * 0.42);
      s.bezierCurveTo(r * 0.95, r * 1.15, r * 1.5, -r * 0.1, 0, -r);
      break;
    case 'raio':
      for (const [i, [x, y]] of [[0.25, 1.1], [-0.6, -0.12], [-0.08, -0.12], [-0.3, -1.1], [0.62, 0.2], [0.08, 0.2]].entries()) i ? s.lineTo(x * r, y * r) : s.moveTo(x * r, y * r);
      break;
    case 'bola':
      s.absarc(0, 0, r * 0.9, 0, Math.PI * 2, false);
      break;
    case 'losango':
      for (const [i, [x, y]] of [[0, 1], [-1.25, 0], [0, -1], [1.25, 0]].entries()) i ? s.lineTo(x * r, y * r) : s.moveTo(x * r, y * r);
      break;
  }
  return s;
}

// ---------------------------------------------------------------- corpo

/** Tronco: [altura 0 (barra do paletó) … 1 (gola), meia-largura, meia-profundidade], em metros. */
const TORSO: readonly (readonly [number, number, number])[] = [
  [0, 0.178, 0.126], [0.05, 0.176, 0.126], [0.3, 0.158, 0.114], [0.55, 0.164, 0.118], [0.8, 0.17, 0.116], [0.91, 0.146, 0.1], [0.97, 0.098, 0.082], [1, 0.07, 0.07],
];

const SHIRT = 0xf1efe8;

/** Cor da peça de cima no ponto (coluna 0–27 em volta do corpo, linha de baixo para cima). */
function patternAt(kind: PatternStyle, col: number, row: number): boolean {
  if (kind === 'listras') return ((col + 1) >> 1) % 2 === 0;
  if (kind === 'faixas') return (row >> 1) % 2 === 0;
  if (kind === 'xadrez') return (((col + 1) >> 1) + (row >> 1)) % 2 === 0;
  return col >= 14; // metade
}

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
  const top = p.top ?? 'terno';
  const accent = new THREE.Color(p.accent ?? SHIRT);
  // Macacão: o tronco é a camiseta de baixo (segunda cor) e o peitilho sai da calça.
  const suit = new THREE.Color(top === 'macacao' ? accent : p.suit);
  const second = top === 'macacao' ? new THREE.Color(p.suit) : accent;
  const { pattern } = p;
  b.add(grid(rows), !pattern ? suit : (q) => {
    const v = clamp((q.y - y0) / (y1 - y0), 0, 1);
    const { rx, rz, dz } = size(v);
    const unwrap = (x: number) => Math.sign(x) * Math.abs(x) ** (1 / e);
    const angle = Math.atan2(unwrap(q.x / rx), unwrap((q.z - zc - dz) / rz));
    return patternAt(pattern, clamp(Math.floor((angle / Math.PI + 1) * 14), 0, 27), Math.floor(((v - 0.05) / 0.92) * 14)) ? second : suit;
  }, skin, true);

  // Peças na frente do corpo acompanham a curva do peito.
  const surface = (x: number, y: number): number => {
    const { rx, rz, dz } = size(clamp((y - y0) / (y1 - y0), 0, 1));
    return zc + dz + rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.25)), 1 / 2.25);
  };
  const back = (x: number, y: number): number => {
    const { rx, rz, dz } = size(clamp((y - y0) / (y1 - y0), 0, 1));
    return zc + dz - rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / rx, 2.25)), 1 / 2.25);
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
  /** Cordão ou alça sobre o corpo: pontos [x, altura], na frente ou nas costas. */
  const cord = (points: readonly (readonly [number, number])[], r: number, color: THREE.ColorRepresentation, off = 0.008, behind = false) => {
    const flat = new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0))).getPoints(14);
    const path = new THREE.CatmullRomCurve3(flat.map((q) => V(q.x, q.y, behind ? back(q.x, q.y) - off : surface(q.x, q.y) + off)));
    b.add(new THREE.TubeGeometry(path, 26, r, 6), color, skin);
  };
  const button = (x: number, y: number, r: number, color: THREE.ColorRepresentation, off = 0.009) =>
    b.add(place(new THREE.SphereGeometry(1, 10, 6), V(x, y, surface(x, y) + off), [0, 0, 0], [r, r, r * 0.5]), color, skin);
  const topY = lerp(y0, y1, 0.93);
  const len = (y1 - y0) * 0.42;
  const at = (v: number) => lerp(y0, y1, v);
  const lighter = suit.clone().lerp(new THREE.Color(0xffffff), 0.13);
  const darker = suit.clone().multiplyScalar(0.72);
  const flesh = new THREE.Color(p.skin).multiplyScalar(0.96);
  /** Gola redonda em volta do pescoço. */
  const collar = (v: number, r: number, color: THREE.ColorRepresentation) => {
    const { rx, rz, dz } = size(v);
    b.add(place(new THREE.TorusGeometry(1, r, 7, 28).rotateX(Math.PI / 2), V(0, at(v), zc + dz), [0.12, 0, 0], [rx, 1, rz]), color, skin);
  };
  let tieTop = false;
  switch (top) {
    case 'terno':
    case 'colete':
      patch([[topY - len * 1.1, 0.001], [topY - len * 0.32, 0.057], [topY, 0.066]], 0.006, lighter);
      patch([[topY - len * 0.95, 0.001], [topY, 0.05]], 0.0105, p.accent ?? SHIRT);
      if (top === 'colete') for (const v of [0.12, 0.24, 0.36]) button(0, at(v), 0.0075, darker, 0.004);
      tieTop = true;
      break;
    case 'camisa':
      patch([[at(0.02), 0.011], [topY, 0.011]], 0.0045, lighter);
      patch([[topY - len * 0.24, 0.001], [topY + 0.008, 0.042]], 0.0075, flesh);
      for (const s of [1, -1]) cord([[s * 0.006, topY - len * 0.32], [s * 0.034, topY - len * 0.13], [s * 0.052, topY + 0.004]], 0.0095, p.accent ?? lighter, 0.0095);
      for (const v of [0.12, 0.27, 0.42, 0.57]) button(0, at(v), 0.0065, p.accent ?? SHIRT, 0.007);
      tieTop = true;
      break;
    case 'jaqueta':
      patch([[topY - len * 0.72, 0.001], [topY, 0.054]], 0.0065, p.accent ?? SHIRT);
      cord([[0, at(0.03)], [0, at(0.3)], [0, topY - len * 0.72]], 0.0045, 0xb9bdc4, 0.004);
      for (const s of [1, -1]) {
        cord([[s * 0.004, topY - len * 0.74], [s * 0.036, topY - len * 0.32], [s * 0.056, topY + 0.006]], 0.0125, darker, 0.0075);
        cord([[s * 0.075, at(0.16)], [s * 0.105, at(0.29)]], 0.0042, darker, 0.003);
      }
      collar(0.94, 0.017, darker);
      collar(0.035, 0.016, darker);
      tieTop = true;
      break;
    case 'moletom': {
      collar(0.93, 0.024, darker);
      // Capuz caído nas costas, bolso canguru e cordões.
      b.add(place(new THREE.SphereGeometry(1, 16, 10), V(0, at(0.88), back(0, at(0.84)) - 0.012), [0.35, 0, 0], [0.105, 0.075, 0.046]), darker, skin);
      patch([[at(0.1), 0.098], [at(0.2), 0.094], [at(0.32), 0.058]], 0.008, darker);
      for (const s of [1, -1]) {
        cord([[s * 0.026, at(0.9)], [s * 0.03, at(0.78)], [s * 0.027, at(0.67)]], 0.0038, p.accent ?? SHIRT, 0.009);
        button(s * 0.027, at(0.66), 0.0062, p.accent ?? SHIRT);
      }
      break;
    }
    case 'futebol':
      collar(0.935, 0.013, second);
      patch([[topY - len * 0.2, 0.001], [topY + 0.012, 0.034]], 0.007, flesh);
      break;
    case 'camiseta':
      collar(0.935, 0.0115, darker);
      break;
    case 'macacao': {
      const bib = new THREE.Color(p.suit);
      const seam = bib.clone().multiplyScalar(0.72);
      collar(0.935, 0.0115, darker);
      b.add(grid([ring(0, 0.012), ring(0.05, 0.012), ring(0.18, 0.011), ring(0.3, 0.01), ring(0.31, 0.001)]), bib, skin, true);
      patch([[at(0.26), 0.12], [at(0.4), 0.098], [at(0.7), 0.084]], 0.011, bib);
      patch([[at(0.44), 0.04], [at(0.6), 0.044]], 0.0145, seam);
      for (const s of [1, -1]) {
        cord([[s * 0.07, at(0.68)], [s * 0.084, at(0.82)], [s * 0.088, at(0.92)]], 0.0125, bib, 0.007);
        cord([[s * 0.088, at(0.92)], [s * 0.07, at(0.7)], [s * 0.04, at(0.3)]], 0.0125, bib, 0.007, true);
        button(s * 0.071, at(0.675), 0.0105, 0xe0b23a, 0.02);
      }
      break;
    }
    case 'toga':
      // Peitilho pregueado e a faixa da cintura; a saia comprida sai em buildSkirt.
      patch([[topY - len * 0.62, 0.03], [topY - len * 0.3, 0.036], [topY, 0.03]], 0.0085, p.accent ?? SHIRT);
      for (const x of [-0.014, 0.004, 0.02]) cord([[x, topY - len * 0.58], [x * 0.9, topY - len * 0.08]], 0.0024, 0xcfcabf, 0.0095);
      for (const s of [1, -1]) cord([[s * 0.045, at(0.06)], [s * 0.052, at(0.5)], [s * 0.056, topY]], 0.0075, darker, 0.003);
      collar(0.94, 0.0145, darker);
      tieTop = true;
      break;
  }

  if (p.print && (top === 'camiseta' || top === 'futebol' || top === 'moletom')) {
    // Anéis do centro até o contorno, cada ponto encostado no peito (os desenhos são todos "vistos" do centro).
    const cy = at(0.6);
    const outline = printShape(p.print, 0.062).getPoints(10);
    if (outline[0].distanceTo(outline[outline.length - 1]) > 1e-5) outline.push(outline[0].clone());
    if (THREE.ShapeUtils.area(outline) > 0) outline.reverse();
    const ringAt = (k: number, off: number) => outline.map((o) => V(o.x * k, cy + o.y * k, surface(o.x * k, cy + o.y * k) + off));
    b.add(grid([...Array.from({ length: 7 }, (_, i) => ringAt(i / 6, 0.0075)), ringAt(1, 0)]), p.printColor ?? 0xf2c23a, skin, true);
  }

  if (p.tie !== undefined && tieTop) {
    if (p.bowtie) {
      const y = topY - len * 0.08;
      const zt = surface(0, y) + 0.022;
      for (const s of [1, -1]) b.add(place(new THREE.ConeGeometry(0.0235, 0.046, 10), V(s * 0.023, y, zt), [0, 0, (s * Math.PI) / 2], [1, 1, 0.5]), p.tie, skin);
      b.add(place(new THREE.SphereGeometry(0.0105, 10, 8), V(0, y, zt + 0.005)), new THREE.Color(p.tie).multiplyScalar(0.75), skin);
    } else {
      patch([[topY - len * 0.86, 0.001], [topY - len * 0.7, 0.0165], [topY - len * 0.2, 0.008]], 0.0145, p.tie);
      patch([[topY - len * 0.2, 0.0085], [topY - len * 0.08, 0.0145]], 0.017, p.tie);
    }
  }

  buildAccessory(b, p, { at, size, surface, back, patch, cord, button, collar, skin, zc });

  // Pescoço (preso à cabeça em cima e ao peito embaixo) e o fundilho da calça.
  const head = rest('Head');
  const neckGeo = new THREE.CylinderGeometry(0.056, 0.064, head.y - neck.y + 0.07, 14, 3).translate(0, (head.y + neck.y) / 2, (head.z + neck.z) / 2);
  b.add(neckGeo, new THREE.Color(p.skin).multiplyScalar(0.92), (q) => [`${B}Neck`, 1 - smooth((q.y - neck.y) / (head.y - neck.y + 0.03)), `${B}Head`]);
  b.add(place(new THREE.SphereGeometry(1, 12, 8), V(0, hips.y - 0.05, zc), [0, 0, 0], [0.13 * (1 + 0.15 * belly), 0.075, 0.1]), new THREE.Color(lowerColor(p)).multiplyScalar(0.92), `${B}Hips`, true);

  if (top === 'toga') buildSkirt(b, rest, size(0), zc, rest('LeftFoot').y + 0.035, 0.075, p.suit);
  else if (p.bottom === 'saia') buildSkirt(b, rest, size(0), zc, rest('LeftLeg').y + 0.035, 0.055, lowerColor(p));
}

/** A calça do macacão é da cor do peitilho. */
const lowerColor = (p: Persona) => (p.top === 'macacao' && p.bottom !== 'saia' ? p.suit : p.pants);

/** Saia (ou a barra da toga): presa ao quadril em cima e a cada coxa embaixo, para abrir com o passo. */
function buildSkirt(b: BodyBuilder, rest: (name: string) => THREE.Vector3, hip: { rx: number; rz: number }, zc: number, bottom: number, flare: number, color: number): void {
  const y0 = rest('Hips').y + 0.012;
  const cols = 36;
  const rows = Array.from({ length: 9 }, (_, i) => {
    const v = Math.min(1, i / 7);
    const grow = (i === 0 ? -0.004 : 0.012) + flare * v - (i === 8 ? 0.02 : 0);
    return Array.from({ length: cols + 1 }, (_, k) => {
      const a = (k / cols) * Math.PI * 2 - Math.PI;
      const fold = 1 + 0.028 * v * Math.cos(a * 12);
      return V(Math.sin(a) * (hip.rx + grow) * fold, lerp(y0, bottom, v), zc + Math.cos(a) * (hip.rz + grow) * fold);
    });
  }).reverse();
  b.add(grid(rows), color, (q) => {
    const v = clamp((y0 - q.y) / (y0 - bottom), 0, 1);
    const leg = smooth(v * 1.2) * 0.85 * smooth(Math.abs(q.x) / 0.11);
    return [`${B}Hips`, 1 - leg, `${B}${q.x > 0 ? 'Left' : 'Right'}UpLeg`];
  }, true);
}

interface TorsoKit {
  at(v: number): number;
  size(v: number): { rx: number; rz: number; dz: number };
  surface(x: number, y: number): number;
  back(x: number, y: number): number;
  patch(rows: readonly (readonly [number, number])[], off: number, color: THREE.ColorRepresentation): void;
  cord(points: readonly (readonly [number, number])[], r: number, color: THREE.ColorRepresentation, off?: number, behind?: boolean): void;
  button(x: number, y: number, r: number, color: THREE.ColorRepresentation, off?: number): void;
  collar(v: number, r: number, color: THREE.ColorRepresentation): void;
  skin: (p: THREE.Vector3) => Weights;
  zc: number;
}

function buildAccessory(b: BodyBuilder, p: Persona, k: TorsoKit): void {
  const color = new THREE.Color(p.accessoryColor ?? 0x8e2424);
  const dark = color.clone().multiplyScalar(0.68);
  const { at } = k;
  switch (p.accessory) {
    case 'cracha': {
      for (const s of [1, -1]) k.cord([[s * 0.06, at(0.93)], [s * 0.04, at(0.72)], [0, at(0.53)]], 0.0046, color, 0.018);
      const y = at(0.44);
      const z = k.surface(0, y) + 0.021;
      b.add(place(new THREE.BoxGeometry(0.066, 0.086, 0.007), V(0, y, z)), SHIRT, k.skin, true);
      b.add(place(new THREE.BoxGeometry(0.066, 0.019, 0.008), V(0, y + 0.034, z + 0.0008)), color, k.skin, true);
      b.add(place(new THREE.BoxGeometry(0.025, 0.031, 0.008), V(-0.015, y + 0.002, z + 0.0008)), p.skin, k.skin, true);
      for (const dy of [0.008, -0.004, -0.026]) b.add(place(new THREE.BoxGeometry(dy < -0.01 ? 0.05 : 0.022, 0.005, 0.008), V(dy < -0.01 ? 0 : 0.016, y + dy, z + 0.0008)), 0x8d9199, k.skin, true);
      break;
    }
    case 'corrente': {
      k.cord([[0.062, at(0.93)], [0.05, at(0.79)], [0, at(0.68)], [-0.05, at(0.79)], [-0.062, at(0.93)]], 0.0062, color, 0.018);
      const y = at(0.655);
      b.add(place(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 16), V(0, y, k.surface(0, y) + 0.021), [Math.PI / 2, 0, 0]), color, k.skin);
      break;
    }
    case 'cachecol': {
      const { rx, rz, dz } = k.size(0.965);
      b.add(place(new THREE.TorusGeometry(1, 0.33, 9, 26).rotateX(Math.PI / 2).scale(1, 0.08, 1), V(0, at(0.955), k.zc + dz + 0.006), [0.16, 0, 0], [rx * 0.98, 1, rz * 1.05]), color, k.skin, true);
      b.add(place(new THREE.TorusGeometry(1, 0.3, 9, 26).rotateX(Math.PI / 2).scale(1, 0.07, 1), V(0, at(0.915), k.zc + dz + 0.006), [0.1, 0, 0], [rx * 1.12, 1, rz * 1.12]), dark, k.skin, true);
      for (const [x, y1, tone] of [[0.03, 0.4, color], [0.062, 0.5, dark]] as const) {
        const strip = Array.from({ length: 9 }, (_, i) => [0, 1].map((j) => { const y = lerp(at(y1), at(0.9), i / 8); const xx = x + (j - 0.5) * 0.042; return V(xx, y, k.surface(x, y) + 0.022); }));
        b.add(grid(strip), tone, k.skin, true);
      }
      break;
    }
    case 'mochila': {
      const y = at(0.52);
      const z = k.back(0, y) - 0.058;
      b.add(place(new THREE.CapsuleGeometry(1, 0.55, 5, 16), V(0, y, z), [0, 0, 0], [0.128, 0.115, 0.068]), color, k.skin);
      b.add(place(new THREE.CapsuleGeometry(1, 0.5, 4, 12), V(0, y - 0.05, z - 0.045), [0, 0, Math.PI / 2], [0.052, 0.072, 0.034]), dark, k.skin);
      b.add(place(new THREE.TorusGeometry(0.024, 0.0055, 6, 14), V(0, at(0.92), z + 0.02)), dark, k.skin);
      for (const s of [1, -1]) k.cord([[s * 0.092, at(0.9)], [s * 0.104, at(0.7)], [s * 0.128, at(0.42)]], 0.0135, dark, 0.004);
      break;
    }
    case 'bolsa': {
      k.cord([[-0.082, at(0.91)], [0, at(0.58)], [0.125, at(0.14)]], 0.0085, dark, 0.014);
      k.cord([[-0.082, at(0.91)], [0, at(0.58)], [0.125, at(0.14)]], 0.0085, dark, 0.012, true);
      const { rx } = k.size(0.05);
      b.add(place(new THREE.BoxGeometry(0.052, 0.125, 0.165), V(rx + 0.03, at(0.02), k.zc)), color, `${B}Hips`, true);
      b.add(place(new THREE.BoxGeometry(0.058, 0.055, 0.171), V(rx + 0.031, at(0.02) + 0.037, k.zc)), dark, `${B}Hips`, true);
      b.add(place(new THREE.SphereGeometry(0.009, 8, 6), V(rx + 0.062, at(0.02) + 0.014, k.zc)), 0xe0b23a, `${B}Hips`);
      break;
    }
    case 'capa': {
      // Presa nos ombros e solta até a panturrilha; as costas inteiras seguem o tronco.
      const rows = Array.from({ length: 13 }, (_, i) => {
        const v = i / 12;
        const y = lerp(0.24, at(0.93), v);
        const w = lerp(0.27, 0.115, v ** 1.4);
        return Array.from({ length: 15 }, (_, j) => {
          const u = j / 7 - 1;
          const wave = 0.016 * (1 - v) * Math.cos(u * 9);
          return V(-u * w, y - 0.012 * u * u * v, k.back(0, Math.max(y, at(0.1))) - 0.024 - 0.085 * (1 - v) + wave + 0.05 * u * u * (0.4 + v));
        });
      });
      b.add(grid(rows), color, k.skin);
      k.collar(0.94, 0.0145, dark);
      for (const s of [1, -1]) k.button(s * 0.05, at(0.88), 0.0115, 0xe0b23a, 0.012);
      break;
    }
  }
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
  const top = p.top ?? 'terno';
  const accent = p.accent ?? SHIRT;
  const shortSleeve = top === 'camiseta' || top === 'futebol' || top === 'macacao';
  const bareLeg = p.bottom === 'bermuda' || p.bottom === 'saia';
  const lower = new THREE.Color(lowerColor(p));
  const shoe = p.shoeStyle ?? 'sapato';
  for (const side of ['Left', 'Right']) {
    const shoulder = rest(`${side}Arm`);
    const elbow = rest(`${side}ForeArm`);
    const wrist = rest(`${side}Hand`);
    const upper = `${B}${side}Arm`;
    const fore = `${B}${side}ForeArm`;
    const hand = `${B}${side}Hand`;
    // Manga: a do colete e a do macacão são da camisa de baixo; em duas metades, cada lado tem a sua cor.
    const half = p.pattern === 'metade' && side === 'Left';
    const sleeve = new THREE.Color(top === 'colete' ? accent : top === 'macacao' ? (half ? p.suit : accent) : half ? accent : p.suit);
    const ra = 0.052 * thick;
    const rb = 0.044 * thick;
    b.add(joint(shoulder, ra * 1.16), sleeve, upper, true);
    const along = wrist.clone().sub(elbow).normalize();
    if (shortSleeve) {
      const hem = shoulder.clone().lerp(elbow, 0.62);
      const down = elbow.clone().sub(shoulder).normalize();
      b.add(segment(shoulder, hem, ra * 1.06, rb * 1.3), sleeve, upper, true);
      b.add(segment(hem.clone().addScaledVector(down, -0.012), hem.clone().addScaledVector(down, 0.006), rb * 1.36, rb * 1.36), top === 'futebol' ? accent : sleeve.clone().multiplyScalar(0.78), upper, true);
      b.add(segment(shoulder.clone().lerp(elbow, 0.5), elbow, rb * 0.95, rb * 0.92), p.skin, upper, true);
      b.add(joint(elbow, rb * 0.94), p.skin, fore, true);
      b.add(segment(elbow, wrist, rb * 0.9, rb * 0.8), p.skin, fore, true);
    } else {
      b.add(segment(shoulder, elbow, ra, rb * 1.06), sleeve, upper, true);
      b.add(joint(elbow, rb * 1.08), sleeve, fore, true);
      const wide = top === 'toga' ? 1.55 : 0.94;
      b.add(segment(elbow, wrist, rb, rb * wide), sleeve, fore, true);
      // Punho: da camisa no terno; canelado no moletom e na jaqueta.
      const ribbed = top === 'moletom' || top === 'jaqueta';
      const cuff = ribbed ? sleeve.clone().multiplyScalar(0.72) : top === 'camisa' ? accent : top === 'colete' ? sleeve.clone().multiplyScalar(0.85) : SHIRT;
      b.add(segment(wrist.clone().addScaledVector(along, ribbed ? -0.02 : -0.004), wrist.clone().addScaledVector(along, 0.01), rb * (ribbed ? 1.04 : 0.8), rb * 0.8), cuff, hand, true);
    }
    // A mão: bola facetada com o dedão.
    const palmColor = p.gloves ?? p.skin;
    const palm = wrist.clone().addScaledVector(along, 0.052);
    b.add(place(new THREE.IcosahedronGeometry(1, 1), palm, [0, 0, 0], [0.052, 0.04, 0.046]), palmColor, hand, true);
    const thumb = rest(`${side}HandThumb2`).sub(wrist).normalize();
    b.add(place(new THREE.IcosahedronGeometry(0.019, 1), palm.clone().addScaledVector(thumb, 0.044)), palmColor, hand, true);
    if (p.gloves !== undefined) b.add(segment(wrist.clone().addScaledVector(along, -0.012), wrist.clone().addScaledVector(along, 0.022), rb * 1.12, rb * 0.95), new THREE.Color(p.gloves).multiplyScalar(0.75), hand, true);
    if (p.watch !== undefined && side === 'Left') {
      const on = wrist.clone().addScaledVector(along, p.gloves !== undefined || !shortSleeve ? -0.03 : -0.014);
      const r = rb * (shortSleeve ? 0.92 : top === 'toga' ? 1.55 : 1.02);
      b.add(segment(on.clone().addScaledVector(along, -0.009), on.clone().addScaledVector(along, 0.009), r * 1.08, r * 1.08, 14), p.watch, fore);
      const face = on.clone().add(V(0, r * 1.05, 0));
      b.add(place(new THREE.CylinderGeometry(0.0215, 0.0215, 0.011, 16), face), p.watch, fore);
      b.add(place(new THREE.CylinderGeometry(0.0165, 0.0165, 0.0135, 16), face), 0xf6f3ea, fore);
    }

    const hip = rest(`${side}UpLeg`);
    const knee = rest(`${side}Leg`);
    const ankle = rest(`${side}Foot`);
    const thigh = `${B}${side}UpLeg`;
    const shin = `${B}${side}Leg`;
    const foot = `${B}${side}Foot`;
    const rt = 0.076 * (1 - 0.08 * (p.slim ?? 0) + 0.06 * (p.belly ?? 0));
    const hipTop = hip.clone().setY(hip.y + 0.02);
    const ankleLow = ankle.clone().setY(ankle.y - 0.03);
    if (bareLeg) {
      const rs = rt * 0.74;
      if (p.bottom === 'bermuda') {
        const hem = hip.clone().lerp(knee, 0.9);
        b.add(segment(hipTop, hem, rt * 1.05, rt * 1.08), lower, thigh, true);
        b.add(segment(hem.clone().setY(hem.y + 0.014), hem.clone().setY(hem.y - 0.004), rt * 1.11, rt * 1.11), lower.clone().multiplyScalar(0.78), thigh, true);
      }
      b.add(segment(hipTop, knee, rs * 1.12, rs), p.skin, thigh, true);
      b.add(joint(knee, rs), p.skin, shin, true);
      b.add(segment(knee, ankleLow, rs, rs * 0.82), p.skin, shin, true);
      if (shoe === 'tenis' || shoe === 'sapato') b.add(segment(ankle.clone().setY(ankle.y + 0.045), ankleLow, rs * 1.03, rs * 1.0), 0xf6f3ea, shin, true);
    } else {
      b.add(segment(hipTop, knee, rt * 1.04, rt * 0.94), lower, thigh, true);
      b.add(joint(knee, rt * 0.93), lower, shin, true);
      // Com bota, a calça entra no cano (se fosse até o pé, as facetas furariam o couro).
      const end = shoe === 'bota' ? ankle.clone().setY(lerp(ankle.y, knee.y, 0.36)) : ankleLow;
      b.add(segment(knee, end, rt * 0.93, rt * 0.88), lower, shin, true);
    }

    // Calçado: bico redondo e sola fina, assentado no chão.
    const toe = rest(`${side}ToeBase`);
    const yaw = Math.atan2(toe.x - ankle.x, toe.z - ankle.z) * 0.6;
    const at = V(ankle.x, 0, ankle.z);
    const add = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation, flat = true) => b.add(g.rotateY(yaw).translate(at.x, at.y, at.z), color, foot, flat);
    const main = new THREE.Color(p.shoes);
    const upperShoe = (color: THREE.ColorRepresentation) => add(place(new THREE.IcosahedronGeometry(1, 2), V(0, 0.045, 0.045), [0, 0, 0], [0.062, 0.042, 0.115]), color);
    const sole = (color: THREE.ColorRepresentation, h: number, grow = 0) => add(place(new THREE.CylinderGeometry(1, 1, 1, 14), V(0, h / 2, 0.045), [0, 0, 0], [0.064 + grow, h, 0.118 + grow]), color);
    if (shoe === 'tenis') {
      upperShoe(main);
      sole(0xf6f3ea, 0.027, 0.003);
      add(place(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), V(0, 0.02, 0.118), [0, 0, 0], [0.053, 0.037, 0.048]), 0xf6f3ea);
      for (const z of [0.045, 0.066, 0.087]) add(place(new THREE.BoxGeometry(0.052, 0.006, 0.0085), V(0, 0.09 - (z - 0.045) * 0.2, z), [0.2, 0, 0]), 0xf6f3ea);
    } else if (shoe === 'bota') {
      upperShoe(main);
      sole(main.clone().multiplyScalar(0.45), 0.024, 0.002);
      const high = ankle.clone().setY(lerp(ankle.y, knee.y, 0.42));
      const r = bareLeg ? rt * 0.92 : rt * 1.02;
      b.add(segment(ankle.clone().setY(0.05), high, r * 0.94, r * 1.04), main, shin, true);
      b.add(segment(high.clone().setY(high.y - 0.014), high.clone().setY(high.y + 0.005), r * 1.1, r * 1.1), main.clone().multiplyScalar(0.72), shin, true);
    } else if (shoe === 'chinelo') {
      add(place(new THREE.IcosahedronGeometry(1, 2), V(0, 0.047, 0.045), [0, 0, 0], [0.054, 0.034, 0.106]), p.skin);
      sole(main, 0.02);
      for (const s of [1, -1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.079, 0.105), V(s * 0.034, 0.081, 0.062), V(s * 0.057, 0.042, 0.022)]), 8, 0.0062, 5), main.clone().multiplyScalar(0.8), false);
    } else {
      upperShoe(main);
      sole(main.clone().lerp(new THREE.Color(0x8d8781), 0.25), 0.018);
    }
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

/** Quantas malhas de jogadores ficam guardadas. */
const CUSTOM_CACHE = 24;

/**
 * Fábrica das malhas para um esqueleto já remodelado, que precisa estar na pose de repouso agora (as posições dos
 * ossos são lidas aqui). Cada pessoa é gerada uma vez só, no primeiro uso. Os visuais montados pelos jogadores são
 * infinitos: só os últimos ficam guardados (descartar um em uso é seguro; ele volta para a GPU sozinho).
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
    const custom = p.id.startsWith('visual-');
    if (g) {
      if (custom) {
        // Usado agora: vai para o fim da fila de descarte.
        cache.delete(p.id);
        cache.set(p.id, g);
      }
      return g;
    }
    const b = new BodyBuilder((name) => index.get(name) ?? 0);
    buildTorso(b, p, rest);
    buildLimbs(b, p, rest);
    // O queixo encosta na gola, qualquer que seja a altura da cabeça.
    const scale = HEAD * (p.headSize ?? 1);
    const center = V(0, rest('Neck').y + 0.035 + SHAPES[p.head].h * scale, rest('Head').z + 0.012);
    buildHead(b, p, new THREE.Matrix4().compose(center, new THREE.Quaternion(), V(scale, scale, scale)));
    g = b.build();
    g.name = `cabecudo-${p.id}`;
    cache.set(p.id, g);
    if (custom) {
      const old = [...cache.keys()].filter((id) => id.startsWith('visual-'));
      for (const id of old.slice(0, Math.max(0, old.length - CUSTOM_CACHE))) {
        cache.get(id)!.dispose();
        cache.delete(id);
      }
    }
    return g;
  };
}
