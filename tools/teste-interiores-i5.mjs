// Teste das complicações do despacho (interiores I5, #31): lógica pura de src/data/dispatch.ts,
// src/data/bureaucracy.ts e src/data/campaign.ts. Node 24+ roda o TypeScript direto.
//
//   node tools/teste-interiores-i5.mjs
//
// Cobre: despachos particulares do Dr. Caixeta (só prédios fictícios, sempre pelo banco e sigilosos),
// a conta com sigilo, consultoria, multa e guincho, a vigia da vaga (multa → guincho, uma vez por
// visita), as variações (sorteio por prédio, "3 carimbos", "o sistema caiu", "saiu para almoçar"),
// a manchete de dia de muitos despachos e as chaves de texto novas.
import { BureaucracyChain, DEFAULT_RULES, PANEL_CALL_S, STAMP_ROLES } from '../src/data/bureaucracy.ts';
import {
  CAIXETA_DISPATCHES,
  DISPATCH_BUILDINGS,
  DISPATCH_PARKING,
  DISPATCH_PAY,
  DISPATCH_TWISTS,
  ParkingWatch,
  dispatchPayment,
  dispatchTalk,
  dispatchTimeLimit,
  pickDispatch,
  pickTwist,
  twistChainRules,
} from '../src/data/dispatch.ts';
import { HEADLINE_DISPATCHES, HEADLINE_VARIANTS, headlineKind } from '../src/data/campaign.ts';
import { dispatchPtBR } from '../src/data/i18n/pt-BR.dispatch.ts';
import { interiorsPtBR } from '../src/data/i18n/pt-BR.interiors.ts';
import { campaignPtBR } from '../src/data/i18n/pt-BR.campaign.ts';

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
const toPanel = (chain) => {
  let n = 0;
  while (chain.step === 'waiting' && n++ < 20) chain.tickPanel(PANEL_CALL_S);
};

// --- Despacho particular do Dr. Caixeta -------------------------------------------------------
{
  const all = CAIXETA_DISPATCHES.flatMap((d) => [...d.from, ...d.to]);
  check('despachos do Caixeta só em prédios fictícios', all.every((b) => DISPATCH_BUILDINGS.includes(b)));
  check('despachos do Caixeta são todos sigilosos', CAIXETA_DISPATCHES.every((d) => d.secret === true));
  const r = rng(5);
  let viaBank = 0;
  for (let i = 0; i < 500; i++) {
    const p = pickDispatch(DISPATCH_BUILDINGS, r, CAIXETA_DISPATCHES);
    if (p && p.from !== p.to && (p.from === 'banco' || p.to === 'banco')) viaBank++;
  }
  check('todo despacho do Caixeta passa pelo Banco Confiança', viaBank === 500, `${viaBank}/500`);
  check('sem o banco no mapa, não há despacho do Caixeta', pickDispatch(['anexo', 'reparticao'], r, CAIXETA_DISPATCHES) === null);
}

// --- Conta: sigilo, consultoria, multa e guincho -------------------------------------------------
{
  const fines = { crash: 12, prop: 8, lake: 120 };
  const base = { late: false, lost: false, timeLeft: 0, night: false, crashes: 0, props: 0, lake: false, penaltyMul: 1, fines };
  const plain = dispatchPayment(base).total;
  const secret = dispatchPayment({ ...base, secret: true });
  check('papel sigiloso paga o adicional de sigilo', secret.total === plain + DISPATCH_PAY.secretBonus && secret.lines.some((l) => l.key === 'dispatch.result.secret'));
  const favor = dispatchPayment({ ...base, secret: true, favorPay: 160 });
  check('Caixeta: consultoria no lugar da diária (sem adicional de sigilo)', favor.total === 160 && favor.lines[0].key === 'dispatch.result.favor');
  check('Caixeta atrasado paga metade', dispatchPayment({ ...base, late: true, favorPay: 160 }).total === 80);
  const parked = dispatchPayment({ ...base, parkingFines: 80, towFees: 250 });
  check('multa da vaga e reboque entram na conta', parked.total === plain - 330 && parked.lines.some((l) => l.key === 'dispatch.result.tow'));
  const lost = dispatchPayment({ ...base, lost: true, secret: true, favorPay: 160, parkingFines: 80 });
  check('vencido: nem consultoria nem sigilo, mas a multa fica', lost.total === -DISPATCH_PAY.lostPenalty - 80);
}

