// PONTE JOGO → OFICINA: empacota a cidade, os interiores, a frota e o elenco do Supremo Motorista num módulo
// que as cenas da oficina (oficina/videos/<nome>/cena.js) importam. Gerado por `npm run oficina:jogo` em
// oficina/jogo/jogo.js. O `three` fica de fora do pacote: a cena e o jogo usam a mesma cópia (a do kit).
// Nada daqui entra no build público do jogo. Quem fala com o motor da oficina é
// oficina/biblioteca-objetos/jogo-brasilia.js (sólidos, luz, câmera).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import { config } from '../config';
import { Assets } from '../core/Assets';
import { FLEET, vehicleParams } from '../data/vehicles';
import { loadCharacterAsset, type CharacterAsset } from '../player/CharacterAsset';
import { StudioActor } from '../studio/actors';
import { ACTIONS, CAST, castMember, type Action } from '../studio/cast';
import type { ActorMark } from '../studio/episode';
import { WHEEL_Y } from '../vehicle/Car';
import { buildCarAsset } from '../vehicle/carDesign';
import { createCarModelFromAsset } from '../vehicle/CarVisual';
import { createCity } from '../world/city';
import { createInteriorMaterials } from '../world/interiors/kit';
import { MISSION_BUILDINGS } from '../world/interiors/buildings';
import { planFloor } from '../world/interiors/floorPlan';
import { SPACES } from '../world/interiors/spaces';
import { createTestArena } from '../world/testArena';
import { LUGARES, type Lugar } from './lugares';

export { LUGARES };
export type { Lugar };
export const FROTA = FLEET.map((v) => v.id);
export const ELENCO = CAST.map((c) => c.id);
export const ACOES = [...ACTIONS];

/** Até aqui (m) o cenário é "de verdade" para a câmera e a conferência; além disso é só imagem. */
const PERTO = 70;
/** Além disto (m) o cenário é descartado (a neblina já cobriu). */
const LONGE = 1500;
const CELULA = 250;

const noRaycast = () => {};
/** Endereço deste pacote: os modelos do elenco ficam em modelos/, ao lado dele. */
const AQUI = import.meta.url;

function comBvh(mesh: THREE.Mesh): void {
  const g = mesh.geometry as THREE.BufferGeometry & { boundsTree?: MeshBVH };
  if (!g.boundsTree) g.boundsTree = new MeshBVH(g);
  mesh.raycast = acceleratedRaycast;
}

export interface Palco {
  raiz: THREE.Group;
  lugar: Lugar;
  /** Altura do chão do jogo no ponto (x, z) da cena; 0 é o piso da obra. */
  alturaEm(x: number, z: number): number;
  /** Acende (true) ou apaga (false) janelas, postes e luminárias da cidade. */
  noite(liga: boolean): void;
}

/**
 * Cidade (ou arena) já virada e deslocada: o ponto escolhido vira a origem da cena, com a frente dele em +Z,
 * que é a convenção da oficina.
 */
