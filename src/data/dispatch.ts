// Missão de despacho (interiores I4, #30): o rádio oferece "buscar o ofício no Protocolo de A e
// entregar no Gabinete de B". Lógica pura (sem three.js nem DOM), como o bureaucracy.ts da I3: o
// DispatchManager (src/missions) usa daqui os modelos, o relógio, o pagamento e as falas de quem
// recebe; o teste roda o mesmo código (tools/teste-interiores-i4.mjs).
//
// Regra de conteúdo: origem e destino SÓ em prédios fictícios (world/interiors/buildings). Instituições
// reais continuam cenário e nunca entram aqui.
import type { StringKey } from '../core/i18n';
import type { MissionBuildingId } from '../world/interiors/buildings';
import type { NpcLine, NpcRole } from './bureaucracy';

/** Os prédios onde há despacho: a lista fechada e fictícia dos prédios de missão (I2). */
export const DISPATCH_BUILDINGS: readonly MissionBuildingId[] = ['anexo', 'reparticao', 'banco'];

export interface DispatchTemplate {
  id: string;
  /** Prédios possíveis de origem e de destino (sempre diferentes entre si no sorteio). */
  from: readonly MissionBuildingId[];
  to: readonly MissionBuildingId[];
  /** O papel que vai na mão ("o ofício", "a certidão"…). */
  docKey: StringKey;
  /** Motivo anunciado pelo rádio. */
  reasonKey: StringKey;
  /** Quem recebe no destino: o assessor (gabinete, no bolso) ou a protocolista (balcão do térreo). */
  recipient: Extract<NpcRole, 'assessor' | 'protocolista'>;
  weight?: number;
}

const ALL = DISPATCH_BUILDINGS;

export const DISPATCHES: readonly DispatchTemplate[] = [
  { id: 'oficio', from: ALL, to: ALL, docKey: 'dispatch.doc.oficio', reasonKey: 'dispatch.reason.oficio', recipient: 'assessor', weight: 3 },
  { id: 'certidao', from: ['reparticao', 'anexo'], to: ALL, docKey: 'dispatch.doc.certidao', reasonKey: 'dispatch.reason.certidao', recipient: 'protocolista', weight: 2 },
  { id: 'vias', from: ['anexo'], to: ['reparticao', 'banco'], docKey: 'dispatch.doc.vias', reasonKey: 'dispatch.reason.vias', recipient: 'assessor', weight: 2 },
  { id: 'extrato', from: ['banco'], to: ['anexo', 'reparticao'], docKey: 'dispatch.doc.extrato', reasonKey: 'dispatch.reason.extrato', recipient: 'assessor', weight: 1 },
  { id: 'parecer', from: ['reparticao'], to: ['anexo'], docKey: 'dispatch.doc.parecer', reasonKey: 'dispatch.reason.parecer', recipient: 'assessor', weight: 1 },
];

/**
 * Relógio e regras gerais. **Decisão em aberto na #30:** o relógio corre dentro do prédio? O plano
 * assume que sim (correr é o jeito de ganhar tempo; a fila é a pressão). Trocar `clockRunsInside`
 * para false pausa o tempo no saguão e nos andares de bolso.
 */
export const DISPATCH_TIMING = {
  clockRunsInside: true,
  /** Chance de o rádio oferecer um despacho no lugar de uma corrida comum (favores não contam). */
  chance: 0.3,
  /** Validade da oferta no rádio (s), como nas corridas. */
  callExpires: 25,
  /** Tempo de rua = distância em linha reta / velocidade média × folga (iguais às corridas). */
  avgSpeed: 22,
  slack: 1.7,
  /** Orçamento de quem está a pé: buscar (senha, painel, balcão, carimbo no bolso) e entregar. */
  pickupSeconds: 100,
  dropoffSeconds: 45,
  extraSeconds: 20,
  /** Estourado o tempo, ainda dá para entregar atrasado por este tanto (s); depois o ofício "vence". */
  lateGrace: 75,
  /** Raio (m) do anel da vaga marcada e distância em que o farol começa a aparecer. */
  parkingRadius: 7,
  beaconRevealDistance: 180,
  /** Dica de "entre a pé" quando o carro chega a esta distância (m) da porta. */
  nearDoor: 40,
  /** Duração (s) da conta na tela. */
  resultSeconds: 7,
};

/** Pagamento (R$). As multas de batida/patrimônio/lago vêm de PAYMENT (corridas), com o seguro. */
export const DISPATCH_PAY = {
  /** Diária do despacho: maior que a da corrida (leva mais tempo e tem fila). */
  base: 300,
  /** Bônus por segundo que sobrou no relógio. */
  perSecond: 2,
  /** Fração da diária paga se entregar atrasado. */
  lateBase: 0.4,
  /** "Ofício vencido": nada de diária e um desconto pelo papel perdido. */
  lostPenalty: 120,
  /** Adicional noturno (fração da diária). */
  nightBonus: 0.25,
};

/** Pontos usados no cálculo do tempo (x/z no plano). */
export interface PlanePoint {
  x: number;
  z: number;
}

