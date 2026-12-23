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
export const DISPATCH_BUILDINGS: readonly MissionBuildingId[] = ['anexo', 'reparticao', 'banco', 'jornal', 'hotel'];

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
  /** Documento sigiloso sempre (I5): a suspeição sobe enquanto ele estiver na mão. */
  secret?: boolean;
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
 * Despachos particulares do Dr. Caixeta (I5, #31): mais um tipo de favor, pelo celular. Sempre
 * sigilosos e sempre passando pelo Banco Confiança (de lá ou para lá). Pagam como "consultoria".
 */
export const CAIXETA_DISPATCHES: readonly DispatchTemplate[] = [
  { id: 'envelope', from: ['banco'], to: ['anexo', 'reparticao'], docKey: 'dispatch.doc.envelope', reasonKey: 'dispatch.reason.envelope', recipient: 'assessor', secret: true, weight: 2 },
  { id: 'procuracao', from: ['anexo', 'reparticao'], to: ['banco'], docKey: 'dispatch.doc.procuracao', reasonKey: 'dispatch.reason.procuracao', recipient: 'assessor', secret: true, weight: 1 },
];

/**
 * O relógio corre também dentro dos prédios. O prazo inclui a fila, os percursos a pé e
 * o tempo de entrega, que depende de onde fica o destinatário.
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
  pickupSeconds: 115,
  dropoffSeconds: 50,
  counterDropoffSeconds: 25,
  extraSeconds: 15,
  /** Estourado o tempo, ainda dá para entregar atrasado por este tanto (s); depois o ofício "vence". */
  lateGrace: 60,
  /** Raio (m) do anel da vaga marcada e distância em que o farol começa a aparecer. */
  parkingRadius: 7,
  beaconRevealDistance: 180,
  /** Dica de "entre a pé" quando o carro chega a esta distância (m) da porta. */
  nearDoor: 40,
  /** Duração (s) da conta na tela. */
  resultSeconds: 7,
  /** I5: chance de um despacho comum vir carimbado "sigiloso". */
  secretChance: 0.25,
};

/**
 * Variações do despacho (I5, #31). Cada despacho sorteia no máximo uma:
 * - `stamps`: "precisa de 3 carimbos" na origem (assessor, secretária e segurança);
 * - `systemDown`: "o sistema caiu" no balcão da origem;
 * - `lunch`: "o destinatário saiu para almoçar" no destino.
 * O peso depende do prédio (de origem para as duas primeiras, de destino para o almoço).
 */
export type DispatchTwist = 'none' | 'stamps' | 'systemDown' | 'lunch';

export const DISPATCH_TWISTS = {
  /** Peso de "nenhuma variação" (os outros pesos somam por cima). */
  none: 5,
  stamps: { anexo: 2, reparticao: 2.5, banco: 0.5, jornal: 1, hotel: 0.5 } satisfies Record<MissionBuildingId, number>,
  systemDown: { anexo: 1, reparticao: 2, banco: 2, jornal: 1.5, hotel: 1 } satisfies Record<MissionBuildingId, number>,
  lunch: { anexo: 2, reparticao: 2, banco: 1, jornal: 1.5, hotel: 2 } satisfies Record<MissionBuildingId, number>,
  /** Carimbos pedidos na variação `stamps`. */
  stampCount: 3,
  /** Segundos com o sistema fora do ar e de almoço do destinatário. */
  systemDownSeconds: 18,
  lunchSeconds: 20,
  /** Tempo a mais no prazo por variação (o rádio já sabe que vai ter fila). */
  extraTime: { none: 0, stamps: 45, systemDown: 20, lunch: 25 } satisfies Record<DispatchTwist, number>,
};

/** Sorteia a variação do despacho de `from` para `to` (pesos por prédio). */
export function pickTwist(from: MissionBuildingId, to: MissionBuildingId, rng: () => number = Math.random): DispatchTwist {
  const W = DISPATCH_TWISTS;
  const options: [DispatchTwist, number][] = [
    ['none', W.none],
    ['stamps', W.stamps[from]],
    ['systemDown', W.systemDown[from]],
    ['lunch', W.lunch[to]],
  ];
  let r = rng() * options.reduce((s, [, w]) => s + w, 0);
  for (const [twist, w] of options) if ((r -= w) <= 0) return twist;
  return 'none';
}

