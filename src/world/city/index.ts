// Gerador procedural da "Brasília condensada". Só produz um Level: o World cria os colisores a partir
// das malhas. Para trocar por um .glb do OpenStreetMap (Blosm), use levelFromGLTF() e não mexa no resto.
import { BACK_DOOR_PREFIX, type GarageSlot, type Level, type LevelLift } from '../Level';
import { buildAeroporto } from './aeroporto';
import { buildAsas } from './asas';
import { buildCentro } from './centro';
import { buildOeste } from './oeste';
import { buildOrla } from './orla';
import { buildVida } from './vida';
import { CityBuilder, inRect, type Rect } from './builder';
import { buildEixao } from './eixao';
import { buildEscritorio } from './escritorio';
import { buildEsplanada } from './esplanada';
import { buildLago, lakeWater } from './lago';
import { BOUNDS, EIXO, LAKE, OPEN_ON_PURPOSE, garageLayout } from './layout';
import { lawnMaterial } from './materials';
import { buildMarcos } from './marcos';
import { buildPonte } from './ponte';
import { buildPraca, garageSpawns } from './praca';
import { buildBounds, buildFactionFlags, buildSigns, buildStreetLights, buildTrees } from './props';
import { drapeOnTerrain } from './drape';
import { splitGround, tintGround } from './ground';
import { CityKit } from './quadras';
import { createTerrain } from './terrain';
import { measureOccupancy } from './occupancy';

