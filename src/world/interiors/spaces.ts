// Espaços (andares) jogáveis de bolso. Cada um tem um "slot" fixo, que define onde ele fica fora do mapa:
// a mesma coordenada para todos os jogadores (multiplayer, fase I6). Textos em src/data/i18n (interiors).
//
// I2 (#28): o térreo NÃO é mais um espaço de bolso — virou saguão contínuo no próprio prédio
// (city/saguao.ts). Aqui ficam só os andares de cima dos prédios de missão (interiors/buildings.ts),
// montados do kit de módulos de 4 m a partir da planta por seed (interiors/floorPlan.ts).
import { t, type StringKey } from '../../core/i18n';
import { MISSION_BUILDINGS, type MissionBuildingDef, type PocketFloorDef } from './buildings';
import { planFloor, type PlanRoom } from './floorPlan';
import { RoomKit, type InteriorMaterials, type PortalSpec, type SpaceBuild } from './kit';

interface SpaceDef {
  id: PocketFloorDef['space'];
  slot: number;
  build: (mats: InteriorMaterials) => SpaceBuild;
}

const H = 3.2; // pé-direito dos andares de bolso

const MODULE_KEYS: Record<PlanRoom['type'], StringKey> = {
  recepcao: 'interior.module.recepcao',
  protocolo: 'interior.module.protocolo',
  espera: 'interior.module.espera',
  gabinete: 'interior.module.gabinete',
  copa: 'interior.module.copa',
  cartorio: 'interior.module.cartorio',
  redacao: 'interior.module.redacao',
  salaHotel: 'interior.module.salaHotel',
};

/**
 * Mobília de uma sala conforme o módulo da planta (contagens pela `variant` da seed) e, na primeira
 * sala de cada tipo, o NPC com papel dela (I3): protocolista atrás do balcão, secretária na
 * recepção (ou num gabinete comum, se o andar não tiver recepção) e o assessor no gabinete
 * principal — é ele quem carimba, por isso o gabinete principal sempre tem um.
 */
