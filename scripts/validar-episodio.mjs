// Valida um episódio do Supremo Studio contra o contrato episode-v1.
// Uso: node scripts/validar-episodio.mjs public/studio/episodes/piloto-arena.json
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Informe o arquivo JSON do episódio.');
  process.exit(1);
}

const CAST = new Set(['josue', 'caixeta', 'tiburcio', 'clotilde', 'anselmo', 'dulce', 'euclides']);
const ACTIONS = new Set(['idle', 'walk', 'run', 'wave', 'sit', 'jump']);
const LOCATIONS = new Set(['arena']);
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
if (episode.audio?.music) ok(String(episode.audio.music).startsWith('audio/'), 'audio.music fora de audio/');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Episódio válido: ${episode.id} (${episode.duration}s, ${episode.actors.length} atores)`);