// --- Vaga marcada: multa, depois guincho --------------------------------------------------------
{
  const P = DISPATCH_PARKING;
  const w = new ParkingWatch();
  w.visit();
  let events = [];
  for (let t = 0; t < P.towAfter + 5; t += 0.5) {
    const e = w.update(0.5, P.okRadius + 10);
    if (e) events.push(`${e}@${t + 0.5}`);
  }
  check('fora da vaga: multa e depois guincho, uma vez cada', events.length === 2 && events[0].startsWith('fine') && events[1].startsWith('tow'), events.join(' '));
  check('cobranças somadas', w.fines === P.fine && w.tows === P.towFee);
  const ok = new ParkingWatch();
  ok.visit();
  let any = false;
  for (let t = 0; t < 120; t += 0.5) any = !!ok.update(0.5, P.okRadius - 1) || any;
  check('na vaga marcada: nada acontece', !any && ok.fines === 0);
  const far = new ParkingWatch();
  for (let t = 0; t < 120; t += 0.5) any = !!far.update(0.5, P.watchRadius + 50) || any;
  check('carro longe do prédio (em outro lugar): não conta', !any);
  const back = new ParkingWatch();
  for (let t = 0; t < P.fineAfter - 1; t += 0.5) back.update(0.5, P.okRadius + 5);
  back.update(0.5, 1); // voltou para a vaga (não acontece a pé, mas zera)
  let fined = false;
  for (let t = 0; t < P.fineAfter - 1; t += 0.5) fined = back.update(0.5, P.okRadius + 5) === 'fine' || fined;
  check('o relógio da vaga zera quando o carro está na vaga', !fined);
  w.visit();
  events = [];
  for (let t = 0; t < P.fineAfter + 1; t += 0.5) {
    const e = w.update(0.5, P.okRadius + 10);
    if (e) events.push(e);
  }
  check('nova visita: pode multar de novo (cobranças acumulam)', events[0] === 'fine' && w.fines === 2 * P.fine);
}

// --- Variações: sorteio por prédio e tempo extra --------------------------------------------------
{
  const r = rng(11);
  const count = { none: 0, stamps: 0, systemDown: 0, lunch: 0 };
  for (let i = 0; i < 4000; i++) count[pickTwist('reparticao', 'anexo', r)]++;
  check('todas as variações aparecem', Object.values(count).every((n) => n > 0), JSON.stringify(count));
  const bank = { none: 0, stamps: 0, systemDown: 0, lunch: 0 };
  for (let i = 0; i < 4000; i++) bank[pickTwist('banco', 'anexo', r)]++;
  check('o banco quase não pede 3 carimbos (o sistema dele é que cai)', bank.stamps < bank.systemDown, JSON.stringify(bank));
  const a = { x: 0, z: 0 };
  const b = { x: 600, z: 0 };
  check('variação dá tempo extra no prazo', dispatchTimeLimit(a, a, b, 1, DISPATCH_TWISTS.extraTime.stamps) > dispatchTimeLimit(a, a, b));
  check('regras da cadeia por variação', twistChainRules('stamps').stamps === DISPATCH_TWISTS.stampCount && twistChainRules('systemDown').systemDownS > 0 && twistChainRules('lunch').stamps === 1 && twistChainRules('none').systemDownS === 0);
}

// --- "Precisa de 3 carimbos" ------------------------------------------------------------------------
{
  const chain = new BureaucracyChain(rng(31));
  chain.rules = twistChainRules('stamps');
  chain.takeTicket('anexo');
  toPanel(chain);
  chain.talk('protocolista', 'anexo');
  check('3 carimbos: depois do balcão, etapa de carimbo', chain.step === 'stamp');
  const r1 = chain.talk('assessor', 'anexo');
  check('primeiro carimbo não basta', r1.advanced && chain.step === 'stamp' && r1.line.params.have === 1);
  check('o mesmo carimbo duas vezes não conta', chain.talk('assessor', 'anexo').line.key === 'interior.line.stamp.again' && chain.stamped.size === 1);
  check('o balcão conta os carimbos que faltam', chain.talk('protocolista', 'anexo').line.key === 'interior.line.proto.stampsMissing' && chain.step === 'stamp');
  check('a dica mostra a contagem', chain.hint().key === 'interior.hint.stamps' && chain.hint().params.have === 1);
  chain.talk('seguranca', 'anexo');
  const last = chain.talk('secretaria', 'anexo');
  check('três papéis diferentes carimbam e liberam o balcão', last.advanced && chain.step === 'deliver' && STAMP_ROLES.every((r) => chain.stamped.has(r)));
  const done = chain.talk('protocolista', 'anexo');
  check('cadeia de 3 carimbos termina com o papel', done.completed);
  check('carimbo em outro prédio não vale', (() => {
    const c = new BureaucracyChain(rng(32));
    c.rules = twistChainRules('stamps');
    c.takeTicket('anexo');
    toPanel(c);
    c.talk('protocolista', 'anexo');
    c.talk('seguranca', 'banco');
    return c.stamped.size === 0;
  })());
  chain.reset();
  check('reset zera os carimbos, mas as regras são do despacho', chain.stamped.size === 0 && chain.rules.stamps === DISPATCH_TWISTS.stampCount);
  check('cadeia nova começa com as regras de sempre', new BureaucracyChain().rules.stamps === DEFAULT_RULES.stamps && new BureaucracyChain().rules.systemDownS === 0);
  // Sem a variação, o segurança não carimba (comportamento da I3).
  const plain = new BureaucracyChain(rng(33));
  plain.takeTicket('anexo');
  toPanel(plain);
  plain.talk('protocolista', 'anexo');
  check('sem a variação, o segurança só conversa', plain.talk('seguranca', 'anexo').line.key.startsWith('interior.line.guard.idle') && plain.step === 'stamp');
}