export function criarPalco(onde: string | Lugar, op: { longe?: number; perto?: number } = {}): Palco {
  const lugar = typeof onde === 'string' ? LUGARES[onde] : onde;
  if (!lugar) throw new Error(`Lugar desconhecido: ${String(onde)}. Use um destes: ${Object.keys(LUGARES).join(', ')}`);
  const longe = op.longe ?? LONGE;
  const perto = op.perto ?? PERTO;
  const nivel = lugar.arena ? createTestArena() : createCity(1960, lugar.mes ?? 7);
  const raiz = new THREE.Group();
  raiz.name = 'jogo';
  nivel.root.updateMatrixWorld(true);

  // O que cobre o ponto escolhido vira um corte: perto (malhas próprias), longe (lotes) e fora (nem entra).
  const caixa = new THREE.Box3();
  const ponto = new THREE.Vector3(lugar.x, 0, lugar.z);
  const pertos: THREE.Mesh[] = [];
  const lotes = new Map<string, THREE.Mesh[]>();
  const soltos: THREE.Object3D[] = [];
  const materiais = new Set<THREE.Material>();
  const luzes: { luz: THREE.Light; max: number }[] = [];
  const distancia = (b: THREE.Box3) => {
    ponto.y = (b.min.y + b.max.y) / 2;
    return b.distanceToPoint(ponto);
  };
  nivel.root.traverse((o) => {
    if (o instanceof THREE.Light) {
      o.getWorldPosition(ponto);
      const d = Math.hypot(ponto.x - lugar.x, ponto.z - lugar.z);
      ponto.set(lugar.x, 0, lugar.z);
      const max = typeof o.userData.nightLight === 'number' ? o.userData.nightLight : o.intensity;
      // Luz pontual custa caro em todo material: só as que alcançam a cena.
      if (d < 40 && luzes.length < 3) {
        soltos.push(o);
        luzes.push({ luz: o, max });
      }
      return;
    }
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
    caixa.setFromObject(o);
    const d = distancia(caixa);
    if (d > longe) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) materiais.add(m);
    if (o instanceof THREE.InstancedMesh) {
      if (d < (typeof o.userData.cullDistance === 'number' ? o.userData.cullDistance : longe)) soltos.push(o);
    } else if (d < perto) pertos.push(o);
    else if (Array.isArray(o.material) || o.material.transparent) soltos.push(o);
    else {
      const c = caixa.getCenter(new THREE.Vector3());
      const chave = `${o.material.uuid}|${Math.floor(c.x / CELULA)},${Math.floor(c.z / CELULA)}`;
      const lista = lotes.get(chave);
      if (lista) lista.push(o);
      else lotes.set(chave, [o]);
    }
  });

  const mundo = new THREE.Group();
  mundo.name = 'cidade';
  const adota = (o: THREE.Object3D) => {
    o.updateWorldMatrix(true, false);
    const m = o.matrixWorld.clone();
    o.removeFromParent();
    m.decompose(o.position, o.quaternion, o.scale);
    o.matrixAutoUpdate = true;
    mundo.add(o);
  };
  const deLonge = (o: THREE.Object3D) => {
    o.traverse((f) => {
      f.userData.semAO = true;
      f.castShadow = false;
      f.raycast = noRaycast;
    });
  };
  // As malhas saem da árvore original uma a uma; os filhos delas também são malhas da lista.
  const mundiais = new Map<THREE.Object3D, THREE.Matrix4>();
  for (const o of [...pertos, ...soltos]) mundiais.set(o, o.matrixWorld.clone());
  const pisos: THREE.Mesh[] = [];
  for (const m of pertos) {
    m.matrixWorld.copy(mundiais.get(m)!);
    const unico = m.clone(false) as THREE.Mesh;
    m.matrixWorld.decompose(unico.position, unico.quaternion, unico.scale);
    if (!Array.isArray(unico.material) && unico.material.transparent) unico.userData.semAO = true;
    comBvh(unico);
    mundo.add(unico);
    pisos.push(unico);
  }
  for (const o of soltos) {
    if (o instanceof THREE.Light) adota(o);
    else {
      const c = o.clone(false);
      mundiais.get(o)!.decompose(c.position, c.quaternion, c.scale);
      deLonge(c);
      if (c instanceof THREE.InstancedMesh) c.castShadow = true;
      mundo.add(c);
    }
  }
  for (const lista of lotes.values()) {
    const geos = lista.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal' && nome !== 'uv' && nome !== 'color') g.deleteAttribute(nome);
      g.clearGroups();
      return g.applyMatrix4(m.matrixWorld);
    });
    const chaves = (g: THREE.BufferGeometry) => Object.keys(g.attributes).sort().join();
    const junta = geos.every((g) => chaves(g) === chaves(geos[0])) ? mergeGeometries(geos) : null;
    for (const [i, g] of (junta ? [junta] : geos).entries()) {
      const malha = new THREE.Mesh(g, lista[i].material);
      malha.receiveShadow = false;
      deLonge(malha);
      mundo.add(malha);
    }
  }

  // Altura do chão de verdade (pista, calçada, gramado), por raio de cima para baixo nas malhas próximas.
  mundo.updateMatrixWorld(true);
  const raio = new THREE.Raycaster();
  raio.firstHitOnly = true;
  const paraBaixo = new THREE.Vector3(0, -1, 0);
  const origem = new THREE.Vector3();
  const relevo = nivel.heightAt ?? (() => 0);
  const superficie = (x: number, z: number, teto: number) => {
    raio.set(origem.set(x, teto, z), paraBaixo);
    raio.far = 60;
    let y = -Infinity;
    for (const h of raio.intersectObjects(pisos, false)) y = Math.max(y, h.point.y);
    return Number.isFinite(y) ? y : relevo(x, z);
  };
  const c = Math.cos(lugar.rumo);
  const s = Math.sin(lugar.rumo);
  /** (x, z) da cena → (x, z) do mapa do jogo. */
  const doMapa = (x: number, z: number): [number, number] => [lugar.x + x * c + z * s, lugar.z - x * s + z * c];
  // O piso da obra fica na cota mais alta do lote de 8 × 6 m: a grama nunca atravessa o concreto.
  let base = -Infinity;
  for (let x = -4; x <= 4; x += 1) for (let z = -6; z <= 0; z += 1) {
    const [mx, mz] = doMapa(x, z);
    base = Math.max(base, superficie(mx, mz, relevo(mx, mz) + 2.2));
  }
  base += 0.03;

  // Depois disto a cidade só se mexe por aqui: gira e desloca o mapa inteiro.
  mundo.position.set(-(lugar.x * c - lugar.z * s), -base, -(lugar.x * s + lugar.z * c));
  mundo.rotation.y = -lugar.rumo;
  raiz.add(mundo);
  raiz.updateMatrixWorld(true);

  const memoria = new Map<number, number>();
  const alturaEm = (x: number, z: number) => {
    // Grade de 5 cm: o andar pede o mesmo ponto muitas vezes.
    const chave = Math.round(x * 20) * 100003 + Math.round(z * 20);
    let y = memoria.get(chave);
    if (y === undefined) {
      raio.set(origem.set(x, 1.6, z), paraBaixo);
      raio.far = 60;
      let topo = -Infinity;
      for (const h of raio.intersectObjects(pisos, false)) topo = Math.max(topo, h.point.y);
      const [mx, mz] = doMapa(x, z);
      y = Number.isFinite(topo) ? topo : relevo(mx, mz) - base;
      memoria.set(chave, y);
    }
    return y;
  };

  const janelas: [THREE.MeshStandardMaterial, number][] = [];
  for (const m of materiais) {
    if (!(m instanceof THREE.MeshStandardMaterial)) continue;
    const brilho = (m.userData.nightGlow as number | undefined) ?? (m.userData.lampGlow as number | undefined);
    if (brilho) janelas.push([m, brilho]);
  }
  const noite = (liga: boolean) => {
    for (const [m, max] of janelas) m.emissiveIntensity = liga ? max : 0;
    for (const { luz, max } of luzes) luz.intensity = liga ? max : 0;
  };
  noite(false);
  return { raiz, lugar, alturaEm, noite };
}

