// Valida docs/catalogo-studio.json (S02, #125): ids únicos, campos obrigatórios, referências de
// voz/malha e existência de todo caminho de arquivo/pasta citado — para o catálogo versionado não
// apodrecer em silêncio quando o jogo muda. Uso: `node scripts/validar-catalogo-studio.mjs`.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cat = JSON.parse(readFileSync(join(root, 'docs/catalogo-studio.json'), 'utf8'));
const erros = [];
const ok = (cond, msg) => { if (!cond) erros.push(msg); };
const existe = (p, onde) => ok(typeof p === 'string' && existsSync(join(root, p)), `${onde}: caminho inexistente: ${p}`);

ok(cat.$schema === 'catalogo-studio/v1', `$schema inesperado: ${cat.$schema}`);
ok(typeof cat.versao === 'string' && cat.versao.length > 0, 'versao ausente');
existe(cat.biblia, 'biblia');
existe(cat.creditos, 'creditos');

const ids = new Set();
for (const p of cat.personagens ?? []) {
  ok(p.id && !ids.has(p.id), `personagem com id ausente/duplicado: ${p.id}`);
  ids.add(p.id);
  ok(p.nome && p.arquetipo, `personagem ${p.id}: nome/arquetipo ausentes`);
  if (p.malha) existe(p.malha, `personagem ${p.id}.malha`);
  for (const f of p.fonteCodigo ?? []) existe(f, `personagem ${p.id}.fonteCodigo`);
}

const vozIds = new Set((cat.vozes ?? []).map((v) => v.id));
ok(vozIds.size === (cat.vozes ?? []).length, 'vozes com id duplicado');
for (const p of cat.personagens ?? []) {
  if (p.voz) ok(vozIds.has(p.voz), `personagem ${p.id}: voz '${p.voz}' sem ficha em vozes`);
}

for (const m of cat.malhas ?? []) {
  existe(m.arquivo, `malha ${m.id}`);
  ok(m.licencaMalha && m.clips?.length > 0, `malha ${m.id}: licencaMalha/clips ausentes`);
}
for (const v of cat.veiculos ?? []) {
  ok(v.id && v.nome && v.licenca, `veiculo incompleto: ${JSON.stringify(v)}`);
  for (const f of v.fonteCodigo ?? []) existe(f, `veiculo ${v.id}.fonteCodigo`);
}
for (const f of cat.cenarios?.soCenario?.fonteCodigo ?? []) existe(f, 'cenarios.soCenario');
for (const f of cat.cenarios?.fonteCodigo ?? []) existe(f, 'cenarios.fonteCodigo');
for (const m of cat.audio?.musica ?? []) { existe(m.arquivo, 'audio.musica'); ok(m.licenca, `musica sem licenca: ${m.arquivo}`); }
for (const pasta of cat.audio?.pastas ?? []) existe(pasta, 'audio.pastas');
for (const f of cat.formatos?.fonteCodigo ?? []) existe(f, 'formatos.fonteCodigo');

if (erros.length > 0) {
  console.error(`catalogo-studio.json INVÁLIDO (${erros.length} erro(s)):`);
  for (const e of erros) console.error(` - ${e}`);
  process.exit(1);
}
console.log(`catalogo-studio.json OK: ${cat.personagens.length} personagens, ${cat.vozes.length} vozes, ${cat.malhas.length} malhas, ${cat.veiculos.length} veículos (versao ${cat.versao}).`);