function furnish(k: RoomKit, room: PlanRoom, staffed: Set<string>): void {
  const m = k.mats;
  const r = room.rect;
  const cx = (r.minX + r.maxX) / 2;
  const cz = (r.minZ + r.maxZ) / 2;
  // Parede externa é a do fundo da sala (longe do corredor): janelas e arquivos encostam nela.
  const outX = room.side < 0 ? r.minX : r.maxX;
  const outSign = room.side < 0 ? 1 : -1;
  const n = (base: number, extra: number) => base + Math.floor(room.variant * extra);

  // Direção do fundo da sala para a porta/corredor (para onde os NPCs olham).
  const toDoor = room.side < 0 ? Math.PI / 2 : -Math.PI / 2;
  k.window(room.side < 0 ? 'minX' : 'maxX', outX, cz, 2.2, 1.9, 1.4);
  switch (room.type) {
    case 'recepcao':
      k.desk(cx, cz, 2.4, 0.9);
      if (!staffed.has('secretaria')) {
        k.deskChair(cx, cz - 0.85);
        staffed.add('secretaria');
        k.npcSpots.push({ role: 'secretaria', x: cx, y: 0, z: cz - 0.85, yaw: 0, seated: true });
      }
      k.chairRow(cx + outSign * 2.4, r.minZ + 0.7, 3, true, 1);
      k.plant(outX - outSign * 0.6, r.maxZ - 0.6);
      break;
    case 'protocolo': {
      // Balcão atravessando a sala, guichês de vidro e arquivos no fundo.
      k.box(0.7, 1.1, 3.4, m.wood, cx - outSign * 1.2, 0.55, cz);
      k.box(0.9, 0.05, 3.6, m.counterTop, cx - outSign * 1.2, 1.12, cz, { collide: false });
      if (!staffed.has('protocolista')) {
        staffed.add('protocolista');
        k.npcSpots.push({ role: 'protocolista', x: cx - outSign * 2.0, y: 0, z: cz, yaw: toDoor, seated: false });
      }
      k.desk(outX - outSign * 1.2, cz, 1, 2.6);
      for (let i = 0; i < n(2, 3); i++) k.fileCabinet(outX - outSign * 0.35, r.minZ + 0.7 + i * 0.65, room.side < 0 ? Math.PI / 2 : -Math.PI / 2);
      break;
    }
    case 'espera':
      k.chairRow(cx, cz - 0.9, n(4, 4), true, -1);
      k.chairRow(cx, cz + 0.9, n(4, 4), true, -1);
      k.plant(outX - outSign * 0.6, r.minZ + 0.6);
      break;
    case 'gabinete':
      k.desk(cx + outSign * 0.8, cz, room.main ? 2.6 : 2, 1);
      k.deskChair(cx + outSign * 0.8, cz - 1.05);
      if (room.main) {
        staffed.add('assessor');
        k.npcSpots.push({ role: 'assessor', x: cx + outSign * 0.8, y: 0, z: cz - 1.05, yaw: 0, seated: true });
      } else if (!staffed.has('secretaria')) {
        staffed.add('secretaria');
        k.npcSpots.push({ role: 'secretaria', x: cx + outSign * 0.8, y: 0, z: cz - 1.05, yaw: 0, seated: true });
      }
      for (let i = 0; i < n(1, 3); i++) k.fileCabinet(outX - outSign * 0.35, r.minZ + 0.7 + i * 0.65, room.side < 0 ? Math.PI / 2 : -Math.PI / 2);
      if (room.main) k.sign('interior.sign.despacho', outX - outSign * 0.02, 2.5, cz, room.side < 0 ? Math.PI / 2 : -Math.PI / 2, 1.8, { bg: '#d8c9a3', fg: '#2b2b2b' });
      k.plant(outX - outSign * 0.6, r.maxZ - 0.6);
      break;
    case 'copa':
      // Bancada no fundo e mesinha com cadeiras (o cafezinho é sagrado).
      k.box(0.6, 0.95, 3.2, m.woodLight, outX - outSign * 0.35, 0.475, cz);
      k.desk(cx - outSign * 0.6, cz, 1.4, 1.4, false);
      k.chairRow(cx - outSign * 0.6, cz - 1.3, 2, true, -1);
      k.plant(outX - outSign * 0.6, r.minZ + 0.6);
      break;
    case 'redacao':
      // Bancadas compartilhadas com monitores; o corredor até a janela fica livre.
      for (const z of [cz - 1.25, cz + 1.25]) {
        k.desk(cx, z, 3.2, 0.75);
        for (const x of [cx - 0.85, cx + 0.85]) {
          k.box(0.48, 0.3, 0.08, m.counterTop, x, 0.94, z, { collide: false });
        }
      }
      break;
    case 'salaHotel':
      k.chairRow(cx, cz + 1.2, 4, true, -1);
      k.desk(cx, cz, 2.2, 0.65, false);
      k.plant(outX - outSign * 0.6, r.maxZ - 0.6);
      break;
    case 'cartorio':
      for (let i = 0; i < n(4, 2); i++) k.fileCabinet(outX - outSign * 0.35, r.minZ + 0.55 + i * 0.65, room.side < 0 ? Math.PI / 2 : -Math.PI / 2);
      for (let i = 0; i < n(2, 2); i++) k.fileCabinet(cx + outSign * 0.5, r.minZ + 0.55 + i * 0.65, room.side < 0 ? Math.PI / 2 : -Math.PI / 2);
      k.desk(cx - outSign * 1.4, r.maxZ - 0.8, 1.6, 0.8);
      break;
  }
}

