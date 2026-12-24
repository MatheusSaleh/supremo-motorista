// Confere um episódio do Studio contra as regras de retenção do canal.
// Uso: node scripts/conferir-episodio.mjs public/studio/episodes/tesourinha-fila.json
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Informe o arquivo JSON do episódio.');
  process.exit(1);
}

const episode = JSON.parse(readFileSync(file, 'utf8'));
const errors = [];
const warnings = [];
const dialogue = [...(episode.dialogue ?? [])].sort((a, b) => a.t - b.t);
const cameras = episode.cameras?.vertical ?? [];

if (episode.kind === 'short' && (episode.duration < 40 || episode.duration > 90)) {
  warnings.push(`Short com ${episode.duration}s: a faixa editorial é 40 a 90 s.`);
}
if (!dialogue.length) errors.push('O episódio não tem fala.');
else if (dialogue[0].t > 1) errors.push(`A primeira fala começa em ${dialogue[0].t}s. Fala e imagem precisam começar juntas, até 1 s.`);

for (const [index, cue] of dialogue.entries()) {
  if (!cue.voice) warnings.push(`dialogue[${index}] está sem arquivo de voz.`);
  const next = dialogue[index + 1];
  if (next && next.t - cue.end > 0.8) warnings.push(`Silêncio de ${(next.t - cue.end).toFixed(2)}s depois de "${cue.text}".`);
}

for (let i = 1; i < cameras.length; i++) {
  const gap = cameras[i].time - cameras[i - 1].time;
  if (gap > 4.2) warnings.push(`A câmera vertical fica ${gap.toFixed(1)}s sem corte, a partir de ${cameras[i - 1].time}s.`);
}
if (cameras.length < 4) errors.push('A faixa vertical precisa de cortes: menos de 4 câmeras não segura o Short.');

const moving = (episode.vehicles ?? []).some((vehicle) => vehicle.marks?.some((mark) => mark.to));
const acting = (episode.actors ?? []).some((actor) => actor.marks?.some((mark) => mark.action !== 'idle' && mark.action !== 'sit'));
if (!moving && !acting) errors.push('Nada se mexe no episódio: carro parado e personagem sem ação.');

if (!(episode.audio?.effects ?? []).length) warnings.push('Nenhum efeito sonoro. Cada ação visível pede o som dela.');

if (errors.length) {
  console.error(errors.join('\n'));
  if (warnings.length) console.error(warnings.join('\n'));
  process.exit(1);
}
if (warnings.length) console.log(warnings.join('\n'));
console.log(`Conferência ok: ${episode.id}`);
