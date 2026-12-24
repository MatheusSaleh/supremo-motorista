import type { CameraKeyframe, Point } from './CinematicCamera';

export type { Point };
import { ACTIONS, CAST_IDS, LOCATIONS, VEHICLES, type Action, type LocationId, type VehicleId } from './cast';
import type { Format } from './composition';

export const EPISODE_SCHEMA = 'supremo-studio/episode-v1';

export interface ActorMark {
  t: number;
  action: Action;
  at?: Point;
  to?: Point;
  yaw?: number;
}

export interface EpisodeActor {
  id: string;
  character: string;
  marks: ActorMark[];
}

export interface VehicleMark {
  t: number;
  at: Point;
  yaw: number;
  to?: Point;
}

export interface EpisodeVehicle {
  id: VehicleId;
  marks: VehicleMark[];
}

export interface DialogueCue {
  t: number;
  end: number;
  speaker: string;
  text: string;
  voice?: string;
}

const isAudioPath = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('audio/') && !value.includes('..') && !value.includes('\\');

export interface EpisodeEffect {
  t: number;
  src: string;
  volume?: number;
}

export interface EpisodeAmbience {
  t: number;
  end: number;
  src: string;
  volume?: number;
}

export interface EpisodeAudio {
  music?: string;
  volume?: number;
  effects?: EpisodeEffect[];
  ambience?: EpisodeAmbience[];
}

export interface EpisodeCard {
  t: number;
  end: number;
  kind: 'gazeta' | 'nota';
  title?: string;
  text: string;
}

export const WEATHERS = ['dia', 'noite', 'chuva'] as const;
export type WeatherId = (typeof WEATHERS)[number];

export interface Episode {
  schema: typeof EPISODE_SCHEMA;
  id: string;
  kind: 'short' | 'long';
  title: string;
  duration: number;
  location: LocationId;
  weather: WeatherId;
  actors: EpisodeActor[];
  vehicles: EpisodeVehicle[];
  cameras: Record<Format, CameraKeyframe[]>;
  dialogue: DialogueCue[];
  cards: EpisodeCard[];
  audio?: EpisodeAudio;
}

export class EpisodeError extends Error {
  constructor(readonly issues: string[]) {
    super(issues.join(' '));
  }
}

const isPoint = (value: unknown): value is Point =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function cameraTrack(value: unknown, duration: number, label: string, issues: string[]): CameraKeyframe[] {
  if (!Array.isArray(value) || value.length === 0) {
    issues.push(`${label}: precisa de ao menos um keyframe.`);
    return [];
  }
  const keys: CameraKeyframe[] = [];
  for (const [index, item] of value.entries()) {
    if (!isRecord(item) || typeof item.time !== 'number' || !isPoint(item.position) || !isPoint(item.target) || typeof item.fov !== 'number') {
      issues.push(`${label}[${index}]: keyframe incompleto.`);
      continue;
    }
    if (item.time < 0 || item.time > duration) issues.push(`${label}[${index}]: tempo fora do episódio.`);
    if (item.fov < 15 || item.fov > 105) issues.push(`${label}[${index}]: FOV fora de 15–105.`);
    keys.push({
      time: item.time,
      position: item.position,
      target: item.target,
      fov: item.fov,
      cockpit: Boolean(item.cockpit),
      transition: item.transition === 'cut' ? 'cut' : 'smooth',
    });
  }
  keys.sort((a, b) => a.time - b.time);
  if (keys[0] && keys[0].time !== 0) issues.push(`${label}: o primeiro keyframe precisa estar em 0 s.`);
  return keys;
}

