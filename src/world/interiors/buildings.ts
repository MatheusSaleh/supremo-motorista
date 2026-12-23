// Prédios de missão (interiores I2, #28): a lista curta e SÓ FICTÍCIA de prédios com saguão contínuo
// na cidade e 1–2 andares de bolso por elevador. Instituições reais continuam só como cenário.
// A cidade (city/praca, city/marcos, city/saguao) lê daqui a porta do elevador; o spaces.ts monta os
// andares a partir das seeds fixas — a mesma seed gera o mesmo andar para todos os jogadores.
import type { StringKey } from '../../core/i18n';
import type { SpaceId } from '../../net/protocol';
import type { BuildingKind } from './floorPlan';

export interface PocketFloorDef {
  /** Id do espaço (world/interiors/spaces). */
  space: Exclude<SpaceId, ''>;
  /** Seed da planta modular (floorPlan). */
  seed: number;
  /** Número do andar (plaquetas e placas). */
  level: number;
}

export interface MissionBuildingDef {
  id: string;
  kind: BuildingKind;
  /** Nome do prédio (aviso do elevador, minimapa). */
  nameKey: StringKey;
  /**
   * Porta do elevador no saguão contínuo (LevelDoor): é o ponto onde o Josué reaparece ao descer e o
   * `anchor` dele enquanto está no bolso — minimapa e corridas apontam para o saguão.
   */
  doorId: string;
  floors: PocketFloorDef[];
}

export const MISSION_BUILDINGS = {
  /** Gabinete do Tribunal: o Anexo de Protocolo da I1, agora com térreo contínuo na Praça. */
  anexo: {
    id: 'anexo',
    kind: 'gabinete',
    nameKey: 'interior.name.anexo',
    doorId: 'tribunal-anexo',
    floors: [{ space: 'anexo-2', seed: 28011, level: 2 }],
  },
  /** Repartição fictícia na Via Sul, entre o INSS (cenário) e o Banco Confiança. */
  reparticao: {
    id: 'reparticao',
    kind: 'reparticao',
    nameKey: 'interior.name.reparticao',
    doorId: 'reparticao-geral',
    floors: [
      { space: 'reparticao-2', seed: 28021, level: 2 },
      { space: 'reparticao-3', seed: 28022, level: 3 },
    ],
  },
  /** Sede do Banco Confiança S.A. (fictício): a torre dourada da Via Sul. */
  banco: {
    id: 'banco',
    kind: 'banco',
    nameKey: 'interior.name.banco',
    doorId: 'banco-confianca',
    floors: [{ space: 'banco-2', seed: 28031, level: 2 }],
  },
  jornal: {
    id: 'jornal',
    kind: 'jornal',
    nameKey: 'interior.name.jornal',
    doorId: 'jornal-do-eixo',
    floors: [{ space: 'jornal-2', seed: 32011, level: 2 }],
  },
  hotel: {
    id: 'hotel',
    kind: 'hotel',
    nameKey: 'interior.name.hotel',
    doorId: 'hotel-ipe-azul',
    floors: [{ space: 'hotel-2', seed: 32021, level: 2 }],
  },
} as const satisfies Record<string, MissionBuildingDef>;

export type MissionBuildingId = keyof typeof MISSION_BUILDINGS;
