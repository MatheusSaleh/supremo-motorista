// Teste da Operação Confiança Ilimitada (#83): percorre TODOS os caminhos de src/data/operation.ts.
// Node 24+ roda o TypeScript direto.
//
//   node tools/teste-campanha-confianca.mjs
//
// Cobre: nenhum beco sem saída, os quatro finais alcançáveis a partir dos três finais da primeira campanha,
// missão falhada sem travar a história, escolhas bloqueadas, salvamento em JSON, lugares fictícios,
// equilíbrio das recompensas e textos (todos presentes, sem sobra e sem nome de instituição real).
import { DISPATCH_BUILDINGS } from '../src/data/dispatch.ts';
import { operationPtBR as T } from '../src/data/i18n/pt-BR.operation.ts';
import {
  EVIDENCE, EVIDENCE_TO_REPORT, FAILED, OPERATION_DAYS, OPERATION_MISSIONS,
  availableChoices, currentMission, finalChoices, finishMission, finishOperation, fireFromOperation, operationDay, startOperation,
} from '../src/data/operation.ts';
import { POOLS } from '../src/data/rides.ts';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

// --- Todos os caminhos -------------------------------------------------------------------------
// Dois caminhos com a mesma soma e as mesmas provas têm o mesmo futuro: guardar só um e contar os outros.
const key = (s) => `${s.integrity}|${s.complicity}|${[...s.evidence].sort()}`;
for (const from of ['exemplar', 'socio', 'demitido']) {
  let level = new Map([[from, { s: startOperation(from), n: 1 }]]);
  let stuck = 0;
  let wrongDay = 0;
  for (let i = 0; i < OPERATION_MISSIONS.length; i++) {
    const next = new Map();
    for (const { s, n } of level.values()) {
      if (operationDay(s) !== OPERATION_DAYS.first + i) wrongDay++;
      const ids = [...availableChoices(s).map((c) => c.id), FAILED];
      if (ids.length < 3) stuck++; // sempre ao menos duas escolhas, além da falha
      for (const id of ids) {
        const r = finishMission(s, id);
        if (!r) { stuck++; continue; }
        const k = key(r.state);
        const same = next.get(k);
        if (same) same.n += n;
        else next.set(k, { s: r.state, n });
      }
    }
    level = next;
  }
  const endings = {};
  let paths = 0;
  for (const { s, n } of level.values()) {
    paths += n;
    const options = finalChoices(s);
    if (!options.includes('expediente') || operationDay(s) !== OPERATION_DAYS.last) stuck++;
    for (const c of options) {
      const e = finishOperation(s, c)?.ending;
      if (!e) stuck++;
      endings[e] = (endings[e] ?? 0) + n;
    }
  }
  check(`${from}: nenhum beco sem saída`, stuck === 0 && wrongDay === 0, `${paths.toLocaleString('pt-BR')} caminhos`);
  check(`${from}: chega a integridade, cumplicidade e denúncia`, ['integridade', 'cumplicidade', 'denuncia'].every((e) => endings[e] > 0));
}

// --- Regras ------------------------------------------------------------------------------------
const play = (from, ids) => ids.reduce((s, id) => finishMission(s, id)?.state ?? s, startOperation(from));
{
  const s = play('demitido', Array(9).fill(FAILED));
  check('falhar as nove missões ainda leva a um final', currentMission(s) === null && finishOperation(s, 'expediente')?.ending === 'integridade');
  check('sem provas não há denúncia', finishOperation(s, 'denunciar') === null);
  const half = play('exemplar', ['abrir', 'copia']);
  check('demissão vale em qualquer dia e encerra a história', fireFromOperation(half).ending === 'demissao' && finishMission(fireFromOperation(half), 'escrito') === null);
  check('escolha que não existe é recusada', finishMission(half, 'entregar') === null);
  const noKey = play('exemplar', ['abrir', 'copia', 'escrito', 'guardar', 'comanda', 'lugar', 'emenda', 'protocolar']);
  const withKey = play('exemplar', ['abrir', 'copia', 'escrito', 'guardar', 'comanda', 'recibo', 'emenda', 'protocolar']);
  check('o cofre só abre com a chave', finishMission(noKey, 'cofre') === null && finishMission(withKey, 'cofre') !== null);
  const all = finishMission(withKey, 'cofre').state;
  check('dá para reunir as sete provas', all.evidence.length === EVIDENCE.length && finalChoices(all).includes('denunciar'));
  check(`${EVIDENCE_TO_REPORT} provas bastam`, finalChoices(play('demitido', ['abrir', 'copia', 'apagar', 'guardar', 'comanda', 'lugar', 'ler', 'protocolar', 'neide'])).includes('denunciar'));
  const saved = JSON.parse(JSON.stringify(half));
  check('sobrevive ao salvamento em JSON', JSON.stringify(finishMission(saved, 'escrito')) === JSON.stringify(finishMission(half, 'escrito')));
}

