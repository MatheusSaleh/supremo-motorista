// Contrato entre "fonte do cenário" (procedural ou .glb) e o resto do jogo.
// World só precisa de um Level; trocar esplanada.ts por um .glb do Blosm não afeta mais nada.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { RoadSegment } from './city/builder';
import type { StringKey } from '../core/i18n';
import type { NpcRole } from '../data/bureaucracy';
import type { OfficeSite } from './office/live';

/** Convenções das malhas de cenário usadas pelas câmeras do jogo e do Studio. */
export function isCameraObstacle(mesh: THREE.Mesh): boolean {
  return !mesh.userData.noCollision && !mesh.userData.cameraIgnore;
}

export interface Landmark {
  name: string;
  x: number;
  z: number;
  /** Nome de bairro/setor (não um marco): no minimapa, só o rótulo discreto, sem ponto na borda. */
  minor?: boolean;
  /** Ícone próprio no minimapa no lugar do ponto amarelo ('office' = Escritório, 'mission' = prédio de missão/despacho). */
  icon?: 'office' | 'mission';
}

export interface LevelBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Ponto de embarque/desembarque endereçável (usado pelas corridas). */
export interface AddressPoint {
  id: string;
  /** Endereço formatado (ex.: "SQB-N 106 Bloco C"). */
  label: string;
  x: number;
  z: number;
}

/** Área de água: abaixo de `level` (y) dentro do retângulo, carro/jogador voltam ao último ponto seguro. */
export interface WaterArea extends LevelBounds {
  level: number;
}

/** Porta de prédio com interior jogável (docs/PLANO-INTERIORES.md). */
export interface LevelDoor {
  id: string;
  /** Ponto em frente à porta, do lado de fora (pés). */
  x: number;
  y: number;
  z: number;
  /** Direção para fora do prédio (0 = +Z): é para onde o Josué olha ao sair. */
  yaw: number;
  /** Espaço (andar) e ponto de chegada lá dentro (world/interiors/spaces.ts). */
  space: string;
  spawn: string;
  /** Nome do prédio no aviso "E — Entrar". */
  nameKey: StringKey;
  /**
   * Aviso próprio em vez de "Entrar" (I2): nos prédios de missão a "porta" é o elevador do saguão
   * contínuo, e (x, y, z) é o ponto no saguão, em frente a ele — também o anchor no bolso.
   */
  promptKey?: StringKey;
  /** Prédio de missão dono desta porta/elevador (I3: a cadeia de burocracia é por prédio). */
  building?: string;
}

