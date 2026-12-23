// Teste da missão de despacho (interiores I4, #30): lógica pura de src/data/dispatch.ts, junto com a
// cadeia de burocracia da I3 (buscar o papel em A é a cadeia; entregar em B é o despacho).
// Node 24+ roda o TypeScript direto, como nos testes da I2 e da I3.
//
//   node tools/teste-interiores-i4.mjs
//
// Cobre: origem e destino sempre diferentes e só em prédios fictícios de missão, o tempo limite
// (múltiplo de 5, cresce com a distância e com a chuva), a conta (no tempo, atrasado, vencido, com
// multas e seguro), quem recebe no destino, os outros NPCs apontando o caminho, o fluxo completo
// A → B com a cadeia da I3 e todas as chaves de texto existirem no i18n.
import { BureaucracyChain, PANEL_CALL_S } from '../src/data/bureaucracy.ts';
import {
  DISPATCHES,
  DISPATCH_BUILDINGS,
  DISPATCH_PAY,
  DISPATCH_TIMING,
  dispatchPayment,
  dispatchTalk,
  dispatchTimeLimit,
  pickDispatch,
} from '../src/data/dispatch.ts';
import { MISSION_BUILDINGS } from '../src/world/interiors/buildings.ts';
import { dispatchPtBR } from '../src/data/i18n/pt-BR.dispatch.ts';
import { interiorsPtBR } from '../src/data/i18n/pt-BR.interiors.ts';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}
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

// --- Regra de conteúdo: só prédios fictícios de missão ----------------------------------------
{
  const missionIds = Object.keys(MISSION_BUILDINGS);
  check('prédios de despacho são prédios de missão (fictícios)', DISPATCH_BUILDINGS.every((b) => missionIds.includes(b)), DISPATCH_BUILDINGS.join(','));
  const all = DISPATCHES.flatMap((d) => [...d.from, ...d.to]);
  check('modelos só usam prédios de despacho', all.every((b) => DISPATCH_BUILDINGS.includes(b)));
}

// --- Sorteio ------------------------------------------------------------------------------
{
  const r = rng(3);
  let same = 0;
  const seen = new Set();
  const ids = new Set();
  for (let i = 0; i < 2000; i++) {
    const p = pickDispatch(DISPATCH_BUILDINGS, r);
    if (!p || p.from === p.to) same++;
    else {
      seen.add(`${p.from}>${p.to}`);
      ids.add(p.template.id);
      if (!p.template.from.includes(p.from) || !p.template.to.includes(p.to)) same++;
    }
  }
  check('origem e destino sempre diferentes e dentro do modelo', same === 0, `${same} inválidos`);
  check('todos os pares possíveis aparecem', seen.size === DISPATCH_BUILDINGS.length * (DISPATCH_BUILDINGS.length - 1), [...seen].join(' '));
  check('todos os modelos saem no sorteio', ids.size === DISPATCHES.length, [...ids].join(','));
  check('com um prédio só não há despacho', pickDispatch(['anexo'], r) === null);
  const two = pickDispatch(['anexo', 'banco'], rng(9));
  check('com dois prédios, o par usa os dois', !!two && new Set([two.from, two.to]).size === 2 && [two.from, two.to].every((b) => ['anexo', 'banco'].includes(b)));
}

// --- Tempo limite -------------------------------------------------------------------------
{
  const a = { x: 0, z: 0 };
  const b = { x: 900, z: 0 };
  const near = dispatchTimeLimit({ x: 100, z: 0 }, a, b);
  const far = dispatchTimeLimit({ x: -1500, z: 0 }, a, b);
  const rain = dispatchTimeLimit({ x: 100, z: 0 }, a, b, 1.15);
  check('tempo limite é múltiplo de 5', [near, far, rain].every((s) => s % 5 === 0), `${near} ${far} ${rain}`);
  check('mais longe, mais tempo', far > near);
  check('chuva dá mais tempo', rain > near);
  const counter = dispatchTimeLimit({ x: 100, z: 0 }, a, b, 1, 0, 'protocolista');
  check('entrega no balcão tem prazo menor que entrega no andar', counter < near);
  const T = DISPATCH_TIMING;
  check('sempre sobra o orçamento a pé (burocracia + entrega)', dispatchTimeLimit(a, a, a) >= T.pickupSeconds + T.dropoffSeconds);
}

