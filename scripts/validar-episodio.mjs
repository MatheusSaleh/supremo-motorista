// Valida um episódio do Supremo Studio contra o contrato episode-v1.
// Uso: node scripts/validar-episodio.mjs public/studio/episodes/piloto-arena.json
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const audioPath = (value) => typeof value === 'string' && value.startsWith('audio/') && !value.includes('..') && !value.includes('\\');

const file = process.argv[2];
if (!file) {
  console.error('Informe o arquivo JSON do episódio.');
  process.exit(1);
}

const CAST = new Set(['josue', 'caixeta', 'tiburcio', 'clotilde', 'anselmo', 'dulce', 'euclides', 'atendimento.protocolista', 'atendimento.secretaria']);
const ACTIONS = new Set(['idle', 'walk', 'run', 'wave', 'sit', 'jump']);
const LOCATIONS = new Set(['arena', 'banco', 'reparticao', 'jornal', 'tesourinha']);
const VEHICLES = new Set(['fusao', 'lexo', 'equinocio', 'corolinha', 'sw4']);
const errors = [];
const ok = (cond, msg) => { if (!cond) errors.push(msg); };
const point = (value) => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n));

const episode = JSON.parse(readFileSync(file, 'utf8'));
ok(episode.schema === 'supremo-studio/episode-v1', 'schema inválido');
ok(typeof episode.id === 'string' && /^[a-z0-9-]+$/.test(episode.id), 'id inválido');
ok(episode.kind === 'short' || episode.kind === 'long', 'kind inválido');
ok(typeof episode.title === 'string' && episode.title.trim(), 'title ausente');
ok(typeof episode.duration === 'number' && episode.duration >= 1, 'duration inválida');
ok(LOCATIONS.has(episode.location), `location desconhecida: ${episode.location}`);
if (episode.weather !== undefined) ok(['dia', 'noite', 'chuva'].includes(episode.weather), `weather desconhecido: ${episode.weather}`);
ok(Array.isArray(episode.actors) && episode.actors.length > 0, 'actors ausente');

for (const actor of episode.actors ?? []) {
  ok(CAST.has(actor.character), `personagem fora do catálogo: ${actor.character}`);
  ok(Array.isArray(actor.marks) && actor.marks[0]?.t === 0 && point(actor.marks[0]?.at), `${actor.id}: primeira marcação precisa de t=0 e at`);
  for (const mark of actor.marks ?? []) {
    ok(ACTIONS.has(mark.action), `${actor.id}: ação inválida ${mark.action}`);
    if (mark.action === 'walk' || mark.action === 'run') ok(point(mark.to), `${actor.id}: walk/run pedem to`);
  }
}
for (const vehicle of episode.vehicles ?? []) ok(VEHICLES.has(vehicle.id), `veículo inválido: ${vehicle.id}`);
for (const format of ['vertical', 'horizontal']) {
  const track = episode.cameras?.[format];
  ok(Array.isArray(track) && track[0]?.time === 0, `cameras.${format}: falta keyframe em 0 s`);
}
if (episode.audio?.music) {
  ok(audioPath(episode.audio.music), 'audio.music fora de audio/');
  ok(existsSync(join(root, 'public', episode.audio.music)), `audio.music inexistente: ${episode.audio.music}`);
}
for (const [index, effect] of (episode.audio?.effects ?? []).entries()) {
  ok(typeof effect.t === 'number' && audioPath(effect.src), `audio.effects[${index}] inválido`);
  ok(existsSync(join(root, 'public', effect.src)), `audio.effects[${index}] inexistente: ${effect.src}`);
}
for (const [index, bed] of (episode.audio?.ambience ?? []).entries()) {
  ok(typeof bed.t === 'number' && typeof bed.end === 'number' && bed.end > bed.t && audioPath(bed.src), `audio.ambience[${index}] inválido`);
  ok(existsSync(join(root, 'public', bed.src)), `audio.ambience[${index}] inexistente: ${bed.src}`);
}
for (const [index, card] of (episode.cards ?? []).entries()) {
  ok(card.kind === 'gazeta' || card.kind === 'nota', `cards[${index}]: tipo inválido`);
  ok(typeof card.text === 'string' && card.text.trim(), `cards[${index}]: texto ausente`);
  ok(typeof card.t === 'number' && typeof card.end === 'number' && card.end > card.t && card.end <= episode.duration, `cards[${index}]: tempo inválido`);
}
for (const [index, cue] of (episode.dialogue ?? []).entries()) {
  ok(typeof cue.t === 'number' && typeof cue.end === 'number' && cue.end > cue.t, `dialogue[${index}]: tempos inválidos`);
  ok(cue.end <= episode.duration, `dialogue[${index}]: fala passa da duração`);
  if (cue.voice !== undefined) {
    ok(audioPath(cue.voice), `dialogue[${index}].voice fora de audio/`);
    ok(existsSync(join(root, 'public', cue.voice)), `dialogue[${index}].voice inexistente: ${cue.voice}`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Episódio válido: ${episode.id} (${episode.duration}s, ${episode.actors.length} atores)`);
