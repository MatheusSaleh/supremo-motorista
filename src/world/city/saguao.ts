// Saguão contínuo dos prédios de missão (interiores I2, #28): a peça de térreo do kit, montada no lote
// pelo gerador da cidade, no próprio prédio — sem fade nem teleporte para entrar. A casca do prédio
// (torre/palácio acima) continua mesclada e instanciada como sempre; só o térreo vira este saguão
// aberto de vidro, com portaria/balcão, espera e os elevadores que levam aos andares de bolso.
//
// Convenções (iguais às da torre do escritório, city/escritorio.ts):
// - LOD: móveis, placas e luminárias têm cullDistance de 80 m; de longe sobra só a fachada de vidro.
// - Vidro não colide com a câmera (cameraIgnore), paredes sólidas sim; as sólidas têm material próprio
//   com alphaHash para a câmera dissolvê-las em dithering quando ficam entre ela e o Josué.
// - O miolo é determinístico (seed própria por prédio, sem gastar o rng da cidade).
// - O elevador registra uma LevelDoor no saguão: descer do bolso devolve o Josué aqui, e este ponto é
//   o `anchor` dele (minimapa/multiplayer) enquanto está nos andares de cima.
import * as THREE from 'three';
import { t, type StringKey } from '../../core/i18n';
import { createRng } from '../../core/random';
import type { MissionBuildingDef } from '../interiors/buildings';
import { placeMatrix, type CityBuilder, type Rect } from './builder';

/** Pé-direito do saguão. */
const H = 3.8;
/** Além desta distância (m) o saguão vira só casca e vidro. */
const DETAIL = 80;
/** Largura do vão de entrada (com balizadores: passa gente a pé, não passa carro). */
const GAP = 3.2;

export type LobbySide = 'minX' | 'maxX' | 'minZ' | 'maxZ';

export interface LobbySpec {
  building: MissionBuildingDef;
  /** Pegada interna do saguão, em coordenadas da cidade ainda no plano (antes do relevo). */
  rect: Rect;
  /** Altura do piso acabado (topo da laje do saguão), relativa ao chão. */
  floorY: number;
  /** Lado da entrada de vidro; o elevador fica na parede oposta, alinhado com ela. */
  entranceSide: LobbySide;
  /** Coordenada da entrada ao longo da parede de vidro. */
  entranceAt: number;
  signKey: StringKey;
  signSubKey?: StringKey;
  /** Rótulo do balcão (Protocolo/Atendimento/Caixas). */
  counterKey: StringKey;
  /** Seed própria do miolo (fileiras de cadeiras e afins), fixa por prédio. */
  seed: number;
  /** Despacho (I4): distância (m) da parede de vidro até a vaga marcada, na direção da rua. */
  parkingOut: number;
  /**
   * Porta dos fundos (I5, #31), na parede lateral −u perto do fundo: distância (m) da parede até o ponto
   * de saída lá fora (padrão 2,5; maior quando o embasamento do prédio cerca o saguão).
   */
  backOut?: number;
}

/**
 * Monta o saguão num subgrupo próprio (noDrape) e o devolve: quem chama pode pôr nele o núcleo de
 * serviços e os pilotis do térreo, para subirem juntos na cota do lote (ver CityBuilder.indoorRects).
 */