// --- Conta --------------------------------------------------------------------------------
{
  const fines = { crash: 12, prop: 8, lake: 120 };
  const base = { late: false, lost: false, timeLeft: 40, night: false, crashes: 0, props: 0, lake: false, penaltyMul: 1, fines };
  const ok = dispatchPayment(base);
  check('no tempo: diária + bônus de prazo', ok.total === DISPATCH_PAY.base + 40 * DISPATCH_PAY.perSecond, String(ok.total));
  const atCap = dispatchPayment({ ...base, timeLeft: DISPATCH_PAY.maxBonusSeconds });
  const aboveCap = dispatchPayment({ ...base, timeLeft: DISPATCH_PAY.maxBonusSeconds + 100 });
  check('bônus de prazo tem teto', atCap.total === aboveCap.total);
  const late = dispatchPayment({ ...base, late: true, timeLeft: 0 });
  check('atrasado: diária proporcional, sem bônus', late.total === Math.round(DISPATCH_PAY.base * DISPATCH_PAY.lateBase) && late.lines.length === 1);
  const lost = dispatchPayment({ ...base, lost: true, timeLeft: 0 });
  check('vencido: só o desconto do papel', lost.total === -DISPATCH_PAY.lostPenalty && lost.lines[0].key === 'dispatch.result.lost');
  const crashes = dispatchPayment({ ...base, crashes: 2, props: 3, lake: true });
  check('multas: batidas, patrimônio e lago', crashes.total === ok.total - 24 - 24 - 120, String(crashes.total));
  const insured = dispatchPayment({ ...base, crashes: 2, props: 3, lake: true, penaltyMul: 0.5 });
  check('seguro da Oficina reduz as multas', insured.total === ok.total - 12 - 12 - 60, String(insured.total));
  const night = dispatchPayment({ ...base, night: true });
  check('adicional noturno', night.total === ok.total + Math.round(DISPATCH_PAY.base * DISPATCH_PAY.nightBonus));
  check('nenhuma linha zerada na conta', [ok, late, lost, crashes].every((p) => p.lines.every((l) => l.value !== 0)));
}

// --- Quem recebe e quem aponta o caminho -------------------------------------------------------
{
  const st = { from: 'anexo', to: 'banco', recipient: 'assessor', hasDoc: true, late: false, doc: 'o ofício', toName: 'Banco' };
  check('sem o papel, a conversa é da cadeia', dispatchTalk({ ...st, hasDoc: false }, 'assessor', 'banco') === null);
  check('segurança nunca recebe nada', dispatchTalk(st, 'seguranca', 'banco') === null);
  const got = dispatchTalk(st, 'assessor', 'banco');
  check('assessor do destino recebe o papel', got?.delivered === true && got.line.key === 'dispatch.line.received');
  check('atrasado: fala de atraso', dispatchTalk({ ...st, late: true }, 'assessor', 'banco')?.line.key === 'dispatch.line.receivedLate');
  const wrong = dispatchTalk(st, 'protocolista', 'banco');
  check('balcão do destino aponta o gabinete', wrong?.delivered === false && wrong.line.key === 'dispatch.line.pointUp');
  const counter = dispatchTalk({ ...st, recipient: 'protocolista' }, 'secretaria', 'banco');
  check('para a protocolista, o gabinete aponta o balcão', counter?.line.key === 'dispatch.line.pointCounter');
  check('com o papel ainda na origem: "é para levar"', dispatchTalk(st, 'protocolista', 'anexo')?.line.key === 'dispatch.line.goDeliver');
  check('o assessor da origem não recebe o próprio papel', dispatchTalk(st, 'assessor', 'anexo')?.delivered === false);
}

// --- Fluxo completo: cadeia da I3 em A, entrega em B ---------------------------------------------
{
  const chain = new BureaucracyChain(rng(30));
  const st = { from: 'reparticao', to: 'anexo', recipient: 'assessor', hasDoc: false, late: false, doc: 'o ofício', toName: 'Anexo' };
  // Em A, sem papel: tudo é cadeia.
  const talk = (role, building) => dispatchTalk(st, role, building) ?? chain.talk(role, building);
  chain.takeTicket('reparticao');
  let ticks = 0;
  while (chain.step === 'waiting' && ticks++ < 20) chain.tickPanel(PANEL_CALL_S);
  talk('protocolista', 'reparticao');
  talk('assessor', 'reparticao');
  const done = talk('protocolista', 'reparticao');
  check('cadeia em A termina com o papel', done.completed === true && chain.step === 'done');
  st.hasDoc = true;
  chain.reset();
  const early = talk('assessor', 'reparticao');
  check('depois de pegar, o assessor de A manda levar', early.delivered === false);
  const delivered = talk('assessor', 'anexo');
  check('em B, o assessor recebe e o despacho termina', delivered.delivered === true);
}

// --- Textos ---------------------------------------------------------------------------------
{
  const keys = new Set([
    ...DISPATCHES.flatMap((d) => [d.docKey, d.reasonKey]),
    'dispatch.line.received', 'dispatch.line.receivedLate', 'dispatch.line.pointUp', 'dispatch.line.pointCounter', 'dispatch.line.goDeliver',
    'dispatch.result.base', 'dispatch.result.baseLate', 'dispatch.result.time', 'dispatch.result.lost',
    'dispatch.result.title.ok', 'dispatch.result.title.late', 'dispatch.result.title.lost',
    'dispatch.recipient.assessor', 'dispatch.recipient.protocolista',
  ]);
  const missing = [...keys].filter((k) => !(k in dispatchPtBR));
  check(`todas as ${keys.size} chaves do despacho existem no i18n`, missing.length === 0, missing.join(', '));
  check('os prédios têm nome no i18n', DISPATCH_BUILDINGS.every((b) => MISSION_BUILDINGS[b].nameKey in interiorsPtBR));
}

console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
