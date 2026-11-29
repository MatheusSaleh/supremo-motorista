// Espaços (andares) jogáveis. Cada um tem um "slot" fixo, que define onde ele fica no bolso fora do mapa:
// a mesma coordenada para todos os jogadores (multiplayer, fase I6). Textos em src/data/i18n (interiors).
//
// I1: o Anexo de Protocolo do Tribunal (fictício), com térreo e 2º andar, para testar portas, elevador,
// câmera e iluminação. Na I2 o térreo passa a ser contínuo (no próprio prédio) e entram mais tipos.
import { RoomKit, type InteriorMaterials, type SpaceBuild } from './kit';

export interface SpaceDef {
  slot: number;
  build: (mats: InteriorMaterials) => SpaceBuild;
}

const H = 3.8; // pé-direito

/** Térreo do Anexo: saguão de protocolo com balcão, senhas, cadeiras de espera e elevadores. */
function anexoTerreo(mats: InteriorMaterials): SpaceBuild {
  const k = new RoomKit(mats);
  const m = mats;
  const r = { minX: -8, maxX: 8, minZ: -6, maxZ: 6 };
  k.room(r, H, { openings: [{ side: 'maxZ', at: 0, width: 2.2, height: 2.7 }] });
  k.ceilingLights(r, H);
  k.light(-4, H - 0.5, 0);
  k.light(4, H - 0.5, 0);

  // Porta de vidro da rua (fechada; o E leva de volta para fora).
  k.box(2.2, 2.7, 0.08, m.doorGlass, 0, 1.35, r.maxZ + 0.1);
  k.box(0.08, 2.7, 0.12, m.darkMetal, 0, 1.35, r.maxZ + 0.04, { collide: false });
  k.sign('interior.sign.anexo', 0, 3.2, r.maxZ - 0.02, Math.PI, 3.4, { sub: 'interior.sign.anexoSub' });

  // Balcão de protocolo (à direita de quem entra) com três guichês.
  k.box(5, 1.1, 0.7, m.wood, 4.5, 0.55, -1.5);
  k.box(5.2, 0.05, 0.9, m.counterTop, 4.5, 1.12, -1.5, { collide: false });
  for (let i = 0; i < 3; i++) k.box(0.05, 0.6, 0.6, m.doorGlass, 2.4 + i * 1.65, 1.45, -1.5, { collide: false, camera: false });
  k.sign('interior.sign.protocolo', 4.5, 3.0, r.minZ + 0.02, 0, 3, { sub: 'interior.sign.protocoloSub' });
  // Painel de senha (sempre chamando outro número).
  k.sign('interior.sign.senha', 4.5, 2.25, r.minZ + 0.02, 0, 1.6, { bg: '#111111', fg: '#ff4d3d', sub: 'interior.sign.guiche' });
  k.desk(4.5, -4.2, 3, 0.8);
  k.fileCabinet(7.3, -5.4, 0);
  k.fileCabinet(6.6, -5.4, 0);

  // Espera: duas fileiras de cadeiras viradas para o painel de senha.
  k.chairRow(-3.2, 0.2, 6, true, -1);
  k.chairRow(-3.2, 2.2, 6, true, -1);
  k.sign('interior.sign.aguarde', -7.98, 2.4, 1.2, Math.PI / 2, 2.6);

  // Elevadores ao fundo (à esquerda de quem entra).
  k.elevatorDoor(-4.4, r.minZ, 0);
  k.elevatorDoor(-2.2, r.minZ, 0);
  k.sign('interior.sign.elevadores', -3.3, 3.05, r.minZ + 0.02, 0, 2);
  k.marker(-3.3, -4.9, 1.1);
  k.marker(0, 4.9, 1.1);

  // Janelas e plantas.
  for (const z of [-3, 0, 3]) k.window('maxX', r.maxX, z, 1.8, 1.9, 1.4);
  for (const z of [-3, 3]) k.window('minX', r.minX, z, 1.8, 1.9, 1.4);
  k.plant(-7.3, 5.3);
  k.plant(7.3, 5.3);
  k.plant(-7.3, -5.3);

  return {
    root: k.root,
    boxes: k.boxes,
    cameraMeshes: k.cameraMeshes,
    spawns: {
      entrada: { x: 0, y: 0, z: 4.6, yaw: Math.PI },
      elevador: { x: -3.3, y: 0, z: -4.4, yaw: 0 },
    },
    portals: [
      { x: 0, y: 0, z: 4.9, radius: 1.4, promptKey: 'interior.prompt.street', to: { kind: 'city', door: 'tribunal-anexo' } },
      { x: -3.3, y: 0, z: -4.9, radius: 1.5, promptKey: 'interior.prompt.up', to: { kind: 'space', space: 'anexo-2', spawn: 'elevador' } },
    ],
  };
}

