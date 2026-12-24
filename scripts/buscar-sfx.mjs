// Procura um som da biblioteca do Studio pela descrição.
// Uso: node scripts/buscar-sfx.mjs "buzina"
//      node scripts/buscar-sfx.mjs --coringas
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(readFileSync(join(root, 'public/audio/studio/biblioteca/catalogo-sfx.json'), 'utf8'));
const query = process.argv.slice(2).join(' ').trim().toLowerCase();
if (!query) {
  console.error('Informe o que procurar, ou --coringas.');
  process.exit(1);
}

const sounds = catalog.sons.filter((sound) => {
  if (sound.origem === 'trilha-do-kit') return false;
  const file = join(root, 'public/audio/studio/biblioteca', sound.arquivo);
  return existsSync(file);
});

const words = query.split(/\s+/).filter(Boolean);
const rank = (sound) => {
  const name = String(sound.nome ?? '').toLowerCase();
  const desc = String(sound.descricao ?? '').toLowerCase();
  if (words.every((word) => name.includes(word))) return 0;
  if (words.every((word) => desc.includes(word))) return 1;
  return 2;
};
const hits = query === '--coringas'
  ? sounds.filter((sound) => sound.coringa)
  : sounds.filter((sound) => {
    const hay = [sound.nome, sound.descricao, ...(sound.tags ?? []), ...(sound.apelidos ?? [])].join(' ').toLowerCase();
    return words.every((word) => hay.includes(word));
  }).sort((a, b) => rank(a) - rank(b));

if (!hits.length) {
  console.log('Nenhum som da biblioteca bate com essa busca.');
  process.exit(0);
}
for (const sound of hits.slice(0, 12)) {
  console.log(`${sound.nome}\taudio/studio/biblioteca/${sound.arquivo}\t${sound.descricao}`);
}