export function buildLobby(b: CityBuilder, parent: THREE.Object3D, spec: LobbySpec): THREE.Group {
  const g = b.group(`saguao-${spec.building.id}`, parent);
  g.userData.noDrape = true;
  const rng = createRng(spec.seed);
  const hotel = spec.building.kind === 'hotel';
  const r = spec.rect;
  const y0 = spec.floorY;

  // Eixos locais: u ao longo da parede de vidro, v da entrada para o fundo (elevador).
  const alongX = spec.entranceSide === 'minZ' || spec.entranceSide === 'maxZ';
  const vSign = spec.entranceSide === 'minX' || spec.entranceSide === 'minZ' ? 1 : -1;
  const W = alongX ? r.maxX - r.minX : r.maxZ - r.minZ;
  const D = alongX ? r.maxZ - r.minZ : r.maxX - r.minX;
  const cU = alongX ? (r.minX + r.maxX) / 2 : (r.minZ + r.maxZ) / 2;
  const vStart = spec.entranceSide === 'minX' ? r.minX : spec.entranceSide === 'maxX' ? r.maxX : spec.entranceSide === 'minZ' ? r.minZ : r.maxZ;
  const P = (u: number, v: number): { x: number; z: number } =>
    alongX ? { x: cU + u, z: vStart + vSign * v } : { x: vStart + vSign * v, z: cU + u };
  const uE = spec.entranceAt - cU;
  // Convenção de placas e do jogador: a frente (yaw) é a direção (sin yaw, cos yaw) em XZ.
  const uAxis = alongX ? { x: 1, z: 0 } : { x: 0, z: 1 };
  const vAxis = alongX ? { x: 0, z: vSign } : { x: vSign, z: 0 };
  /** Yaw olhando do fundo para a entrada (−v): placas do elevador e o Josué ao descer. */
  const yawToEntrance = Math.atan2(-vAxis.x, -vAxis.z);
  /** Yaw de uma placa na parede lateral u = lado·W/2, olhando para dentro (−lado·u). */
  const yawSide = (side: 1 | -1) => Math.atan2(-side * uAxis.x, -side * uAxis.z);

  const std = (color: number, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const mats = {
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc4dd, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.2, depthWrite: false }),
    frame: std(0x2a2d33, 0.45, { metalness: 0.6 }),
    counter: std(0x7b5a3c, 0.7),
    counterTop: std(0x3c3a37, 0.4),
    elevator: std(0xa7adb3, 0.35, { metalness: 0.7 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 1.1 }),
    chair: std(hotel ? 0x38685d : 0x2f4f6f, 0.8),
    pot: std(0x8b5a3c, 0.9),
    leaves: std(0x3f7a3a, 0.9),
  };

  /** Caixa em coordenadas do saguão: tamanho (u × altura × v), centro em (u, y, v). */
  const box = (wu: number, h: number, dv: number, mat: THREE.Material | THREE.Material[], u: number, y: number, v: number, opts: { detail?: boolean; solid?: boolean; camera?: boolean } = {}) => {
    const p = P(u, v);
    const mesh = alongX ? b.box(g, wu, h, dv, mat, p.x, y, p.z) : b.box(g, dv, h, wu, mat, p.x, y, p.z);
    if (opts.detail) mesh.userData.cullDistance = DETAIL;
    if (opts.solid === false) mesh.userData.noCollision = true;
    if (opts.camera === false) mesh.userData.cameraIgnore = true;
    return mesh;
  };
  /** Parede sólida com material próprio dissolvével pela câmera (dithering). */
  const wall = (wu: number, h: number, dv: number, u: number, y: number, v: number) => {
    const wm = std(0xe9e3d6, 0.9);
    wm.alphaHash = true;
    const mesh = box(wu, h, dv, wm, u, y, v);
    mesh.userData.fadeOccluder = true;
    return mesh;
  };
  const sign = (key: StringKey, u: number, y: number, v: number, yaw: number, w: number, h: number, colors?: { bg: string; fg: string }) => {
    const p = P(u, v);
    const mesh = b.letreiro(g, t(key), p.x, y, p.z, yaw, w, h, colors);
    mesh.userData.cullDistance = DETAIL;
    return mesh;
  };

  // --- Casca: piso, teto e paredes (ficam sempre; é o que se vê de longe) -------------------------
  // O piso é um bloco de fundação fundo (até −1,8 m): o saguão assenta na cota mais alta do lote e,
  // no lado baixo do terreno, o bloco aparece como o embasamento do térreo.
  const floor = box(W, 1.8, D, b.mats.plaza, 0, y0 - 0.9, D / 2);
  floor.castShadow = false;
  floor.userData.surface = 'granilite';
  // Degraus de acesso descendo para fora da entrada (o que sobrar abaixo do terreno fica enterrado).
  for (let i = 0; i < 4; i++) {
    const top = y0 - 0.35 * (i + 1);
    box(GAP + 1.2, top + 1.8, 0.9, b.mats.plaza, uE, (top - 1.8) / 2 + 0.0, -0.45 - i * 0.9).castShadow = false;
  }
  box(W + 0.5, 0.3, D + 0.5, b.mats.white, 0, y0 + H + 0.15, D / 2).castShadow = false;
  wall(0.25, H, D, -W / 2 - 0.125, y0 + H / 2, D / 2);
  wall(0.25, H, D, W / 2 + 0.125, y0 + H / 2, D / 2);
  wall(W + 0.5, H, 0.25, 0, y0 + H / 2, D + 0.125);

  // --- Fachada de vidro com o vão de entrada ----------------------------------------------------
  const segW = (W - GAP) / 2;
  for (const s of [-1, 1]) {
    const glass = box(segW, H, 0.06, mats.glass, uE + s * (GAP / 2 + segW / 2), y0 + H / 2, 0, { camera: false });
    glass.castShadow = false;
  }
  // Montantes e a verga do vão.
  for (const u of [uE - GAP / 2, uE + GAP / 2, -W / 2 + 0.05, W / 2 - 0.05]) box(0.1, H, 0.1, mats.frame, u, y0 + H / 2, 0, { solid: false });
  const header = box(GAP, H - 2.7, 0.06, mats.glass, uE, y0 + 2.7 + (H - 2.7) / 2, 0, { camera: false });
  header.castShadow = false;
  box(GAP, 0.12, 0.1, mats.frame, uE, y0 + 2.7, 0, { solid: false });
  // Balizadores no vão: o Josué passa a pé, o carro oficial fica de fora.
  for (const s of [-1, 1]) box(0.18, 0.9, 0.18, mats.frame, uE + s * 0.95, y0 + 0.45, 0.25, { detail: true });

  // --- Elevadores no fundo (o do meio leva aos andares de bolso) --------------------------------
  for (const du of [-4, 0, 4]) {
    box(1.6, 2.5, 0.1, mats.frame, uE + du, y0 + 1.25, D - 0.06, { detail: true, solid: false });
    for (const s of [-1, 1]) box(0.62, 2.3, 0.06, mats.elevator, uE + du + s * 0.33, y0 + 1.15, D - 0.12, { detail: true, solid: false });
  }
  sign('interior.sign.elevadores', uE, y0 + 2.95, D - 0.03, yawToEntrance, 2.4, 0.45);
  sign(spec.signKey, uE - 6.5, y0 + 2.7, D - 0.03, yawToEntrance, Math.min(6, W * 0.4), 0.8, { bg: '#1f3b5a', fg: '#ffffff' });
  if (spec.signSubKey) sign(spec.signSubKey, uE - 6.5, y0 + 2.1, D - 0.03, yawToEntrance, Math.min(6, W * 0.4), 0.4, { bg: '#1f3b5a', fg: '#cfd9e6' });

  // --- Balcão de atendimento (parede lateral +u) e painel de senha ------------------------------
  const counterV = D * 0.45;
  box(0.7, 1.1, 6, mats.counter, W / 2 - 0.75, y0 + 0.55, counterV, { detail: true });
  box(0.9, 0.05, 6.2, mats.counterTop, W / 2 - 0.75, y0 + 1.12, counterV, { detail: true, solid: false });
  for (let i = 0; i < 3; i++) {
    const glass = box(0.05, 0.6, 0.7, mats.glass, W / 2 - 0.75, y0 + 1.45, counterV - 2 + i * 2, { detail: true, solid: false, camera: false });
    glass.castShadow = false;
  }
  sign(spec.counterKey, W / 2 - 0.03, y0 + 3.0, counterV, yawSide(1), 3.2, 0.6);
  // Painel de fundo do painel de senhas: a placa estática some sob o painel dinâmico da I3
  // (interiors/npcs desenha o número por cima, na mesma parede, um passo para dentro).
  sign('interior.sign.senha', W / 2 - 0.03, y0 + 2.3, counterV, yawSide(1), 1.6, 0.45, { bg: '#111111', fg: '#ff4d3d' });
  // Mesa de trabalho atrás do balcão.
  box(0.8, 0.05, 3, mats.counter, W / 2 - 0.45, y0 + 0.76, counterV + 4.2, { detail: true, solid: false });
  // Totem de senhas (I3): caixinha com a fendinha do papel, em frente ao balcão.
  const totemU = W / 2 - 2.3;
  const totemV = counterV - 4.0;
  box(0.45, 1.2, 0.35, mats.frame, totemU, y0 + 0.6, totemV, { detail: true });
  box(0.3, 0.04, 0.06, mats.lamp, totemU - 0.2, y0 + 0.95, totemV, { detail: true, solid: false });
  sign('interior.sign.totem', totemU - 0.24, y0 + 1.45, totemV, yawSide(1), 0.9, 0.3, { bg: '#111111', fg: '#ffd34d' });

  // --- Espera: fileiras de cadeiras instanciadas (parede lateral −u) ----------------------------
  const seats: THREE.Matrix4[] = [];
  const backs: THREE.Matrix4[] = [];
  // As mesmas cadeiras, como pontos para os figurantes sentados da I3 (olhando para o balcão).
  const seatSpots: { x: number; y: number; z: number; yaw: number }[] = [];
  const rows = 2 + Math.floor(rng() * 2);
  for (let row = 0; row < rows; row++) {
    const count = 4 + Math.floor(rng() * 3);
    const vBase = 3 + row * 1.8;
    for (let i = 0; i < count; i++) {
      const p = P(-W / 2 + 1.2, vBase + i * 0.62);
      const yaw = alongX ? Math.PI / 2 : 0; // assentos olhando para o balcão (+u)
      seatSpots.push({ x: p.x, y: y0, z: p.z, yaw });
      seats.push(placeMatrix(p.x, y0 + 0.45, p.z, yaw));
      const bp = P(-W / 2 + 0.95, vBase + i * 0.62);
      backs.push(placeMatrix(bp.x, y0 + 0.75, bp.z, yaw));
    }
    // Colisor único da fileira (caixa invisível fina junto à parede).
    const p = P(-W / 2 + 1.1, vBase + (count * 0.62) / 2 - 0.31);
    const blocker = b.box(g, alongX ? 0.7 : count * 0.62, 0.9, alongX ? count * 0.62 : 0.7, mats.frame, p.x, y0 + 0.45, p.z);
    blocker.visible = false;
    blocker.userData.cameraIgnore = true;
  }
  const seatMesh = b.instanced(g, new THREE.BoxGeometry(0.5, 0.08, 0.5), mats.chair, seats, undefined, 'saguao-assentos');
  seatMesh.userData.noCollision = true;
  seatMesh.userData.cullDistance = DETAIL;
  const backMesh = b.instanced(g, new THREE.BoxGeometry(0.5, 0.5, 0.06), mats.chair, backs, undefined, 'saguao-encostos');
  backMesh.userData.noCollision = true;
  backMesh.userData.cullDistance = DETAIL;
  sign('interior.sign.aguarde', -W / 2 + 0.03, y0 + 2.6, 5, yawSide(-1), 3, 0.55);

  if (hotel) {
    // Ilhas de sofás no centro, com circulação livre até os elevadores e o balcão.
    for (const v of [D * 0.38, D * 0.64]) {
      box(3, 0.45, 0.85, mats.chair, -W * 0.24, y0 + 0.225, v, { detail: true });
      box(3, 0.48, 0.16, mats.chair, -W * 0.24, y0 + 0.69, v - 0.34, { detail: true });
      box(1.6, 0.43, 0.68, mats.counter, -W * 0.24, y0 + 0.215, v + 1.35, { detail: true });
    }
  }

  // --- Luminárias do teto (instanciadas) e plantas dos cantos -----------------------------------
  const lamps: THREE.Matrix4[] = [];
  for (let u = -W / 2 + 2; u < W / 2 - 1; u += 3)
    for (let v = 2; v < D - 1; v += 3) {
      const p = P(u, v);
      lamps.push(placeMatrix(p.x, y0 + H - 0.04, p.z, alongX ? 0 : Math.PI / 2));
    }
  const lampMesh = b.instanced(g, new THREE.BoxGeometry(1.2, 0.05, 0.6), mats.lamp, lamps, undefined, 'saguao-luminarias');
  lampMesh.userData.noCollision = true;
  lampMesh.userData.cullDistance = DETAIL;
  lampMesh.castShadow = false;
  for (const [u, v] of [
    [uE - GAP / 2 - 0.8, 0.8],
    [uE + GAP / 2 + 0.8, 0.8],
    [-W / 2 + 0.7, D - 0.7],
  ] as const) {
    box(0.5, 0.5, 0.5, mats.pot, u, y0 + 0.25, v, { detail: true });
    const p = P(u, v);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), mats.leaves);
    leaves.position.set(p.x, y0 + 0.95, p.z);
    leaves.scale.y = 1.3;
    leaves.castShadow = true;
    leaves.userData.noCollision = true;
    leaves.userData.cullDistance = DETAIL;
    g.add(leaves);
  }

  // --- Porta dos fundos (I5): saída de serviço na parede lateral −u, perto do fundo ---------------
  // Sair por ela despista quem espera na porta da frente ("imprensa de plantão"). É uma porta cega
  // (o E escurece a tela e leva o Josué para fora), como os elevadores do mapa contínuo.
  const backV = D - 3;
  const backDoor = std(0x5b6168, 0.55, { metalness: 0.3 });
  for (const side of [1, -1]) {
    // Folha da porta nas duas faces da parede (dentro e fora), sem colisão (a parede segue fechada).
    box(0.04, 2.2, 1.1, backDoor, -W / 2 + side * 0.02 - (side < 0 ? 0.25 : 0), y0 + 1.1, backV, { detail: side > 0, solid: false });
  }
  box(0.06, 0.08, 0.3, mats.frame, -W / 2 + 0.05, y0 + 1.05, backV + 0.35, { detail: true, solid: false }); // barra antipânico
  sign('interior.sign.fundos', -W / 2 + 0.03, y0 + 2.55, backV, yawSide(-1), 1.4, 0.32, { bg: '#1f7a3a', fg: '#ffffff' });

  // --- Registro: elevador (porta para o bolso), ocupação e retângulo coberto --------------------
  const front = P(uE, D - 1.1);
  b.doors.push({
    id: spec.building.doorId,
    x: front.x,
    y: y0,
    z: front.z,
    yaw: yawToEntrance, // ao descer, o Josué olha do elevador para a entrada
    space: spec.building.floors[0].space,
    spawn: 'elevador',
    nameKey: spec.building.nameKey,
    promptKey: 'interior.prompt.up',
    building: spec.building.id,
  });
  // Âncoras dos NPCs internos (I3): protocolista atrás do balcão (olhando para o saguão),
  // segurança junto à entrada, painel dinâmico sobre a placa estática e o totem de senhas.
  const at = (u: number, y: number, v: number, yaw: number) => ({ ...P(u, v), y, yaw });
  b.lobbies.push({
    building: spec.building.id,
    doorId: spec.building.doorId,
    npcs: [
      { ...at(W / 2 - 0.25, y0, counterV, yawSide(1)), role: 'protocolista', seated: false },
      { ...at(uE + 2.3, y0, 1.4, yawToEntrance), role: 'seguranca', seated: false },
    ],
    seats: seatSpots,
    panel: at(W / 2 - 0.12, y0 + 2.3, counterV, yawSide(1)),
    ticket: at(totemU, y0, totemV, yawSide(1)),
    // Despacho (I4): a calçada em frente ao vão (o alvo a pé) e a vaga marcada (o alvo de carro).
    // A vaga sai do relevo no próprio ponto (não da cota do lote): ver city/index.
    entrance: at(uE, y0, -1.6, yawToEntrance + Math.PI),
    parking: at(uE, 0, -spec.parkingOut, yawToEntrance + Math.PI),
    rect: { ...r },
    floorY: y0,
    // Porta dos fundos (I5): onde apertar E (lado de dentro) e onde o Josué sai (lado de fora, no chão).
    backDoor: at(-W / 2 + 0.8, y0, backV, yawSide(1)),
    backExit: at(-W / 2 - (spec.backOut ?? 2.5), 0, backV, yawSide(1)),
  });
  b.occupy({ minX: r.minX - 1, maxX: r.maxX + 1, minZ: r.minZ - 1, maxZ: r.maxZ + 1 });
  b.indoorRects.push({ rect: { ...r }, floorY: y0, ceilY: y0 + H, group: g, doorId: spec.building.doorId });
  return g;
}