/** 2º andar do Anexo: corredor estreito com gabinetes e uma sala de despacho. */
function anexoSegundo(mats: InteriorMaterials): SpaceBuild {
  const k = new RoomKit(mats);
  const m = mats;
  const corr = { minX: -1.4, maxX: 1.4, minZ: -14, maxZ: 3 };
  const office = { minX: 1.6, maxX: 9.6, minZ: -11, maxZ: -3 };
  // A parede entre os dois fica só no corredor (com a porta da sala); a sala não repete a parede.
  k.room(corr, H - 0.6, { openings: [{ side: 'maxX', at: -7, width: 1.2, height: 2.2 }] });
  k.room(office, H - 0.6, { floor: m.carpet, skip: ['minX'] });
  k.ceilingLights(corr, H - 0.6, 2.4);
  k.ceilingLights(office, H - 0.6, 3);
  k.light(0, H - 1.1, -4, 6, 10);
  k.light(0, H - 1.1, -11, 6, 10);
  k.light(5.6, H - 1.1, -7, 8, 12);

  // Elevador no fim do corredor.
  k.elevatorDoor(0, corr.maxZ, Math.PI);
  k.sign('interior.sign.andar2', 0, 2.85, corr.maxZ - 0.02, Math.PI, 1.6);
  k.marker(0, 1.9, 1.0);

  // Gabinetes (portas fechadas) ao longo do corredor.
  k.officeDoor(corr.minX, -2, Math.PI / 2, 'interior.plate.201');
  k.officeDoor(corr.minX, -6, Math.PI / 2, 'interior.plate.203');
  k.officeDoor(corr.minX, -10, Math.PI / 2, 'interior.plate.205');
  k.officeDoor(corr.maxX, -1.5, -Math.PI / 2, 'interior.plate.202');
  k.officeDoor(corr.maxX, -12.5, -Math.PI / 2, 'interior.plate.206');
  k.sign('interior.sign.despacho', corr.maxX - 0.02, 2.55, -7, -Math.PI / 2, 1.4, { bg: '#d8c9a3', fg: '#2b2b2b' });
  k.plant(-0.9, -13.4);
  k.sign('interior.sign.silencio', 0, 2.3, corr.minZ + 0.02, 0, 1.8, { sub: 'interior.sign.silencioSub' });

  // Sala de despacho: mesa cheia de papel, arquivos e janelas.
  k.desk(6.4, -7, 2.2, 1);
  k.box(0.6, 1.0, 0.6, m.chair, 6.4, 0.5, -8.0);
  for (let i = 0; i < 4; i++) k.fileCabinet(3 + i * 0.6, office.minZ + 0.35, 0);
  k.chairRow(3.2, -4, 2, true, -1);
  for (const z of [-9, -5]) k.window('maxX', office.maxX, z, 2.4, 1.9, 1.5);
  k.plant(9, -3.6);

  return {
    root: k.root,
    boxes: k.boxes,
    cameraMeshes: k.cameraMeshes,
    spawns: { elevador: { x: 0, y: 0, z: 1.4, yaw: Math.PI } },
    portals: [{ x: 0, y: 0, z: 1.9, radius: 1.3, promptKey: 'interior.prompt.down', to: { kind: 'space', space: 'anexo-terreo', spawn: 'elevador' } }],
  };
}

export const SPACES: Record<string, SpaceDef> = {
  'anexo-terreo': { slot: 0, build: anexoTerreo },
  'anexo-2': { slot: 1, build: anexoSegundo },
};
