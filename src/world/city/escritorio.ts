// Torre do Escritório do Josué (issue #7, opção A): a sala da vitrine no lugar real, a OFFICE.floorAboveGround
// metros do chão, com a Esplanada do outro lado do vidro. Espaço contínuo (nada de bolso): quem está na rua vê a
// torre, quem está na sala vê a cidade, e dois jogadores na sala se veem.
//
// Acesso: térreo sobre pilotis com portaria de vidro → elevador (fade, mas na própria torre) → saguão um andar
// abaixo da sala → escada → porta do fundo da sala (BACK_DOOR).
//
// Tudo é montado num grupo girado como a sala (OFFICE.yaw), em coordenadas locais à sala: centro da sala na
// origem, janela em −Z, y a partir do chão sob o centro da sala. O grupo não segue o relevo vértice a vértice
// (noDrape): sobe inteiro para heightAt(OFFICE.x, OFFICE.z), o mesmo piso que officeFloorY usa, e os pilotis e
// o calçamento descem abaixo de zero para cobrir o declive.
import * as THREE from 'three';
import { t } from '../../core/i18n';
import type { LevelLift } from '../Level';
import { buildOffice, DESK, CHAIR, OFFICE, ROOM, WINDOW_Z, roomToWorld, worldToRoom, type OfficeScreens } from '../office';
import { canvasTexture, createGlassFacadeTexture } from './materials';
import type { CityBuilder, Rect } from './builder';

/** Piso da sala acima do chão. */
const F = OFFICE.floorAboveGround;
/** Saguão do elevador, um andar abaixo da sala (a escada sobe daqui). */
const LOBBY = F - 3.4;
/** Altura livre dos pilotis (fundo do corpo da torre). */
const PILOTIS = 6;
/** Fachada: ±X e o fundo (+Z) do núcleo; a frente (−Z) é a parede de vidro da sala. */
const HALF_W = ROOM.w / 2 + 0.4; // 4,9
const BACK_Z = 9.8;
const FRONT_Z = -ROOM.d / 2 - 0.2; // −3,4 (face externa da parede de vidro)
/** Face externa da parede do fundo da sala: daqui para trás é o núcleo. */
const ROOM_BACK = ROOM.d / 2 + 0.2; // 3,4
/** Núcleo (saguão + escada): faces internas. */
const CORE = { minX: -HALF_W + 0.3, maxX: HALF_W - 0.3, minZ: ROOM.d / 2 + 0.4, maxZ: BACK_Z - 0.3 };
const ROOF = F + ROOM.h + 0.2; // topo do teto da sala
/** Elevador: mesma posição em X no térreo e no saguão. */
const ELEV_X = 2.3;
/** Escada: 20 degraus ao longo de −X, entre a parede da frente do núcleo e STAIR_Z1. */
const STAIR = { steps: 20, rise: 3.4 / 20, tread: 0.28, bottomX: 3.0, z0: CORE.minZ, z1: CORE.minZ + 1.4 };
const STAIR_TOP_X = STAIR.bottomX - STAIR.tread * (STAIR.steps - 1); // −2,32: o último degrau já é o patamar
/** Portaria de vidro no térreo. */
const LOBBY_GROUND = { minX: -3.2, maxX: 3.2, minZ: 4.4, maxZ: 9.2, h: 3 };
/** Distância (m) além da qual móveis, escada e saguão somem (fica só a casca). */
const DETAIL = 80;

export interface OfficeTower {
  /** Sobe a torre para o relevo e devolve os elevadores e o teste de "dentro" em coordenadas de mundo. */
  place(heightAt: (x: number, z: number) => number): { lifts: LevelLift[]; indoorAt: (p: THREE.Vector3Like) => boolean };
}