export function validateEpisode(raw: unknown): Episode {
  const issues: string[] = [];
  if (!isRecord(raw)) throw new EpisodeError(['O episódio precisa ser um objeto JSON.']);
  if (raw.schema !== EPISODE_SCHEMA) issues.push(`schema precisa ser ${EPISODE_SCHEMA}.`);
  if (typeof raw.id !== 'string' || !/^[a-z0-9-]+$/.test(raw.id)) issues.push('id inválido: use minúsculas, números e hífen.');
  if (raw.kind !== 'short' && raw.kind !== 'long') issues.push('kind precisa ser short ou long.');
  if (typeof raw.title !== 'string' || !raw.title.trim()) issues.push('title ausente.');
  if (typeof raw.duration !== 'number' || raw.duration < 1 || raw.duration > 18 * 60) issues.push('duration precisa ficar entre 1 s e 18 min.');
  if (!LOCATIONS.includes(raw.location as LocationId)) issues.push(`location desconhecida: ${String(raw.location)}.`);
  if (raw.weather !== undefined && !WEATHERS.includes(raw.weather as WeatherId)) issues.push(`weather desconhecido: ${String(raw.weather)}.`);

  const duration = typeof raw.duration === 'number' ? raw.duration : 0;
  const actors: EpisodeActor[] = [];
  if (!Array.isArray(raw.actors) || raw.actors.length === 0) issues.push('actors: informe ao menos um personagem.');
  else {
    const seen = new Set<string>();
    for (const [index, item] of raw.actors.entries()) {
      if (!isRecord(item) || typeof item.id !== 'string' || typeof item.character !== 'string' || !Array.isArray(item.marks)) {
        issues.push(`actors[${index}]: ator incompleto.`);
        continue;
      }
      if (seen.has(item.id)) issues.push(`actors[${index}]: id repetido ${item.id}.`);
      seen.add(item.id);
      if (!CAST_IDS.includes(item.character)) issues.push(`actors[${index}]: personagem fora do catálogo (${item.character}).`);
      const marks: ActorMark[] = [];
      for (const [markIndex, mark] of item.marks.entries()) {
        if (!isRecord(mark) || typeof mark.t !== 'number' || !ACTIONS.includes(mark.action as Action)) {
          issues.push(`actors[${index}].marks[${markIndex}]: marcação inválida.`);
          continue;
        }
        if (mark.t < 0 || mark.t > duration) issues.push(`actors[${index}].marks[${markIndex}]: tempo fora do episódio.`);
        if (mark.at !== undefined && !isPoint(mark.at)) issues.push(`actors[${index}].marks[${markIndex}]: at inválido.`);
        if (mark.to !== undefined && !isPoint(mark.to)) issues.push(`actors[${index}].marks[${markIndex}]: to inválido.`);
        if ((mark.action === 'walk' || mark.action === 'run') && !isPoint(mark.to)) {
          issues.push(`actors[${index}].marks[${markIndex}]: walk/run pedem o ponto to.`);
        }
        marks.push({
          t: mark.t,
          action: mark.action as Action,
          at: isPoint(mark.at) ? mark.at : undefined,
          to: isPoint(mark.to) ? mark.to : undefined,
          yaw: typeof mark.yaw === 'number' ? mark.yaw : undefined,
        });
      }
      marks.sort((a, b) => a.t - b.t);
      if (!marks[0] || marks[0].t !== 0 || !marks[0].at) issues.push(`actors[${index}]: a primeira marcação precisa estar em 0 s com at.`);
      actors.push({ id: item.id, character: item.character, marks });
    }
  }

  const vehicles: EpisodeVehicle[] = [];
  if (raw.vehicles !== undefined) {
    if (!Array.isArray(raw.vehicles)) issues.push('vehicles precisa ser uma lista.');
    else for (const [index, item] of raw.vehicles.entries()) {
      if (!isRecord(item) || !VEHICLES.includes(item.id as VehicleId) || !Array.isArray(item.marks) || item.marks.length === 0) {
        issues.push(`vehicles[${index}]: veículo inválido.`);
        continue;
      }
      const marks: VehicleMark[] = [];
      for (const [markIndex, mark] of item.marks.entries()) {
        if (!isRecord(mark) || typeof mark.t !== 'number' || !isPoint(mark.at) || typeof mark.yaw !== 'number') {
          issues.push(`vehicles[${index}].marks[${markIndex}]: marcação inválida.`);
          continue;
        }
        marks.push({ t: mark.t, at: mark.at, yaw: mark.yaw, to: isPoint(mark.to) ? mark.to : undefined });
      }
      marks.sort((a, b) => a.t - b.t);
      vehicles.push({ id: item.id as VehicleId, marks });
    }
  }

  const cameras = isRecord(raw.cameras) ? {
    vertical: cameraTrack(raw.cameras.vertical, duration, 'cameras.vertical', issues),
    horizontal: cameraTrack(raw.cameras.horizontal, duration, 'cameras.horizontal', issues),
  } : (issues.push('cameras: faltam as faixas vertical e horizontal.'), { vertical: [], horizontal: [] });

  const dialogue: DialogueCue[] = [];
  if (raw.dialogue !== undefined) {
    if (!Array.isArray(raw.dialogue)) issues.push('dialogue precisa ser uma lista.');
    else for (const [index, item] of raw.dialogue.entries()) {
      if (!isRecord(item) || typeof item.t !== 'number' || typeof item.end !== 'number' || typeof item.speaker !== 'string' || typeof item.text !== 'string') {
        issues.push(`dialogue[${index}]: fala incompleta.`);
        continue;
      }
      if (item.end <= item.t) issues.push(`dialogue[${index}]: end precisa ser depois de t.`);
      if (item.t < 0 || item.end > duration) issues.push(`dialogue[${index}]: fala fora da duração do episódio.`);
      if (item.voice !== undefined && !isAudioPath(item.voice)) {
        issues.push(`dialogue[${index}]: voice precisa ser um caminho dentro de audio/.`);
      }
      dialogue.push({
        t: item.t,
        end: item.end,
        speaker: item.speaker,
        text: item.text,
        voice: isAudioPath(item.voice) ? item.voice : undefined,
      });
    }
  }

  let audio: EpisodeAudio | undefined;
  if (raw.audio !== undefined) {
    if (!isRecord(raw.audio)) issues.push('audio inválido.');
    else {
      if (raw.audio.music !== undefined && !isAudioPath(raw.audio.music)) {
        issues.push('audio.music precisa ser um caminho dentro de audio/.');
      }
      const effects: EpisodeEffect[] = [];
      if (raw.audio.effects !== undefined) {
        if (!Array.isArray(raw.audio.effects)) issues.push('audio.effects precisa ser uma lista.');
        else for (const [index, effect] of raw.audio.effects.entries()) {
          if (!isRecord(effect) || typeof effect.t !== 'number' || !isAudioPath(effect.src)) {
            issues.push(`audio.effects[${index}]: efeito inválido.`);
            continue;
          }
          if (effect.t < 0 || effect.t > duration) issues.push(`audio.effects[${index}]: tempo fora do episódio.`);
          effects.push({
            t: effect.t,
            src: effect.src,
            volume: typeof effect.volume === 'number' ? effect.volume : 0.7,
          });
        }
      }
      const ambience: EpisodeAmbience[] = [];
      if (raw.audio.ambience !== undefined) {
        if (!Array.isArray(raw.audio.ambience)) issues.push('audio.ambience precisa ser uma lista.');
        else for (const [index, bed] of raw.audio.ambience.entries()) {
          if (!isRecord(bed) || typeof bed.t !== 'number' || typeof bed.end !== 'number' || !isAudioPath(bed.src)) {
            issues.push(`audio.ambience[${index}]: ambiente inválido.`);
            continue;
          }
          if (bed.end <= bed.t || bed.t < 0 || bed.end > duration) issues.push(`audio.ambience[${index}]: tempo fora do episódio.`);
          ambience.push({
            t: bed.t,
            end: bed.end,
            src: bed.src,
            volume: typeof bed.volume === 'number' ? bed.volume : 0.14,
          });
        }
      }
      audio = {
        music: typeof raw.audio.music === 'string' ? raw.audio.music : undefined,
        volume: typeof raw.audio.volume === 'number' ? raw.audio.volume : 0.18,
        effects: effects.length ? effects : undefined,
        ambience: ambience.length ? ambience : undefined,
      };
    }
  }

  const cards: EpisodeCard[] = [];
  if (raw.cards !== undefined) {
    if (!Array.isArray(raw.cards)) issues.push('cards precisa ser uma lista.');
    else for (const [index, card] of raw.cards.entries()) {
      if (!isRecord(card) || typeof card.t !== 'number' || typeof card.end !== 'number' || typeof card.text !== 'string' || (card.kind !== 'gazeta' && card.kind !== 'nota')) {
        issues.push(`cards[${index}]: cartela incompleta.`);
        continue;
      }
      if (card.end <= card.t || card.t < 0 || card.end > duration) issues.push(`cards[${index}]: tempo fora do episódio.`);
      cards.push({
        t: card.t,
        end: card.end,
        kind: card.kind,
        title: typeof card.title === 'string' ? card.title : undefined,
        text: card.text,
      });
    }
  }

  if (issues.length) throw new EpisodeError(issues);
  return {
    schema: EPISODE_SCHEMA,
    id: raw.id as string,
    kind: raw.kind as 'short' | 'long',
    title: raw.title as string,
    duration,
    location: raw.location as LocationId,
    weather: WEATHERS.includes(raw.weather as WeatherId) ? raw.weather as WeatherId : 'dia',
    actors,
    vehicles,
    cameras,
    dialogue,
    cards,
    audio,
  };
}

export function cardAt(cards: readonly EpisodeCard[], time: number): EpisodeCard | undefined {
  return cards.find((card) => time >= card.t && time < card.end);
}

export function cueAt(dialogue: readonly DialogueCue[], time: number): DialogueCue | undefined {
  return dialogue.find((cue) => time >= cue.t && time < cue.end);
}

function stamp(seconds: number, msSeparator: ',' | '.'): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const milli = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${msSeparator}${String(milli).padStart(3, '0')}`;
}

export function toSrt(dialogue: readonly DialogueCue[]): string {
  return dialogue.map((cue, index) => `${index + 1}\n${stamp(cue.t, ',')} --> ${stamp(cue.end, ',')}\n${cue.speaker}: ${cue.text}\n`).join('\n');
}

export function toVtt(dialogue: readonly DialogueCue[]): string {
  const cues = dialogue.map((cue, index) => `${index + 1}\n${stamp(cue.t, '.')} --> ${stamp(cue.end, '.')}\n${cue.speaker}: ${cue.text}\n`).join('\n');
  return `WEBVTT\n\n${cues}`;
}