/** Regras da cadeia de burocracia na origem para esta variação (ver ChainRules em bureaucracy). */
export function twistChainRules(twist: DispatchTwist): { stamps: number; systemDownS: number } {
  return {
    stamps: twist === 'stamps' ? DISPATCH_TWISTS.stampCount : 1,
    systemDownS: twist === 'systemDown' ? DISPATCH_TWISTS.systemDownSeconds : 0,
  };
}

/**
 * Carro largado fora da vaga marcada enquanto o Josué está lá dentro (I5): primeiro a multa, depois o
 * guincho — que, sendo Brasília, reboca o carro… até a vaga oficial, e cobra por isso.
 */
export const DISPATCH_PARKING = {
  /** Até esta distância (m) da vaga marcada, o carro está "na vaga". */
  okRadius: 9,
  /** Mais longe que isto do prédio, o carro não conta (ficou estacionado em outro lugar da cidade). */
  watchRadius: 140,
  /** Segundos lá dentro com o carro fora da vaga até a multa, e até o guincho. */
  fineAfter: 12,
  towAfter: 50,
  fine: 80,
  towFee: 250,
};

/** Quem vigia a vaga durante uma visita ao prédio (lógica pura, por frame). */
export class ParkingWatch {
  /** Segundos com o carro fora da vaga nesta visita. */
  off = 0;
  fined = false;
  towed = false;
  /** Total cobrado neste despacho (multa + guincho), para a conta. */
  fines = 0;
  tows = 0;

  /** Nova visita a um prédio: o relógio da vaga recomeça (o que já foi cobrado fica). */
  visit(): void {
    this.off = 0;
    this.fined = false;
    this.towed = false;
  }

  /**
   * Por frame, com o Josué lá dentro. `carDist` = distância (m) do carro até a vaga marcada.
   * Retorna o que aconteceu neste frame.
   */
  update(dt: number, carDist: number): 'fine' | 'tow' | null {
    const P = DISPATCH_PARKING;
    if (carDist <= P.okRadius || carDist > P.watchRadius || this.towed) {
      this.off = 0;
      return null;
    }
    this.off += dt;
    if (!this.fined && this.off >= P.fineAfter) {
      this.fined = true;
      this.fines += P.fine;
      return 'fine';
    }
    if (this.off >= P.towAfter) {
      this.towed = true;
      this.tows += P.towFee;
      return 'tow';
    }
    return null;
  }
}

/** Pagamento (R$). As multas de batida/patrimônio/lago vêm de PAYMENT (corridas), com o seguro. */
export const DISPATCH_PAY = {
  /** Diária do despacho: maior que a da corrida (leva mais tempo e tem fila). */
  base: 350,
  /** Bônus por segundo que sobrou no relógio. */
  perSecond: 2,
  maxBonusSeconds: 60,
  /** Fração da diária paga se entregar atrasado. */
  lateBase: 0.5,
  /** "Ofício vencido": nada de diária e um desconto pelo papel perdido. */
  lostPenalty: 120,
  /** Adicional noturno (fração da diária). */
  nightBonus: 0.25,
  /** I5: adicional de sigilo do papel sigiloso do rádio (os do Caixeta já pagam a "consultoria"). */
  secretBonus: 100,
};

/** Pontos usados no cálculo do tempo (x/z no plano). */
export interface PlanePoint {
  x: number;
  z: number;
}