const dist = (a: PlanePoint, b: PlanePoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** Tempo limite (s, múltiplo de 5): do carro até A, a burocracia, de A até B e a entrega. */
export function dispatchTimeLimit(start: PlanePoint, a: PlanePoint, b: PlanePoint, rainMul = 1): number {
  const T = DISPATCH_TIMING;
  const drive = ((dist(start, a) + dist(a, b)) / T.avgSpeed) * T.slack * rainMul;
  return Math.round((drive + T.pickupSeconds + T.dropoffSeconds + T.extraSeconds) / 5) * 5;
}

/** Sorteio ponderado de modelo + par origem/destino (diferentes). null se não houver par possível. */
export function pickDispatch(
  available: readonly MissionBuildingId[],
  rng: () => number = Math.random,
): { template: DispatchTemplate; from: MissionBuildingId; to: MissionBuildingId } | null {
  const has = (id: MissionBuildingId) => available.includes(id);
  const options = DISPATCHES.filter((d) => d.from.some((f) => has(f) && d.to.some((t) => has(t) && t !== f)));
  if (!options.length) return null;
  const total = options.reduce((s, d) => s + (d.weight ?? 1), 0);
  let r = rng() * total;
  let template = options[options.length - 1];
  for (const d of options) if ((r -= d.weight ?? 1) <= 0) {
    template = d;
    break;
  }
  const froms = template.from.filter((f) => has(f) && template.to.some((t) => has(t) && t !== f));
  const from = froms[Math.floor(rng() * froms.length)];
  const tos = template.to.filter((t) => has(t) && t !== from);
  const to = tos[Math.floor(rng() * tos.length)];
  return { template, from, to };
}

/** Uma linha da conta: chave i18n, valor (R$) e parâmetros. */
export interface PayLine {
  key: StringKey;
  value: number;
  params?: Record<string, number>;
}

export interface DispatchOutcome {
  /** Entregue depois do tempo (mas dentro da tolerância). */
  late: boolean;
  /** O tempo e a tolerância acabaram: o ofício venceu (sem entrega). */
  lost: boolean;
  timeLeft: number;
  night: boolean;
  crashes: number;
  props: number;
  lake: boolean;
  /** Seguro da Oficina (1 = sem seguro). */
  penaltyMul: number;
  /** Multas das corridas (PAYMENT de data/rides), passadas por quem chama: este arquivo segue sem imports de valor. */
  fines: { crash: number; prop: number; lake: number };
}

/** A conta do despacho (linhas com valor zero ficam de fora). */
export function dispatchPayment(o: DispatchOutcome): { lines: PayLine[]; total: number } {
  const P = DISPATCH_PAY;
  const lines: PayLine[] = [];
  const add = (key: StringKey, value: number, params?: Record<string, number>) => {
    const v = Math.round(value);
    if (v !== 0) lines.push({ key, value: v, params });
  };
  if (o.lost) add('dispatch.result.lost', -P.lostPenalty);
  else {
    add(o.late ? 'dispatch.result.baseLate' : 'dispatch.result.base', o.late ? P.base * P.lateBase : P.base);
    if (!o.late) add('dispatch.result.time', Math.max(0, o.timeLeft) * P.perSecond);
    if (o.night) add('result.night', P.base * P.nightBonus);
  }
  add('result.crashes', -o.crashes * o.fines.crash * o.penaltyMul, { n: o.crashes });
  add('result.props', -o.props * o.fines.prop * o.penaltyMul, { n: o.props });
  if (o.lake) add('result.lake', -o.fines.lake * o.penaltyMul);
  return { lines, total: lines.reduce((s, l) => s + l.value, 0) };
}

/** Situação do despacho que muda o que os NPCs dizem (o resto da conversa é da cadeia da I3). */
export interface DispatchTalkState {
  from: string;
  to: string;
  recipient: NpcRole;
  hasDoc: boolean;
  late: boolean;
  /** Nome do papel e dos prédios, já traduzidos (vão nas falas). */
  doc: string;
  toName: string;
}

export interface DispatchTalk {
  line: NpcLine;
  /** Esta conversa entregou o papel (fim do despacho). */
  delivered: boolean;
}

/**
 * Conversa com um NPC durante um despacho. Devolve null quando a conversa é da cadeia de
 * burocracia (buscar o papel em A segue o fluxo da I3: senha, painel, balcão, carimbo).
 */
export function dispatchTalk(s: DispatchTalkState, role: NpcRole, building: string): DispatchTalk | null {
  if (!s.hasDoc || role === 'seguranca') return null;
  const params = { doc: s.doc, to: s.toName };
  if (building === s.to) {
    if (role === s.recipient) return { line: { key: s.late ? 'dispatch.line.receivedLate' : 'dispatch.line.received', params }, delivered: true };
    // Balcão errado no destino: aponta quem recebe.
    const key: StringKey = s.recipient === 'assessor' ? 'dispatch.line.pointUp' : 'dispatch.line.pointCounter';
    return { line: { key, params }, delivered: false };
  }
  // Ainda no prédio de origem (ou num terceiro): o papel já está na mão, é para levar.
  return { line: { key: 'dispatch.line.goDeliver', params }, delivered: false };
}
