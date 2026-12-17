// Teste da cadeia de burocracia (interiores I3, #29): lógica pura de src/data/bureaucracy.ts.
// Node 24+ roda o TypeScript direto, como no teste da I2.
//
//   node tools/teste-interiores-i3.mjs
//
// Cobre: o fluxo completo (senha → espera → balcão → carimbo → entrega), o painel chamando todo
// mundo menos você (nunca a sua antes da hora, sempre a sua no fim), senha de outro prédio não
// valer, cada NPC responder conforme a etapa, as falas repetidas não repetirem em sequência e
// todas as chaves de fala existirem no i18n.
import { BureaucracyChain, PANEL_CALL_S, SECURITY_RUN_LINES, formatTicket } from '../src/data/bureaucracy.ts';
// Só o arquivo de interiores: o pt-BR.ts inteiro usa imports sem extensão, que o Node não resolve.
import { interiorsPtBR as ptBR } from '../src/data/i18n/pt-BR.interiors.ts';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}
// rng determinístico (mulberry32) para o sorteio das chamadas alheias.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Avança o painel uma chamada. */
function callPanel(chain) {
  return chain.tickPanel(PANEL_CALL_S);
}

// --- Painel em repouso: os números passam, sempre para a frente -----------------------------
{
  const c = new BureaucracyChain(rng(1));
  const seen = [];
  for (let i = 0; i < 5; i++) seen.push(callPanel(c).called);
  check('painel ocioso: chama em ordem crescente', seen.every((n, i) => n !== null && (i === 0 || n > seen[i - 1])), seen.join(','));
  check('painel ocioso: tick curto não muda o número', c.tickPanel(0.1).called === null);
}

// --- Fluxo completo num prédio --------------------------------------------------------------
{
  const c = new BureaucracyChain(rng(7));
  check('protocolista sem senha manda pegar senha', c.talk('protocolista', 'anexo').line.key === 'interior.line.proto.needTicket');
  const took = c.takeTicket('anexo');
  check('totem entrega uma senha à frente do painel', took.taken && c.ticket > c.called, `senha ${c.ticket}, painel ${c.called}`);
  check('segunda senha no mesmo atendimento é recusada', !c.takeTicket('anexo').taken);
  check('balcão antes de chamar manda aguardar', !c.talk('protocolista', 'anexo').advanced && c.step === 'waiting');
  check('assessor antes do protocolo não carimba', !c.talk('assessor', 'anexo').advanced);

  // O painel chama todo mundo, menos você — e um dia chama você.
  const mine = c.ticket;
  let calledMine = false;
  let othersFirst = 0;
  for (let i = 0; i < 40 && !calledMine; i++) {
    const t = callPanel(c);
    if (t.calledMine) calledMine = true;
    else {
      othersFirst++;
      if (t.called === mine) check('painel nunca mostra a sua antes de chamá-la', false, `chamada ${i}`);
    }
  }
  check('painel chama a sua depois de pelo menos 2 alheias', calledMine && othersFirst >= 2, `${othersFirst} alheias antes`);
  check('ao chamar, a etapa vira balcão e o painel mostra a sua', c.step === 'counter' && c.called === mine);

  const stamp = c.talk('protocolista', 'anexo');
  check('balcão protocola e pede o carimbo de cima', stamp.advanced && c.step === 'stamp');
  check('secretária aponta o assessor nesta etapa', c.talk('secretaria', 'anexo').line.key === 'interior.line.sec.toStamp');
  check('voltar ao balcão sem carimbo não avança', !c.talk('protocolista', 'anexo').advanced && c.step === 'stamp');
  const stamped = c.talk('assessor', 'anexo');
  check('assessor carimba e manda de volta ao balcão', stamped.advanced && c.step === 'deliver');
  const done = c.talk('protocolista', 'anexo');
  check('balcão conclui o atendimento', done.completed && c.step === 'done');
  check('depois de concluir dá para começar outro', c.takeTicket('anexo').taken && c.step === 'waiting');
}

// --- Senha amarrada ao prédio onde nasceu ----------------------------------------------------
{
  const c = new BureaucracyChain(rng(3));
  c.takeTicket('banco');
  c.callMineNow();
  callPanel(c);
  const wrong = c.talk('protocolista', 'anexo');
  check('senha de outro prédio não vale no balcão alheio', !wrong.advanced && wrong.line.key === 'interior.line.wrongBuilding' && c.step === 'counter');
  check('no prédio certo, avança', c.talk('protocolista', 'banco').advanced);
  check('segurança conversa em qualquer prédio', c.talk('seguranca', 'anexo').line.key.startsWith('interior.line.guard.idle'));
  c.reset();
  check('reset abandona o atendimento', c.step === 'idle' && c.ticket === 0 && c.building === '');
}

// --- Falas em rodízio: apertar E sem parar não repete em sequência ---------------------------
{
  const c = new BureaucracyChain(rng(5));
  const seq = Array.from({ length: 7 }, () => c.talk('seguranca', 'anexo').line.key);
  check('falas do segurança rodam sem repetir em sequência', seq.every((k, i) => i === 0 || k !== seq[i - 1]), seq.join(' '));
  const run = Array.from({ length: 5 }, () => c.securityLine().key);
  check('reclamações de corrida também rodam', run.every((k, i) => i === 0 || k !== run[i - 1]) && run.every((k) => SECURITY_RUN_LINES.includes(k)));
}

// --- Formato e i18n --------------------------------------------------------------------------
check('senha formatada com 3 dígitos', formatTicket(7) === '007' && formatTicket(1000) === '000' && formatTicket(42) === '042');
{
  // Exercita todas as situações e confere se cada chave devolvida existe no pt-BR.
  const c = new BureaucracyChain(rng(11));
  const keys = new Set();
  const grab = (r) => keys.add(r.line.key);
  for (const role of ['protocolista', 'secretaria', 'assessor', 'seguranca']) for (let i = 0; i < 4; i++) grab(c.talk(role, 'anexo'));
  grab(c.takeTicket('anexo'));
  grab(c.takeTicket('anexo'));
  for (const role of ['protocolista', 'secretaria', 'assessor']) grab(c.talk(role, 'anexo'));
  c.callMineNow();
  callPanel(c);
  grab(c.talk('secretaria', 'anexo'));
  grab(c.talk('protocolista', 'anexo')); // → stamp
  grab(c.talk('protocolista', 'anexo'));
  grab(c.talk('assessor', 'banco')); // prédio errado
  grab(c.talk('assessor', 'anexo')); // carimba
  grab(c.talk('assessor', 'anexo'));
  grab(c.talk('protocolista', 'anexo')); // conclui
  for (let i = 0; i < 3; i++) keys.add(c.securityLine().key);
  const hint = new BureaucracyChain(rng(2));
  hint.takeTicket('anexo');
  keys.add(hint.hint().key);
  hint.callMineNow();
  callPanel(hint);
  keys.add(hint.hint().key);
  const missing = [...keys].filter((k) => !(k in ptBR));
  check(`todas as ${keys.size} chaves de fala/dica existem no i18n`, missing.length === 0, missing.join(', '));
  const talkKeys = ['interior.prompt.talk', 'interior.prompt.ticket', 'interior.sign.totem', 'interior.sign.painel', 'interior.sign.painelSub',
    'interior.npc.protocolista', 'interior.npc.secretaria', 'interior.npc.assessor', 'interior.npc.seguranca'];
  check('prompts, papel e placas têm texto', talkKeys.every((k) => k in ptBR), talkKeys.filter((k) => !(k in ptBR)).join(', '));
}

console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