/** @param month mês (0–11) para a floração dos ipês; padrão: o mês atual. */
export function createCity(seed = 1960, month = new Date().getMonth()): Level {
  const b = new CityBuilder(seed);

  // Terra firme: tudo ao norte/oeste da margem + a península do Lago Sul.
  const land: Rect[] = [
    { minX: BOUNDS.minX, maxX: BOUNDS.maxX, minZ: LAKE.shoreZ, maxZ: BOUNDS.maxZ },
    { minX: LAKE.shoreX, maxX: BOUNDS.maxX, minZ: BOUNDS.minZ, maxZ: LAKE.shoreZ },
  ];
  const ground = b.group('chao');
  for (const r of land) {
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const m = b.box(ground, w, 1, d, lawnMaterial(b.mats, w, d), (r.minX + r.maxX) / 2, -0.5, (r.minZ + r.maxZ) / 2);
    m.castShadow = false;
    m.userData.surface = 'grass';
    m.userData.drape = 'ground'; // deformado antes do resto (drape.ts)
  }
  // O gramado central da Esplanada fica livre de árvores.
  b.occupy({ minX: -EIXO.lawnHalfWidth, maxX: EIXO.lawnHalfWidth, minZ: EIXO.walkStartZ, maxZ: EIXO.walkEndZ });

  buildEsplanada(b);
  const office = buildEscritorio(b);
  const garageLamps = buildPraca(b);
  buildLago(b);
  buildEixao(b);
  buildAeroporto(b);
  buildMarcos(b);
  buildPonte(b);

  // Cidade densa (docs/PLANO-MAPA.md): as regiões novas usam o kit de quadras/lotes.
  const kit = new CityKit(b);
  buildAsas(b, kit);
  buildCentro(b, kit);
  buildOeste(b, kit);
  buildOrla(b, kit);
  const busStops = buildVida(b);
  kit.flush();

  buildSigns(b);
  buildStreetLights(b);
  buildFactionFlags(b);
  buildTrees(b, land, 2600, month);
  buildBounds(b, BOUNDS);

  // Diagnóstico (só em dev): quanto da terra firme ainda é gramado vazio. Ver docs/PLANO-MAPA.md.
  if (import.meta.env.DEV) {
    const lawn = { minX: -EIXO.lawnHalfWidth, maxX: EIXO.lawnHalfWidth, minZ: EIXO.walkStartZ, maxZ: EIXO.walkEndZ };
    const report = measureOccupancy(b.root, BOUNDS, land, [lawn, ...OPEN_ON_PURPOSE]);
    b.root.userData.occupancy = report;
    console.info(`[cidade] gramado vazio: ${(report.emptyFraction * 100).toFixed(1)}% da terra firme; maior mancha ${report.largestEmptyKm2.toFixed(2)} km²`);
  }

  // Relevo real (ver terrain.ts): a cidade foi gerada no plano e agora acompanha o terreno.
  const terrain = createTerrain();
  const heightAt = (x: number, z: number) => terrain.heightAt(x, z);
  drapeOnTerrain(b.root, heightAt);
  tintGround(b.root);
  splitGround(b.root);
  const officeAccess = office.place(heightAt);
  if (import.meta.env.DEV) console.info(`[cidade] relevo: escala vertical ${terrain.verticalScale.toFixed(2)}, Praça ${heightAt(0, -1150).toFixed(1)} m, Rodoviária ${heightAt(0, 960).toFixed(1)} m, Torre ${heightAt(0, 1620).toFixed(1)} m`);

  b.root.updateMatrixWorld(true);
  const onGround = <T extends { x: number; y: number; z: number }>(p: T) => ((p.y += heightAt(p.x, p.z)), p);
  const garages: GarageSlot[] = garageLamps.map((lamp, i) => {
    const s = garageSpawns(i);
    onGround(s.player);
    for (const f of s.fleet) onGround(f.position);
    const { x, z } = garageLayout(i);
    return { center: { x, z }, spawn: s.player, spawnYaw: s.playerYaw, fleet: s.fleet, lamp };
  });
  const home = garages[0];
  // Saguões contínuos (I2): cada grupo sobe inteiro para a cota mais alta do seu lote (como a torre
  // do escritório), e a porta do elevador e o teste de interior passam a usar essa cota — não o
  // relevo ponto a ponto, que deixaria a grama atravessar o piso no lado alto.
  const lobbyBase = new Map<string, number>();
  for (const e of b.indoorRects) {
    if (!e.group || !e.doorId) continue;
    const { rect } = e;
    const base = Math.max(
      heightAt(rect.minX, rect.minZ),
      heightAt(rect.maxX, rect.minZ),
      heightAt(rect.minX, rect.maxZ),
      heightAt(rect.maxX, rect.maxZ),
      heightAt((rect.minX + rect.maxX) / 2, (rect.minZ + rect.maxZ) / 2),
    );
    e.group.position.y = base;
    lobbyBase.set(e.doorId, base);
  }
  b.root.updateMatrixWorld(true);
  const doors = b.doors.map((d) => {
    const base = lobbyBase.get(d.id);
    return base === undefined ? { ...d, y: d.y + heightAt(d.x, d.z) } : { ...d, y: d.y + base };
  });
  // Âncoras dos NPCs dos saguões (I3): sobem com a cota do lote, como a porta do elevador.
  const lobbies = b.lobbies.map((l) => {
    const base = lobbyBase.get(l.doorId) ?? 0;
    const up = <T extends { y: number }>(s: T): T => ({ ...s, y: s.y + base });
    const parking = { ...l.parking, y: heightAt(l.parking.x, l.parking.z) };
    // Saída dos fundos (I5): no chão lá fora, nunca abaixo do piso do saguão (plataformas e degraus).
    const backExit = { ...l.backExit, y: Math.max(heightAt(l.backExit.x, l.backExit.z), l.floorY + base - 0.6) };
    return { ...l, npcs: l.npcs.map(up), seats: l.seats.map(up), panel: up(l.panel), ticket: up(l.ticket), entrance: up(l.entrance), parking, backDoor: up(l.backDoor), backExit, floorY: l.floorY + base };
  });
  // Porta dos fundos de cada saguão (I5): um "elevador" do mapa contínuo (fade e teleporte) para fora.
  const backLifts: LevelLift[] = lobbies.map((l) => ({
    id: `${BACK_DOOR_PREFIX}${l.building}`,
    x: l.backDoor.x,
    y: l.backDoor.y,
    z: l.backDoor.z,
    radius: 1.3,
    promptKey: 'interior.prompt.backDoor',
    to: { x: l.backExit.x, y: l.backExit.y + 0.3, z: l.backExit.z, yaw: l.backExit.yaw },
  }));
  const inLobby = (p: { x: number; y: number; z: number }) =>
    b.indoorRects.some((e) => {
      if (!inRect(e.rect, p.x, p.z)) return false;
      const base = e.doorId ? (lobbyBase.get(e.doorId) ?? heightAt(p.x, p.z)) : heightAt(p.x, p.z);
      return p.y > base + e.floorY - 0.5 && p.y < base + e.ceilY;
    });
  return {
    doors,
    lobbies,
    lifts: [...officeAccess.lifts, ...backLifts],
    indoorAt: (p) => officeAccess.indoorAt(p) || inLobby(p),
    keepOut: b.indoorRects.map(({ rect }) => ({ ...rect })),
    office: officeAccess.office,
    root: b.root,
    spawn: home.spawn,
    spawnYaw: home.spawnYaw,
    vehicleSpawn: home.fleet[2],
    fleetSpawns: home.fleet,
    garages,
    heightAt,
    roads: b.roadSegments,
    busStops,
    landmarks: b.landmarks,
    bounds: { ...BOUNDS },
    addresses: b.addresses,
    water: lakeWater(),
  };
}