export function buildEscritorio(b: CityBuilder): OfficeTower {
  const m = b.mats;
  const g = b.group('escritorio-josue');
  g.position.set(OFFICE.x, 0, OFFICE.z);
  g.rotation.y = OFFICE.yaw;
  g.userData.noDrape = true;

  const std = (color: number, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const facade = std(0xffffff, 0.35, { map: createGlassFacadeTexture(6, 7), metalness: 0.2, emissive: 0xffd9a0, emissiveIntensity: 0 });
  facade.emissiveMap = facade.map;
  facade.userData.nightGlow = 0.55;
  const mats = {
    facade,
    inner: std(0xe4ded2, 0.9),
    floor: std(0xbdb6a8, 0.6),
    stair: std(0xd8d2c4, 0.7),
    rail: std(0x2a2d33, 0.45, { metalness: 0.6 }),
    elevator: std(0xa7adb3, 0.35, { metalness: 0.7 }),
    desk: std(0x5a4632, 0.6),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc4dd, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.18, depthWrite: false }),
    light: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 1.2 }),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
  };

  /** Caixa local à torre. `detail` some de longe; `solid: false` não colide. */
  const box = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, opts: { detail?: boolean; solid?: boolean; camera?: boolean } = {}) => {
    const mesh = b.box(g, w, h, d, mat, x, y, z);
    if (opts.detail) mesh.userData.cullDistance = DETAIL;
    if (opts.solid === false) mesh.userData.noCollision = true;
    if (opts.camera === false) mesh.userData.cameraIgnore = true;
    return mesh;
  };
  /** Colisor invisível (móveis, vidro): só física e câmera. */
  const blocker = (w: number, h: number, d: number, x: number, y: number, z: number, parent: THREE.Object3D = g, yaw = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.hidden);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.userData.cameraIgnore = true;
    parent.add(mesh);
    return mesh;
  };

  // --- Térreo: calçamento, pilotis e portaria ---------------------------------------------------------------
  // O calçamento desce 1,5 m (cobre o declive do relevo) e sobe 0,1 m acima do gramado.
  const paving = box(HALF_W * 2 + 3.6, 1.6, BACK_Z - FRONT_Z + 4, m.plaza, 0, -0.7, (BACK_Z + FRONT_Z) / 2);
  paving.castShadow = false;
  paving.userData.surface = 'concrete';
  for (const x of [-HALF_W + 0.6, HALF_W - 0.6])
    for (const z of [FRONT_Z + 0.6, 3.0, BACK_Z - 0.6]) box(0.7, PILOTIS + 3, 0.7, m.white, x, PILOTIS / 2 - 1.5, z);

  // Portaria: vidro nos lados, parede do elevador no fundo e vão de entrada na frente (para a sombra dos pilotis).
  const pg = LOBBY_GROUND;
  const pgY = 0.1;
  const gap = 2.2;
  box(pg.maxX - pg.minX + 0.2, 0.2, pg.maxZ - pg.minZ + 0.2, m.white, 0, pgY + pg.h + 0.1, (pg.minZ + pg.maxZ) / 2);
  box(pg.maxX - pg.minX + 0.2, pg.h, 0.2, mats.inner, 0, pgY + pg.h / 2, pg.maxZ + 0.1);
  for (const x of [pg.minX, pg.maxX]) box(0.06, pg.h, pg.maxZ - pg.minZ, mats.glass, x, pgY + pg.h / 2, (pg.minZ + pg.maxZ) / 2, { camera: false });
  const side = (pg.maxX - pg.minX - gap) / 2;
  for (const s of [-1, 1]) box(side, pg.h, 0.06, mats.glass, s * (gap / 2 + side / 2), pgY + pg.h / 2, pg.minZ, { camera: false });
  for (const x of [pg.minX, pg.maxX, -gap / 2, gap / 2]) box(0.1, pg.h, 0.1, mats.rail, x, pgY + pg.h / 2, pg.minZ, { solid: false });
  box(gap, 0.25, 0.1, mats.rail, 0, pgY + pg.h - 0.12, pg.minZ, { solid: false });
  // Balcão do porteiro e luz do teto.
  box(1.8, 1.05, 0.6, mats.desk, -1.7, pgY + 0.525, 7.4, { detail: true });
  box(2.4, 0.04, 0.5, mats.light, 0, pgY + pg.h - 0.02, 6.8, { detail: true, solid: false }).castShadow = false;
  elevatorDoor(pgY, pg.maxZ);
  b.letreiro(g, t('office.sign.building'), 0, pgY + pg.h + 0.65, pg.minZ - 0.12, Math.PI, 5.4, 0.9, { bg: '#1d2a33', fg: '#43e6ed' });
  b.letreiro(g, t('office.sign.lift'), ELEV_X, pgY + 2.65, pg.maxZ - 0.02, Math.PI, 1.6, 0.3).userData.cullDistance = DETAIL;

  // --- Corpo da torre: fachada de vidro com faixas, do teto dos pilotis até a sala --------------------------
  const bodyMats = [facade, facade, m.concrete, m.concrete, facade, facade];
  box(HALF_W * 2, F - 0.2 - PILOTIS, ROOM_BACK - FRONT_Z, bodyMats, 0, (F - 0.2 + PILOTIS) / 2, (ROOM_BACK + FRONT_Z) / 2); // sob a sala
  // Sob o núcleo: a face de cima é o piso do saguão.
  const coreBody = [...bodyMats];
  coreBody[2] = mats.floor;
  box(HALF_W * 2, LOBBY - PILOTIS, BACK_Z - ROOM_BACK, coreBody, 0, (LOBBY + PILOTIS) / 2, (BACK_Z + ROOM_BACK) / 2);
  box(HALF_W * 2 + 0.3, 0.5, BACK_Z - FRONT_Z + 0.3, m.white, 0, PILOTIS + 0.25, (BACK_Z + FRONT_Z) / 2).castShadow = false; // laje dos pilotis

  // --- Núcleo: paredes do saguão (casca), cobertura e o revestimento externo da sala ---------------------
  const coreH = ROOF - LOBBY;
  const coreY = (ROOF + LOBBY) / 2;
  const coreZ = (ROOM_BACK + BACK_Z) / 2;
  const coreD = BACK_Z - ROOM_BACK;
  /** Branco por fora, parede clara na face de dentro (índice da face na ordem do BoxGeometry: +x, −x, +y, −y, +z, −z). */
  const wallMats = (insideFace: number) => [0, 1, 2, 3, 4, 5].map((i) => (i === insideFace ? mats.inner : m.white));
  box(0.3, coreH, coreD, wallMats(0), -HALF_W + 0.15, coreY, coreZ);
  box(0.3, coreH, coreD, wallMats(1), HALF_W - 0.15, coreY, coreZ);
  box(HALF_W * 2, coreH, 0.3, wallMats(5), 0, coreY, BACK_Z - 0.15);
  // Frente do núcleo (atrás da parede do fundo da sala), do piso do saguão até o piso da sala.
  box(CORE.maxX - CORE.minX, F - 0.2 - LOBBY, CORE.minZ - ROOM_BACK, mats.inner, 0, (F - 0.2 + LOBBY) / 2, (CORE.minZ + ROOM_BACK) / 2);
  // Cobertura sobre tudo e o revestimento dos lados da sala (por fora das paredes dela).
  box(HALF_W * 2 + 0.3, 0.5, BACK_Z - FRONT_Z + 0.3, m.white, 0, ROOF + 0.25, (BACK_Z + FRONT_Z) / 2);
  for (const s of [-1, 1]) box(0.2, ROOM.h + 0.4, ROOM_BACK - FRONT_Z, m.white, s * (HALF_W - 0.1), F + ROOM.h / 2, (ROOM_BACK + FRONT_Z) / 2);
  // Mureta da cobertura e uma antena (silhueta reconhecível de longe).
  for (const s of [-1, 1]) box(0.2, 0.9, BACK_Z - FRONT_Z + 0.3, m.white, s * (HALF_W + 0.05), ROOF + 0.95, (BACK_Z + FRONT_Z) / 2, { solid: false });
  box(0.12, 9, 0.12, mats.rail, HALF_W - 1.2, ROOF + 5, BACK_Z - 1.2, { solid: false });

  // --- Saguão do elevador (um andar abaixo da sala) e escada ---------------------------------------------
  elevatorDoor(LOBBY, CORE.maxZ);
  b.letreiro(g, t('office.sign.floor'), ELEV_X, LOBBY + 2.65, CORE.maxZ - 0.02, Math.PI, 1.8, 0.3).userData.cullDistance = DETAIL;
  b.letreiro(g, t('office.sign.upstairs'), CORE.maxX - 0.02, LOBBY + 2.3, (STAIR.z1 + CORE.maxZ) / 2 - 0.6, -Math.PI / 2, 2.2, 0.4, { bg: '#1d2a33', fg: '#43e6ed' }).userData.cullDistance = DETAIL;
  for (const z of [5.6, 8.2]) box(2.6, 0.04, 0.5, mats.light, 0, ROOF - 0.04, z, { detail: true, solid: false }).castShadow = false;
  // Banco de espera e vaso.
  box(1.6, 0.45, 0.45, mats.desk, -2.4, LOBBY + 0.225, CORE.maxZ - 0.4, { detail: true });
  box(0.45, 0.6, 0.45, m.white, CORE.minX + 0.4, LOBBY + 0.3, CORE.maxZ - 0.4, { detail: true });

  // Degraus (visuais, maciços até o piso) com uma rampa invisível passando pelos bocéis: a cápsula sobe liso.
  for (let i = 0; i < STAIR.steps; i++) {
    const top = LOBBY + STAIR.rise * (i + 1);
    const x1 = STAIR.bottomX - STAIR.tread * i;
    box(STAIR.tread, top - LOBBY, STAIR.z1 - STAIR.z0, mats.stair, x1 - STAIR.tread / 2, (top + LOBBY) / 2, (STAIR.z0 + STAIR.z1) / 2, { detail: true, solid: false });
  }
  const slope = (F - LOBBY - STAIR.rise) / (STAIR.bottomX - STAIR_TOP_X);
  const rampFootX = STAIR.bottomX + STAIR.rise / slope;
  prism([
    [rampFootX, LOBBY],
    [STAIR_TOP_X, LOBBY],
    [STAIR_TOP_X, F],
  ], STAIR.z0, STAIR.z1, mats.hidden).userData.cameraIgnore = true;
  // Patamar maciço até a porta da sala (cobre também a soleira entre o núcleo e a sala).
  box(STAIR_TOP_X - CORE.minX, F - LOBBY, STAIR.z1 - ROOM_BACK, mats.stair, (STAIR_TOP_X + CORE.minX) / 2, (F + LOBBY) / 2, (STAIR.z1 + ROOM_BACK) / 2, { detail: true });
  // Guarda-corpo: inclinado ao lado da escada e reto no patamar (colide: ninguém cai no saguão).
  prism([
    [STAIR.bottomX - 0.3, LOBBY + STAIR.rise],
    [STAIR_TOP_X, F],
    [STAIR_TOP_X, F + 1],
    [STAIR.bottomX - 0.3, LOBBY + STAIR.rise + 1],
  ], STAIR.z1, STAIR.z1 + 0.06, mats.glass).userData.cullDistance = DETAIL;
  box(STAIR_TOP_X - CORE.minX, 1, 0.06, mats.glass, (STAIR_TOP_X + CORE.minX) / 2, F + 0.5, STAIR.z1 + 0.03, { detail: true });
  box(STAIR_TOP_X - CORE.minX, 0.05, 0.08, mats.rail, (STAIR_TOP_X + CORE.minX) / 2, F + 1.02, STAIR.z1 + 0.03, { detail: true, solid: false });

  // --- A sala (a mesma da vitrine), com porta no fundo ---------------------------------------------------
  const office = buildOffice(gameScreens(), { door: true });
  office.root.position.y = F;
  g.add(office.root);
  // Luz pontual na cena da cidade inteira sairia cara (cada uma pesa em todo pixel): a sala fica com o sol, o céu
  // e os painéis do teto, que acendem à noite com as janelas da cidade.
  const lights: THREE.Light[] = [];
  office.root.traverse((o) => {
    if (o instanceof THREE.Light) lights.push(o);
  });
  for (const l of lights) l.removeFromParent();
  office.ceilingPanels.userData.nightGlow = 1.4;
  // Casca (paredes, piso, teto, caixilhos, vidro) colide e fica sempre; o resto vira detalhe sem colisor, e os
  // móveis ganham caixas invisíveis mais simples (dezenas de livros e o teclado não viram colisores).
  const size = new THREE.Vector3();
  const bbox = new THREE.Box3();
  office.root.updateMatrixWorld(true);
  office.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bbox.copy(o.geometry.boundingBox!).getSize(size).multiply(o.getWorldScale(new THREE.Vector3()));
    const shell = Math.max(size.x, size.y, size.z) >= 2;
    if (!shell) {
      o.userData.noCollision = true;
      o.userData.cullDistance = DETAIL;
    }
    if (!(o.geometry instanceof THREE.BoxGeometry)) o.userData.noCollision = true; // vidro (plano), vasos, folhas
  });
  const r = office.root;
  // O vidro: a câmera também bate nele (não sai da sala ao rodar rente à janela).
  blocker(ROOM.w, ROOM.h, 0.12, 0, ROOM.h / 2, WINDOW_Z - 0.08, r).userData.cameraIgnore = false;
  blocker(DESK.w, DESK.top, DESK.d, DESK.x, DESK.top / 2, DESK.z, r);
  blocker(CHAIR.width, 1, CHAIR.depth, CHAIR.x, 0.5, CHAIR.z, r);
  blocker(0.4, 2.2, 1.85, -ROOM.w / 2 + 0.2, 1.1, 0.6, r); // estante
  blocker(0.5, 1.6, 0.4, DESK.x + 2.1, 0.8, DESK.z - 0.05, r, -0.9); // telão no pedestal
  blocker(0.5, 1.2, 0.5, -ROOM.w / 2 + 0.55, 0.6, WINDOW_Z + 0.55, r); // plantas
  blocker(0.45, 1, 0.45, ROOM.w / 2 - 0.5, 0.5, WINDOW_Z + 0.5, r);

  // Nada nasce em cima (árvores, postes): retângulo alinhado aos eixos que envolve a torre girada e o calçamento.
  // Ele cai dentro do gramado central, que já está ocupado: árvores e lotes (e o sorteio deles) não mudam, e a
  // cidade da vitrine (que não monta a torre) continua igual à do jogo.
  b.occupy(footprintRect(HALF_W + 2, FRONT_Z - 2, BACK_Z + 2, 3));
  b.landmarks.push({ name: t('place.escritorio'), x: OFFICE.x, z: OFFICE.z, icon: 'office' });

  return {
    place(heightAt) {
      const base = heightAt(OFFICE.x, OFFICE.z);
      g.position.y = base;
      g.updateMatrixWorld(true);
      const floorY = base + F;
      const toWorld = (x: number, y: number, z: number, yaw: number) => {
        const w = roomToWorld({ x, y: y - F, z }, yaw, floorY);
        return { x: w.position.x, y: w.position.y, z: w.position.z, yaw: w.yaw };
      };
      // Elevadores: aperta em frente à porta e aparece no outro andar, olhando para fora da cabine (−Z local).
      const down = toWorld(ELEV_X, pgY, LOBBY_GROUND.maxZ - 1, Math.PI);
      const up = toWorld(ELEV_X, LOBBY, CORE.maxZ - 1, Math.PI);
      const lifts: LevelLift[] = [
        { id: 'escritorio-terreo', ...pick(toWorld(ELEV_X, pgY, LOBBY_GROUND.maxZ - 0.7, 0)), radius: 1.3, promptKey: 'office.prompt.up', to: { ...up, y: up.y + 0.1 } },
        { id: 'escritorio-saguao', ...pick(toWorld(ELEV_X, LOBBY, CORE.maxZ - 0.7, 0)), radius: 1.3, promptKey: 'office.prompt.down', to: { ...down, y: down.y + 0.1 } },
      ];
      const local = new THREE.Vector3();
      const indoorAt = (p: THREE.Vector3Like) => {
        const l = worldToRoom(p, 0, floorY, local).position;
        const y = l.y + F; // a partir do chão da torre
        // Saguão, escada e sala.
        if (y > LOBBY - 0.5 && y < ROOF && l.x > -HALF_W && l.x < HALF_W && l.z > FRONT_Z && l.z < BACK_Z) return true;
        // Portaria.
        return y > -1 && y < pgY + pg.h && l.x > pg.minX && l.x < pg.maxX && l.z > pg.minZ && l.z < pg.maxZ;
      };
      return { lifts, indoorAt };
    },
  };

  /** Porta de elevador (fechada) numa parede de fundo voltada para −Z, com o piso em `y`. */
  function elevatorDoor(y: number, wallZ: number): void {
    box(1.5, 2.45, 0.08, mats.rail, ELEV_X, y + 1.225, wallZ - 0.04, { detail: true, solid: false });
    for (const s of [-1, 1]) box(0.58, 2.2, 0.06, mats.elevator, ELEV_X + s * 0.3, y + 1.1, wallZ - 0.1, { detail: true, solid: false });
  }

  /** Prisma: polígono convexo no plano XY local (x, y) extrudado de z0 a z1. Colide como casco convexo. */
  function prism(points: [number, number][], z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
    geo.translate(0, 0, z0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.collider = 'convex';
    mesh.castShadow = mesh.receiveShadow = mat.visible && !mat.transparent;
    g.add(mesh);
    return mesh;
  }
}