const dist = (a: PlanePoint, b: PlanePoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** Tempo limite (s, múltiplo de 5): do carro até A, a burocracia, de A até B e a entrega. */
export function dispatchTimeLimit(
  start: PlanePoint,
  a: PlanePoint,
  b: PlanePoint,
  rainMul = 1,
  twistSeconds = 0,
  recipient: DispatchTemplate['recipient'] = 'assessor',
): number {
  const T = DISPATCH_TIMING;
  const drive = ((dist(start, a) + dist(a, b)) / T.avgSpeed) * T.slack * rainMul;
  const delivery = recipient === 'protocolista' ? T.counterDropoffSeconds : T.dropoffSeconds;
  return Math.round((drive + T.pickupSeconds + delivery + T.extraSeconds + twistSeconds) / 5) * 5;
}

/** Sorteio ponderado de modelo + par origem/destino (diferentes). null se não houver par possível. */
export function pickDispatch(
  available: readonly MissionBuildingId[],
  rng: () => number = Math.random,
  pool: readonly DispatchTemplate[] = DISPATCHES,
): { template: DispatchTemplate; from: MissionBuildingId; to: MissionBuildingId } | null {
  const has = (id: MissionBuildingId) => available.includes(id);
  const options = pool.filter((d) => d.from.some((f) => has(f) && d.to.some((t) => has(t) && t !== f)));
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
  /** I5: papel sigiloso (adicional de sigilo). */
  secret?: boolean;
  /** I5: despacho particular do Dr. Caixeta: a "consultoria" (R$) no lugar da diária; null = do rádio. */
  favorPay?: number | null;
  /** I5: multa da vaga e taxa do guincho já somadas no despacho (R$, positivos). */
  parkingFines?: number;
  towFees?: number;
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
    // O Dr. Caixeta paga "consultoria" (metade se atrasar), como nos favores de corrida.
    if (o.favorPay) add('dispatch.result.favor', o.favorPay * (o.late ? 0.5 : 1));
    else add(o.late ? 'dispatch.result.baseLate' : 'dispatch.result.base', o.late ? P.base * P.lateBase : P.base);
    if (!o.late) add('dispatch.result.time', Math.min(P.maxBonusSeconds, Math.max(0, o.timeLeft)) * P.perSecond);
    if (o.secret && !o.favorPay) add('dispatch.result.secret', P.secretBonus);
    if (o.night) add('result.night', P.base * P.nightBonus);
  }
  add('dispatch.result.parking', -(o.parkingFines ?? 0));
  add('dispatch.result.tow', -(o.towFees ?? 0));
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
  /**
   * I5, "saiu para almoçar": 'pending' = a variação vale e o almoço ainda não começou; um número = segundos
   * de almoço que faltam; null = sem almoço (ou já voltou).
   */
  lunch?: 'pending' | number | null;
}

export interface DispatchTalk {
  line: NpcLine;
  /** Esta conversa entregou o papel (fim do despacho). */
  delivered: boolean;
  /** Esta conversa começou o almoço de quem recebe (o despacho começa a contar DISPATCH_TWISTS.lunchSeconds). */
  startLunch?: boolean;
}

/**
 * Conversa com um NPC durante um despacho. Devolve null quando a conversa é da cadeia de
 * burocracia (buscar o papel em A segue o fluxo da I3: senha, painel, balcão, carimbo).
 */
export function dispatchTalk(s: DispatchTalkState, role: NpcRole, building: string): DispatchTalk | null {
  if (!s.hasDoc || role === 'seguranca') return null;
  const params = { doc: s.doc, to: s.toName };
  if (building === s.to) {
    // Saiu para almoçar (I5): quem recebe está ali, comendo, e não recebe nada até voltar do almoço.
    if (role === s.recipient && s.lunch === 'pending') {
      return { line: { key: 'dispatch.line.lunchStart', params: { ...params, s: DISPATCH_TWISTS.lunchSeconds } }, delivered: false, startLunch: true };
    }
    if (role === s.recipient && typeof s.lunch === 'number' && s.lunch > 0) {
      return { line: { key: 'dispatch.line.lunch', params: { ...params, s: Math.ceil(s.lunch) } }, delivered: false };
    }
    if (role === s.recipient) return { line: { key: s.late ? 'dispatch.line.receivedLate' : 'dispatch.line.received', params }, delivered: true };
    // Balcão errado no destino: aponta quem recebe.
    const key: StringKey = s.recipient === 'assessor' ? 'dispatch.line.pointUp' : 'dispatch.line.pointCounter';
    return { line: { key, params }, delivered: false };
  }
  // Ainda no prédio de origem (ou num terceiro): o papel já está na mão, é para levar.
  return { line: { key: 'dispatch.line.goDeliver', params }, delivered: false };
}