/** Monta um andar de bolso a partir da planta modular da seed do prédio. */
function buildPocketFloor(building: MissionBuildingDef, floor: PocketFloorDef, below: PocketFloorDef | undefined, above: PocketFloorDef | undefined, mats: InteriorMaterials): SpaceBuild {
  const k = new RoomKit(mats);
  const plan = planFloor(floor.seed, building.kind, floor.level);
  const corr = { ...plan.corridor, maxZ: plan.hall.minZ };

  // Corredor com a porta de cada sala; a boca para o saguão é a parede do próprio saguão.
  k.room(corr, H, {
    skip: ['maxZ'],
    openings: plan.rooms.map((r) => ({ side: r.side < 0 ? ('minX' as const) : ('maxX' as const), at: r.doorAt, width: 1.2, height: 2.2 })),
  });
  // Saguão do elevador (largura toda), com a boca do corredor.
  k.room(plan.hall, H, { openings: [{ side: 'minZ', at: 0, width: 4, height: H - 0.1 }] });
  // Salas: a parede do corredor é a do corredor (skip no lado dele).
  for (const r of plan.rooms) {
    k.room(r.rect, H, { floor: (r.type === 'gabinete' || r.type === 'salaHotel') ? mats.carpet : undefined, skip: [r.side < 0 ? 'maxX' : 'minX'] });
  }

  k.ceilingLights(corr, H, 2.4);
  k.ceilingLights(plan.hall, H, 3);
  for (const r of plan.rooms) k.ceilingLights(r.rect, H, 4);
  k.light(0, H - 0.5, plan.hall.minZ + 2, 8, 16);
  k.light(0, H - 0.5, (corr.minZ + corr.maxZ) / 2, 6, 12);
  k.light(0, H - 0.5, corr.minZ + 2, 6, 12);

  // Elevadores no fundo do saguão (o do meio é o que funciona; os vizinhos são cenário).
  k.elevatorDoor(plan.elevator.x - 4, plan.hall.maxZ, Math.PI);
  k.elevatorDoor(plan.elevator.x, plan.hall.maxZ, Math.PI);
  k.elevatorDoor(plan.elevator.x + 4, plan.hall.maxZ, Math.PI);
  const floorKey: StringKey = floor.level >= 3 ? 'interior.sign.andar3' : 'interior.sign.andar2';
  k.sign(floorKey, 0, 2.85, plan.hall.maxZ - 0.02, Math.PI, 1.8);
  k.signText(t(building.nameKey).toUpperCase(), -6, 2.6, plan.hall.maxZ - 0.02, Math.PI, 3.2);
  k.marker(plan.elevator.x, plan.hall.maxZ - 1, 1.0);
  k.chairRow(-6.5, plan.hall.minZ + 0.8, 4, true, -1);
  k.plant(9.2, plan.hall.maxZ - 0.7);
  k.plant(-9.2, plan.hall.maxZ - 0.7);
  k.sign('interior.sign.silencio', 0, 2.3, corr.minZ + 0.02, 0, 1.8, { sub: 'interior.sign.silencioSub' });

  // Plaqueta numerada ao lado de cada porta, do lado do corredor, e a mobília do módulo.
  const staffed = new Set<string>();
  for (const r of plan.rooms) {
    const wallX = r.side < 0 ? corr.minX + 0.02 : corr.maxX - 0.02;
    k.signText(`${r.plate}`, wallX, 1.8, r.doorAt - 1.1, r.side < 0 ? Math.PI / 2 : -Math.PI / 2, 0.55, {
      sub: t(MODULE_KEYS[r.type]),
      bg: '#d8c9a3',
      fg: '#2b2b2b',
    });
    furnish(k, r, staffed);
  }
  // Segurança de plantão no saguão do elevador, olhando para o corredor (I3).
  k.npcSpots.push({ role: 'seguranca', x: plan.elevator.x + 3.4, y: 0, z: plan.hall.maxZ - 1.3, yaw: Math.PI, seated: false });
  k.finish();

  const portals: PortalSpec[] = [
    below
      ? { x: plan.elevator.x, y: 0, z: plan.hall.maxZ - 1, radius: 1.5, promptKey: 'interior.prompt.down2', to: { kind: 'space', space: below.space, spawn: 'elevador' } }
      : { x: plan.elevator.x, y: 0, z: plan.hall.maxZ - 1, radius: 1.5, promptKey: 'interior.prompt.down', to: { kind: 'city', door: building.doorId } },
  ];
  if (above) {
    k.marker(plan.elevator.x - 4, plan.hall.maxZ - 1, 1.0);
    // Segundo elevador do saguão sobe mais um andar (marcador no da esquerda).
    portals.push({ x: plan.elevator.x - 4, y: 0, z: plan.hall.maxZ - 1, radius: 1.5, promptKey: 'interior.prompt.up3', to: { kind: 'space', space: above.space, spawn: 'elevador' } });
  }

  return {
    root: k.root,
    boxes: k.boxes,
    floors: k.floors,
    cameraMeshes: k.cameraMeshes,
    spawns: { elevador: { x: plan.spawn.x, y: 0, z: plan.spawn.z, yaw: plan.spawn.yaw } },
    portals,
    npcs: k.npcSpots,
    seats: k.seatSpots,
  };
}

/** Slots sequenciais na ordem do registro (anexo-2 mantém o slot 1 da I1; o 0 era o térreo de bolso, aposentado). */
export const SPACES = (() => {
  const out = new Map<string, SpaceDef>();
  let slot = 1;
  for (const building of Object.values(MISSION_BUILDINGS)) {
    building.floors.forEach((floor, i) => {
      const below = building.floors[i - 1];
      const above = building.floors[i + 1];
      out.set(floor.space, { id: floor.space, slot: slot++, build: (mats) => buildPocketFloor(building, floor, below, above, mats) });
    });
  }
  return out;
})();