// ---------------------------------------------------------------- interiores

/** Andares dos prédios de missão e as salas de cada um. */
export const INTERIORES: Record<string, string[]> = Object.fromEntries(
  Object.values(MISSION_BUILDINGS).flatMap((b) =>
    b.floors.map((f) => [f.space, ['corredor', 'saguao', ...new Set(planFloor(f.seed, b.kind, f.level).rooms.map((r) => r.type))]]),
  ),
);

export interface Interior {
  raiz: THREE.Group;
  paredes: THREE.Mesh[];
  tetos: THREE.Mesh[];
  moveis: THREE.Mesh[];
  /** Meia largura (x) e meia profundidade (z) livres da sala, a partir da origem. */
  sala: { x: number; z: number; alt: number };
  noite(liga: boolean): void;
}

/** Um andar do jogo com a sala pedida na origem da cena; a porta dela fica do lado +Z. */
export function criarInterior(andar: string, sala = 'corredor'): Interior {
  const def = SPACES.get(andar as never);
  const predio = Object.values(MISSION_BUILDINGS).find((b) => b.floors.some((f) => f.space === andar));
  const piso = predio?.floors.find((f) => f.space === andar);
  if (!def || !predio || !piso) throw new Error(`Interior desconhecido: ${andar}. Use um destes: ${Object.keys(INTERIORES).join(', ')}`);
  const mats = createInteriorMaterials();
  const feito = def.build(mats);
  const planta = planFloor(piso.seed, predio.kind, piso.level);
  const quarto = planta.rooms.find((r) => r.type === sala && r.main) ?? planta.rooms.find((r) => r.type === sala);
  if (!quarto && sala !== 'corredor' && sala !== 'saguao') throw new Error(`${andar} não tem a sala "${sala}". Tem: ${INTERIORES[andar].join(', ')}`);
  const rect = quarto?.rect ?? (sala === 'saguao' ? planta.hall : { ...planta.corridor, maxZ: planta.hall.minZ });
  const x = (rect.minX + rect.maxX) / 2;
  const z = (rect.minZ + rect.maxZ) / 2;
  // A frente (+Z da cena) aponta para a porta: corredor, no caso das salas; saguão, no caso do corredor.
  const rumo = quarto ? (quarto.side < 0 ? Math.PI / 2 : -Math.PI / 2) : sala === 'saguao' ? Math.PI : 0;
  const c = Math.cos(rumo);
  const s = Math.sin(rumo);
  const dentro = feito.root;
  dentro.rotation.y = -rumo;
  dentro.position.set(-(x * c - z * s), 0, -(x * s + z * c));
  const raiz = new THREE.Group();
  raiz.name = `interior-${andar}`;
  raiz.add(dentro);
  raiz.updateMatrixWorld(true);
  const paredes: THREE.Mesh[] = [];
  const tetos: THREE.Mesh[] = [];
  const moveis: THREE.Mesh[] = [];
  const naCamera = new Set(feito.cameraMeshes);
  dentro.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.userData.fadeOccluder) {
      (o.material as THREE.MeshStandardMaterial).alphaHash = false;
      paredes.push(o);
    } else if (o.material === mats.ceiling) tetos.push(o);
    else if (o.material === mats.marker) o.visible = false;
    else if (naCamera.has(o) && o.material !== mats.granite && o.material !== mats.carpet) moveis.push(o);
  });
  const largura = rect.maxX - rect.minX;
  const fundura = rect.maxZ - rect.minZ;
  const dia = mats.window.color.clone();
  return {
    raiz, paredes, tetos, moveis,
    sala: quarto ? { x: fundura / 2, z: largura / 2, alt: 3.2 } : { x: largura / 2, z: fundura / 2, alt: 3.2 },
    noite: (liga) => { mats.window.color.copy(liga ? new THREE.Color(0x16243c) : dia); },
  };
}