function pick(p: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  return { x: p.x, y: p.y, z: p.z };
}

/** Retângulo do mundo (alinhado aos eixos) que envolve o retângulo local [−halfW, halfW] × [z0, z1] girado. */
function footprintRect(halfW: number, z0: number, z1: number, margin: number): Rect {
  const r: Rect = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const x of [-halfW, halfW])
    for (const z of [z0, z1]) {
      const w = roomToWorld({ x, y: 0, z }, 0, 0).position;
      r.minX = Math.min(r.minX, w.x - margin);
      r.maxX = Math.max(r.maxX, w.x + margin);
      r.minZ = Math.min(r.minZ, w.z - margin);
      r.maxZ = Math.max(r.maxZ, w.z + margin);
    }
  return r;
}

/**
 * Telas da sala no jogo: imagens fixas (a vitrine desenha as dela ao vivo, com commits e relógio reais). O que
 * importa aqui é a sala ter a mesma cara de quem a vê no portfólio.
 */
function gameScreens(): OfficeScreens {
  const W = 512;
  const H = 288;
  const lines = ['const corrida = await radio.chamar();', 'if (corrida.passageiro.vip) {', '  turbo.ligar();', '}', 'motorista.dirigir(rota);', '// TODO: pagar o IPVA', 'export default Josue;'];
  const colors = ['#9fd671', '#43e6ed', '#edbd9a', '#b545ff', '#e8d6a8'];
  const code = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#12151c';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1b2030';
    ctx.fillRect(0, 0, 44, H);
    ctx.font = '18px monospace';
    lines.forEach((line, i) => {
      ctx.fillStyle = '#4a5268';
      ctx.fillText(String(i + 1), 12, 34 + i * 30);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillText(line, 56, 34 + i * 30);
    });
  });
  const commits = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#43e6ed';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(t('office.screen.commits'), 20, 42);
    ctx.font = '19px monospace';
    ['feat: torre do escritório', 'fix: elevador sem música', 'chore: café', 'feat: vista da Esplanada'].forEach((c, i) => {
      ctx.fillStyle = '#9fd671';
      ctx.fillText('●', 20, 92 + i * 46);
      ctx.fillStyle = '#e6edf3';
      ctx.fillText(c, 48, 92 + i * 46);
    });
  });
  const sw = 512;
  const sh = 320;
  const stats = canvasTexture(sw, sh, (ctx) => {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, sw, sh);
    ctx.fillStyle = '#43e6ed';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('</>', 20, 52);
    for (let c = 0; c < 26; c++)
      for (let r = 0; r < 7; r++) {
        const v = Math.abs(Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1;
        ctx.fillStyle = v > 0.8 ? '#39d353' : v > 0.55 ? '#26a641' : v > 0.3 ? '#006d32' : '#161b22';
        ctx.fillRect(20 + c * 18, 110 + r * 18, 14, 14);
      }
  });
  const clock = canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 64px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('09:30', 128, 84);
  });
  for (const tex of [code, commits, stats, clock]) tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return { code: { texture: code }, commits: { texture: commits }, stats: { texture: stats, width: sw, height: sh }, clock: { texture: clock } };
}