/** Ponto com direção (pés e para onde olha; 0 = +Z). */
export interface LevelSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Âncoras de um saguão contínuo para os NPCs internos (I3, #29): onde ficam a protocolista e o
 * segurança, as cadeiras dos figurantes, o painel de senhas dinâmico e o totem de senhas.
 * Coordenadas de mundo já com o relevo somado (como as portas).
 */
/** Id das portas dos fundos dos saguões (LevelLift): `fundos-<prédio>` (I5, #31). */
export const BACK_DOOR_PREFIX = 'fundos-';

export interface LobbyAnchors {
  building: string;
  doorId: string;
  npcs: (LevelSpot & { role: NpcRole; seated: boolean })[];
  seats: LevelSpot[];
  /** Centro do painel de senhas (o número muda: quem o desenha é interiors/npcs). */
  panel: LevelSpot;
  /** Totem de senhas: ponto de interação para tirar a senha. */
  ticket: LevelSpot;
  /** Despacho (I4, #30): calçada logo à frente do vão de entrada (yaw olhando para fora). */
  entrance: LevelSpot;
  /** Despacho (I4): a vaga marcada em frente ao prédio, onde o farol aparece para estacionar. */
  parking: LevelSpot;
  /** Pegada do saguão no plano (x/z) e a cota do piso: "está dentro do prédio" no térreo contínuo. */
  rect: LevelBounds;
  floorY: number;
  /** Porta dos fundos (I5, #31): ponto de interação (dentro) e saída lá fora (y do chão no ponto). */
  backDoor: LevelSpot;
  backExit: LevelSpot;
}

/**
 * Elevador dentro do mapa (sem bolso): perto de (x, y, z), o E escurece a tela e leva o Josué para `to`, no mesmo
 * espaço contínuo (ex.: térreo ↔ saguão da torre do escritório).
 */
export interface LevelLift {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  promptKey: StringKey;
  to: { x: number; y: number; z: number; yaw: number };
}

export interface GarageSlot {
  /** Centro da garagem em planta (oficina, imunidade, lavagem). */
  center: { x: number; z: number };
  spawn: THREE.Vector3;
  spawnYaw: number;
  fleet: { position: THREE.Vector3; yaw: number }[];
  /** Luminária do meio (a luz noturna da garagem do jogador fica nela). */
  lamp: THREE.Object3D;
}

export interface Level {
  root: THREE.Object3D;
  /** Posição dos pés no spawn. */
  spawn: THREE.Vector3;
  /** Direção inicial do jogador (0 = olhando para +Z). */
  spawnYaw: number;
  /** Onde o carro oficial começa (posição no chão + direção). */
  vehicleSpawn: { position: THREE.Vector3; yaw: number };
  /** Vagas da frota, na ordem de data/vehicles FLEET (opcional: sem elas, só o carro padrão). */
  fleetSpawns?: { position: THREE.Vector3; yaw: number }[];
  /**
   * Garagens (cidade): a 0 é a do jogo solo; no multiplayer cada jogador da sala fica com uma. Sem elas,
   * vale spawn/fleetSpawns.
   */
  garages?: GarageSlot[];
  /** Pontos de interesse (minimapa, teleporte de debug). */
  landmarks: Landmark[];
  /** Área jogável (minimapa). */
  bounds: LevelBounds;
  addresses: AddressPoint[];
  water: WaterArea[];
  /** Portas de prédios com interior (opcional). */
  doors?: LevelDoor[];
  /** Saguões contínuos dos prédios de missão, para os NPCs internos (I3). */
  lobbies?: LobbyAnchors[];
  /** Elevadores no próprio mapa (opcional). */
  lifts?: LevelLift[];
  /** Pontos cobertos do mapa contínuo (torre do escritório): a câmera se aproxima como num interior. */
  indoorAt?: (p: THREE.Vector3Like) => boolean;
  /** Retângulos onde pedestres ambiente não entram (saguões contínuos dos prédios de missão, I2). */
  keepOut?: LevelBounds[];
  /** Escritório do Josué (torre): sala, telas e tripé, para o Game pôr o Josué programando (OfficeLive). */
  office?: OfficeSite;
  /** Altura do chão em (x, z) (relevo); sem ela, o chão é plano em y = 0. */
  heightAt?: (x: number, z: number) => number;
  /** Eixos das ruas dirigíveis (a IA navega por elas); sem eles, a IA vai direto ao alvo. */
  roads?: RoadSegment[];
  /** Paradas de ônibus (pedestres esperando; ver ambient/Pedestrians). yaw = frente do abrigo. */
  busStops?: { x: number; z: number; yaw: number }[];
}

/**
 * Converte um .glb em Level. Convenções (nomes de objetos no Blender):
 *  - "Spawn": empty com a posição/rotação inicial do jogador
 *  - "CarSpawn": empty com a posição/rotação inicial do carro
 *  - objetos com custom property `landmark` = "Nome" viram landmarks
 *  - custom properties `noCollision` / `cameraIgnore` são respeitadas pelo World
 */
export function levelFromGLTF(gltf: GLTF): Level {
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const spawn = new THREE.Vector3(0, 2, 0);
  let spawnYaw = 0;
  let vehicleSpawn: Level['vehicleSpawn'] | null = null;
  const yawOf = (o: THREE.Object3D) =>
    new THREE.Euler().setFromQuaternion(o.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
  const landmarks: Landmark[] = [];
  const tmp = new THREE.Vector3();

  root.traverse((o) => {
    if (o.name.toLowerCase() === 'spawn') {
      o.getWorldPosition(spawn);
      spawnYaw = yawOf(o);
      o.userData.noCollision = true;
    }
    if (o.name.toLowerCase() === 'carspawn') {
      vehicleSpawn = { position: o.getWorldPosition(new THREE.Vector3()), yaw: yawOf(o) };
      o.userData.noCollision = true;
    }
    if (typeof o.userData.landmark === 'string') {
      o.getWorldPosition(tmp);
      landmarks.push({ name: o.userData.landmark, x: tmp.x, z: tmp.z });
    }
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });

  const box = new THREE.Box3().setFromObject(root);
  return {
    root,
    spawn,
    spawnYaw,
    // Sem "CarSpawn": carro ao lado do jogador.
    vehicleSpawn: vehicleSpawn ?? { position: spawn.clone().add(new THREE.Vector3(4, 0, 0)), yaw: spawnYaw },
    landmarks,
    bounds: { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z },
    addresses: [],
    water: [],
  };
}