// ---------------------------------------------------------------- frota

export interface Carro {
  raiz: THREE.Group;
  raioDaRoda: number;
  comprimento: number;
  /** Âncoras de quem vai dentro. */
  bancos: { motorista: THREE.Object3D; atras: THREE.Object3D };
  /** Metros rodados (as rodas giram pela distância) e esterço das rodas da frente (rad). */
  rodas(metros: number, esterco?: number): void;
  luzes(freio: boolean, re?: boolean): void;
  sujar(quanto: number): void;
  pintar(cor: string | number): void;
  /** Amassa: de onde veio a pancada (x, z no carro: +z = frente, +x = esquerda) e a força (0 a 25). */
  amassar(x: number, z: number, forca: number): void;
  consertar(): void;
}

/** Carro da frota do jogo, com o chão em y = 0 e a frente em +Z. */
export function criarCarro(id = 'fusao', cor?: string | number): Carro {
  const def = FLEET.find((v) => v.id === id);
  if (!def) throw new Error(`Carro desconhecido: ${id}. Use um destes: ${FROTA.join(', ')}`);
  const asset = buildCarAsset(def.design);
  const m = createCarModelFromAsset(asset, cor === undefined ? def.paint : new THREE.Color(cor).getHex(), def.modelInterior, { distanceLod: false });
  const p = vehicleParams(config.car, def, asset.geometry.wheelRadius);
  asset.geometry.wheels.forEach(([x, z], i) => m.wheels[i]?.position.set(x, WHEEL_Y - p.suspensionRest, z));
  m.root.position.y = p.wheelRadius + p.suspensionRest - WHEEL_Y;
  m.setLights(false, false);
  const raiz = new THREE.Group();
  raiz.name = `carro-${id}`;
  raiz.add(m.root);
  return {
    raiz,
    raioDaRoda: p.wheelRadius,
    comprimento: def.design.length,
    bancos: { motorista: m.seat, atras: m.rearSeat },
    rodas(metros, esterco = 0) {
      for (const g of m.wheelSpins) g.rotation.x = metros / p.wheelRadius;
      for (const g of m.wheels.slice(0, 2)) g.rotation.y = esterco;
      m.updateInterior(esterco, 0, 0.3);
    },
    luzes: (freio, re = false) => m.setLights(freio, re),
    sujar: (q) => m.setDirt(q),
    pintar: (c) => m.setPaint(new THREE.Color(c).getHex()),
    amassar: (x, z, forca) => m.dent(new THREE.Vector3(x, 0, z), forca),
    consertar: () => m.repair(),
  };
}

