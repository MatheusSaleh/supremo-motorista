import { persona, type Persona } from '../data/elenco';

export const ACTIONS = ['idle', 'walk', 'run', 'wave', 'sit', 'jump'] as const;
export type Action = (typeof ACTIONS)[number];

export const LOCATIONS = ['arena', 'banco', 'reparticao', 'jornal', 'tesourinha'] as const;
export type LocationId = (typeof LOCATIONS)[number];

export const VEHICLES = ['fusao', 'lexo', 'equinocio', 'corolinha', 'sw4'] as const;
export type VehicleId = (typeof VEHICLES)[number];

export interface CastMember {
  id: string;
  persona: Persona;
}

/** Elenco com corpo, alinhado ao catálogo da S02. Narrador e figurantes não entram na cena. */
export const CAST: readonly CastMember[] = [
  'josue', 'caixeta', 'tiburcio', 'clotilde', 'anselmo', 'dulce', 'euclides', 'atendimento.protocolista', 'atendimento.secretaria',
].map((id) => ({ id, persona: persona(id)! }));

export const CAST_IDS = CAST.map((member) => member.id);

export function castMember(id: string): CastMember | undefined {
  return CAST.find((member) => member.id === id);
}