// --- Estrutura e equilíbrio --------------------------------------------------------------------
check('uma missão por dia, mais a decisão', OPERATION_MISSIONS.length === OPERATION_DAYS.last - OPERATION_DAYS.first);
check('uma issue por missão, da #84 à #92', OPERATION_MISSIONS.every((m, i) => m.issue === 84 + i));
check('só endereços e prédios fictícios', OPERATION_MISSIONS.every((m) => m.route.every((p) => ('pool' in p ? p.pool in POOLS : DISPATCH_BUILDINGS.includes(p.building)))));
{
  const all = OPERATION_MISSIONS.flatMap((m) => m.choices.map((c) => c.effects));
  const best = (f) => Math.max(...all.filter(f).map((e) => e.money ?? 0));
  const least = (f) => Math.min(...all.filter(f).map((e) => e.money ?? 0));
  check('ajudar o Dr. Caixeta sempre paga mais e levanta suspeição', least((e) => e.complicity) > best((e) => !e.complicity) && all.every((e) => !e.complicity || e.suspicion > 0));
  check('prova nunca dá dinheiro e levanta suspeição', all.every((e) => !e.evidence || (!e.money && e.suspicion > 0)));
  check('cada prova aparece uma vez', [...EVIDENCE].sort().join() === all.flatMap((e) => e.evidence ?? []).sort().join());
  check('falhar nunca vale a pena', OPERATION_MISSIONS.every((m) => (m.fail.money ?? 0) <= 0 && !m.fail.integrity && !m.fail.evidence));
}

// --- Textos ------------------------------------------------------------------------------------
{
  const want = new Set(['op.title', ...['start', 'day', 'begin', 'again', 'next', 'choose', 'closeDay', 'money', 'suspicion', 'evidence', 'evidenceCount'].map((k) => `op.${k}`), ...['title', 'body', 'missing', 'denunciar', 'assinar', 'expediente'].map((k) => `op.final.${k}`)]);
  for (const f of ['exemplar', 'socio', 'demitido']) want.add(`op.prologue.${f}`);
  for (const e of EVIDENCE) want.add(`op.evidence.${e}`);
  for (const e of ['integridade', 'cumplicidade', 'denuncia', 'demissao']) for (const k of ['title', 'headline', 'body']) want.add(`op.ending.${e}.${k}`);
  for (const m of OPERATION_MISSIONS) {
    for (const k of ['title', 'body', 'ask', 'falhou.result', 'falhou.news']) want.add(`op.${m.id}.${k}`);
    for (const c of m.choices) for (const k of ['', '.result', '.news']) want.add(`op.${m.id}.${c.id}${k}`);
  }
  const missing = [...want].filter((k) => !T[k]);
  const extra = Object.keys(T).filter((k) => !want.has(k));
  check('todos os textos existem e nenhum sobra', !missing.length && !extra.length, [...missing, ...extra].join(', ') || `${want.size} textos`);
  const long = Object.entries(T).filter(([k, v]) => v.length > (/\.(body|ask|result)$|prologue/.test(k) ? 400 : 125));
  check('textos cabem nos cartões', !long.length, long.map(([k, v]) => `${k} (${v.length})`).join(', '));
  // Lista de apoio: não substitui a leitura humana pedida em docs/CAMPANHA-CONFIANCA.md.
  const REAL = /\b(STF|STJ|TSE|TST|TCU|PGR|PF|CGU|CVM|BC|BRB|BNDES|Planalto|Alvorada|Itamaraty|Supremo|Congresso Nacional|Senado|Câmara|Polícia Federal|Banco Central|Banco do Brasil|Caixa Econômica|Procuradoria-Geral|Ministério Público|Petrobras)\b/;
  const real = Object.entries(T).filter(([, v]) => REAL.test(v)).map(([k]) => k);
  check('nenhuma instituição real nos textos', !real.length, real.join(', '));
}

console.log(failures ? `\n${failures} falha(s).` : '\nTodos os casos passaram.');
process.exit(failures ? 1 : 0);