// --- "O sistema caiu" --------------------------------------------------------------------------------
{
  const chain = new BureaucracyChain(rng(41));
  chain.rules = twistChainRules('systemDown');
  chain.takeTicket('reparticao');
  toPanel(chain);
  const down = chain.talk('protocolista', 'reparticao');
  check('o sistema cai no balcão', down.line.key === 'interior.line.proto.systemDown' && !down.advanced && chain.step === 'counter');
  check('a fala diz quanto falta', down.line.params.s === DISPATCH_TWISTS.systemDownSeconds);
  chain.tickPanel(5);
  const still = chain.talk('protocolista', 'reparticao');
  check('ainda fora do ar, a contagem baixa', still.line.key === 'interior.line.proto.systemDown' && still.line.params.s < DISPATCH_TWISTS.systemDownSeconds);
  for (let t = 0; t < DISPATCH_TWISTS.systemDownSeconds; t += 1) chain.tickPanel(1);
  const back = chain.talk('protocolista', 'reparticao');
  check('o sistema volta e o balcão protocola', back.advanced && back.line.key === 'interior.line.proto.systemBack' && chain.step === 'stamp');
  chain.talk('assessor', 'reparticao');
  check('cai uma vez só por atendimento', chain.talk('protocolista', 'reparticao').completed);
}

// --- "O destinatário saiu para almoçar" ----------------------------------------------------------------
{
  const st = { from: 'anexo', to: 'banco', recipient: 'assessor', hasDoc: true, late: false, doc: 'o ofício', toName: 'Banco', lunch: 'pending' };
  const start = dispatchTalk(st, 'assessor', 'banco');
  check('quem recebe sai para almoçar na primeira conversa', start.startLunch === true && !start.delivered && start.line.key === 'dispatch.line.lunchStart');
  const eating = dispatchTalk({ ...st, lunch: 7.2 }, 'assessor', 'banco');
  check('durante o almoço não recebe e diz quanto falta', !eating.delivered && !eating.startLunch && eating.line.params.s === 8);
  check('os outros seguem apontando o caminho', dispatchTalk({ ...st, lunch: 7 }, 'protocolista', 'banco').line.key === 'dispatch.line.pointUp');
  check('na origem, o almoço do destino não importa', dispatchTalk(st, 'assessor', 'anexo').line.key === 'dispatch.line.goDeliver');
  check('de volta do almoço, recebe', dispatchTalk({ ...st, lunch: null }, 'assessor', 'banco').delivered === true);
}

// --- Manchete do dia de muitos despachos ----------------------------------------------------------------
{
  const day = { rides: 4, late: 0, favors: 0, scandals: 0, chases: 0 };
  check('dia com muitos despachos vira manchete de papelada', headlineKind({ ...day, dispatches: HEADLINE_DISPATCHES }) === 'dispatches');
  check('poucos despachos: manchete de sempre', headlineKind({ ...day, dispatches: HEADLINE_DISPATCHES - 1 }) === 'calm');
  check('escândalo e favores continuam na frente', headlineKind({ ...day, dispatches: 9, scandals: 1 }) === 'scandal' && headlineKind({ ...day, dispatches: 9, favors: 2 }) === 'favors');
  check('sem o campo (save antigo), nada muda', headlineKind(day) === 'calm');
  const missing = [];
  for (let n = 1; n <= HEADLINE_VARIANTS; n++) if (!(`news.dispatches.${n}` in campaignPtBR)) missing.push(n);
  check('manchetes de despacho no i18n', missing.length === 0, missing.join(','));
}

// --- Textos ---------------------------------------------------------------------------------
{
  const dispatchKeys = [
    ...CAIXETA_DISPATCHES.flatMap((d) => [d.docKey, d.reasonKey]),
    'dispatch.tagSecret', 'dispatch.acceptedSecret', 'dispatch.callFavor', 'dispatch.acceptedFavor',
    'dispatch.twist.stamps', 'dispatch.twist.systemDown', 'dispatch.twist.lunch',
    'dispatch.docInHandSecret', 'dispatch.hint.pickupStamps', 'dispatch.hint.lunch', 'dispatch.lunchToast',
    'dispatch.line.lunchStart', 'dispatch.line.lunch', 'dispatch.parking.fine', 'dispatch.parking.tow',
    'dispatch.result.title.favor', 'dispatch.result.favor', 'dispatch.result.secret', 'dispatch.result.parking', 'dispatch.result.tow',
  ];
  const interiorKeys = [
    'interior.hint.stamps', 'interior.line.proto.systemDown', 'interior.line.proto.systemBack', 'interior.line.proto.stampsMissing',
    'interior.line.stamp.assessor', 'interior.line.stamp.secretaria', 'interior.line.stamp.seguranca', 'interior.line.stamp.again',
    'interior.prompt.backDoor', 'interior.sign.fundos',
  ];
  const missing = [...dispatchKeys.filter((k) => !(k in dispatchPtBR)), ...interiorKeys.filter((k) => !(k in interiorsPtBR))];
  check(`todas as ${dispatchKeys.length + interiorKeys.length} chaves novas existem no i18n`, missing.length === 0, missing.join(', '));
}

console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
