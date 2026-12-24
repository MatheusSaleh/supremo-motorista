import type { Look } from '../player/outfit';

export const ACTIONS = ['idle', 'walk', 'run', 'wave', 'sit', 'jump'] as const;
export type Action = (typeof ACTIONS)[number];

export const LOCATIONS = ['arena', 'banco', 'reparticao', 'jornal', 'tesourinha'] as const;
export type LocationId = (typeof LOCATIONS)[number];

export const VEHICLES = ['fusao', 'lexo', 'equinocio', 'corolinha', 'sw4'] as const;
export type VehicleId = (typeof VEHICLES)[number];

export interface CastMember {
  id: string;
  mesh: 'models/characters/executivo.glb' | 'models/characters/passageiro-eric.glb';
  look?: Look;
}

/** Elenco com malha, alinhado ao catálogo da S02. Narrador e figurantes não entram na cena. */
export const CAST: readonly CastMember[] = [
  { id: 'josue', mesh: 'models/characters/executivo.glb' },
  { id: 'caixeta', mesh: 'models/characters/executivo.glb', look: { suit: [1, 1, 1], skin: [1.05, 0.98, 0.92], fabric: 0xe8dcc0 } },
  { id: 'tiburcio', mesh: 'models/characters/executivo.glb', look: { suit: [0.9, 1.15, 2.3], skin: [1, 1, 1] } },
  { id: 'clotilde', mesh: 'models/characters/passageiro-eric.glb', look: { suit: [1.25, 1.25, 1.3], skin: [1.12, 1.05, 1] } },
  { id: 'anselmo', mesh: 'models/characters/passageiro-eric.glb', look: { suit: [1.9, 1.45, 1.05], skin: [0.72, 0.62, 0.56] } },
  { id: 'dulce', mesh: 'models/characters/executivo.glb', look: { suit: [1.3, 1.6, 1.3], skin: [0.85, 0.76, 0.68] } },
  { id: 'euclides', mesh: 'models/characters/passageiro-eric.glb', look: { suit: [2.1, 2.1, 2.2], skin: [1.2, 1.12, 1.06] } },
  { id: 'atendimento.protocolista', mesh: 'models/characters/passageiro-eric.glb', look: { suit: [1.15, 1.2, 1.35], skin: [1.05, 0.96, 0.9] } },
  { id: 'atendimento.secretaria', mesh: 'models/characters/executivo.glb', look: { suit: [1.45, 1.15, 1.05], skin: [0.92, 0.82, 0.74] } },
];

export const CAST_IDS = CAST.map((member) => member.id);

export function castMember(id: string): CastMember | undefined {
  return CAST.find((member) => member.id === id);
}