// ---------------------------------------------------------------- elenco

export interface Ator {
  id: string;
  raiz: THREE.Group;
  /** Põe o ator no instante t. Marcas em coordenadas da cena: { t, action, at, to, yaw }. */
  avaliar(marcas: ActorMark[], t: number, falando?: boolean): void;
}

let carregado: Promise<CharacterAsset> | null = null;
const assets = new Assets();

/** Personagem do jogo (o cabeçudo, com as seis ações do jogo), pelos ids do catálogo do Studio. */
export async function criarAtor(id: string): Promise<Ator> {
  const membro = castMember(id);
  if (!membro) throw new Error(`Personagem fora do catálogo: ${id}. Use um destes: ${ELENCO.join(', ')}`);
  const url = AQUI.replace(/[^/]*$/, '') + 'modelos/' + config.character.url.split('/').pop()!;
  carregado ??= loadCharacterAsset(assets, config, undefined, url);
  const ator = new StudioActor(await carregado, membro.persona);
  ator.root.name = `ator-${id}`;
  ator.root.updateMatrixWorld(true);
  // A caixa de uma malha com esqueleto é a da pose de fábrica, em outra escala. O enquadramento da oficina
  // mede por ela: troca pela caixa do corpo em pé.
  const corpo = new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.22), new THREE.Vector3(0.3, 1.78, 0.22));
  ator.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry.clone();
    g.boundingBox = corpo.clone().applyMatrix4(o.matrixWorld.clone().invert());
    o.geometry = g;
    o.raycast = noRaycast;
    o.userData.semAO = true;
  });
  return { id, raiz: ator.root, avaliar: (marcas, t, falando = false) => ator.evaluate({ id, character: id, marks: marcas }, t, falando) };
}

export type { Action };
