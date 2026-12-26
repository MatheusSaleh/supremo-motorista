// Operação Confiança Ilimitada (#83): a segunda campanha, do dia 11 ao 20, depois do final da primeira.
// Aqui ficam a estrutura (missões, escolhas, provas, finais) e as regras, em lógica pura: sem DOM, sem three.js
// e sem importar nada em tempo de execução, para o teste rodar o mesmo código (tools/teste-campanha-confianca.mjs).
// Roteiro completo: docs/CAMPANHA-CONFIANCA.md. Textos: i18n/pt-BR.operation.ts.
//
// Regra de conteúdo: tudo fictício, e origem e destino SÓ nos endereços fictícios (POOLS) ou nos prédios de
// missão. Instituições reais são cenário e nunca entram aqui.
import type { EndingId } from './campaign';
import type { PoolId } from './rides';

/** Primeiro e último dia (a primeira campanha vai do 1 ao 10). O último é o da decisão. */
export const OPERATION_DAYS = { first: 11, last: 20 } as const;

/** Provas que Josué pode guardar. Reunir EVIDENCE_TO_REPORT delas libera a denúncia. */
export const EVIDENCE = ['carimbo', 'rodape', 'programacao', 'comanda', 'chave', 'emenda', 'cofre'] as const;
export type EvidenceId = (typeof EVIDENCE)[number];
export const EVIDENCE_TO_REPORT = 4;

/** Cumplicidade a partir da qual o Dr. Caixeta oferece a diretoria no último dia. */
export const COMPLICITY_TO_SIGN = 5;

export interface Effects {
  integrity?: number;
  complicity?: number;
  /** R$ na hora. */
  money?: number;
  /** Pontos no Medidor de Suspeição (0–100). */
  suspicion?: number;
  evidence?: EvidenceId;
}

export interface Choice<Id extends string = string> {
  id: Id;
  effects: Effects;
  /** Só aparece para quem já tem esta prova. */
  needs?: EvidenceId;
}

/**
 * Prédios de missão. Repete MissionBuildingId (world/interiors/buildings) porque importá-lo daria referência
 * circular de tipos com o i18n; o teste confere que a lista bate.
 */
export type OperationBuilding = 'anexo' | 'reparticao' | 'banco' | 'jornal' | 'hotel';

export type Place = { pool: PoolId } | { building: OperationBuilding };

export interface OperationMission {
  id: string;
  /** Issue em que a parte jogável será feita. */
  issue: number;
  /** Sistema existente que conduz a missão: corrida (RideManager), despacho (DispatchManager) ou os dois. */
  uses: 'ride' | 'dispatch' | 'both';
  /** Pontos por onde passa, em ordem. */
  route: readonly Place[];
  choices: readonly Choice[];
  /** Não terminou a tempo: a história segue mesmo assim, com esta consequência. */
  fail: Effects;
}

const pool = (id: PoolId): Place => ({ pool: id });
const building = (id: OperationBuilding): Place => ({ building: id });

/**
 * Uma missão por dia, nesta ordem. O equilíbrio de quase todas é um triângulo: ajudar o Dr. Caixeta paga bem e
 * levanta suspeição; fazer o certo não paga, mas limpa a ficha; guardar prova não paga e ainda levanta suspeição.
 */
export const OPERATION_MISSIONS = [
  {
    id: 'bagagem', issue: 84, uses: 'ride', route: [pool('aeroporto'), pool('banco')],
    choices: [
      { id: 'entregar', effects: { complicity: 2, money: 750, suspicion: 12 } },
      { id: 'devolver', effects: { integrity: 1, suspicion: -6 } },
      { id: 'abrir', effects: { integrity: 1, suspicion: 8, evidence: 'carimbo' } },
    ],
    fail: { suspicion: 5 },
  },
  {
    id: 'versao', issue: 85, uses: 'dispatch', route: [building('reparticao'), building('anexo'), building('reparticao'), building('banco')],
    choices: [
      { id: 'limpa', effects: { complicity: 1, money: 450, suspicion: 8 } },
      { id: 'completa', effects: { integrity: 1, money: 100, suspicion: -4 } },
      { id: 'copia', effects: { integrity: 1, suspicion: 8, evidence: 'rodape' } },
    ],
    fail: { money: -100 },
  },
  {
    id: 'visualizacao', issue: 86, uses: 'ride', route: [pool('hoteis'), pool('comercio'), pool('embaixadas')],
    choices: [
      { id: 'apagar', effects: { complicity: 2, money: 600, suspicion: 10 } },
      { id: 'escrito', effects: { integrity: 1, suspicion: -6 } },
    ],
    fail: { suspicion: 4 },
  },
  {
    id: 'descanso', issue: 87, uses: 'ride', route: [pool('tribunal'), pool('comercio'), pool('orla'), pool('clubes')],
    choices: [
      { id: 'palestrar', effects: { complicity: 1, money: 600, suspicion: 8 } },
      { id: 'dirigir', effects: { integrity: 1, money: 150, suspicion: -4 } },
      { id: 'guardar', effects: { integrity: 1, suspicion: 7, evidence: 'programacao' } },
    ],
    fail: { money: -100 },
  },
  {
    id: 'cafe', issue: 88, uses: 'ride', route: [pool('esplanada'), pool('quadras'), pool('clubes')],
    choices: [
      { id: 'calar', effects: { complicity: 1, money: 450, suspicion: 6 } },
      { id: 'contar', effects: { integrity: 1, suspicion: -6 } },
      { id: 'comanda', effects: { integrity: 1, suspicion: 8, evidence: 'comanda' } },
    ],
    fail: { suspicion: 4 },
  },
  {
    id: 'cadeira', issue: 89, uses: 'both', route: [building('anexo'), pool('autarquias'), building('anexo')],
    choices: [
      { id: 'caixeta', effects: { complicity: 2, money: 750, suspicion: 12 } },
      { id: 'lugar', effects: { suspicion: -2 } },
      { id: 'recibo', effects: { integrity: 1, suspicion: 8, evidence: 'chave' } },
    ],
    fail: { money: -100, suspicion: 2 },
  },
  {
    id: 'etica', issue: 90, uses: 'both', route: [building('hotel'), building('reparticao'), building('hotel')],
    choices: [
      { id: 'assinar', effects: { complicity: 1, money: 450, suspicion: 6 } },
      { id: 'ler', effects: { integrity: 1, suspicion: -6 } },
      { id: 'emenda', effects: { integrity: 1, suspicion: 8, evidence: 'emenda' } },
    ],
    fail: { suspicion: 4 },
  },
  {
    id: 'recesso', issue: 91, uses: 'both', route: [building('jornal'), building('reparticao'), pool('feira')],
    choices: [
      { id: 'vencer', effects: { complicity: 2, money: 750, suspicion: 10 } },
      { id: 'protocolar', effects: { integrity: 2, money: 100, suspicion: -4 } },
    ],
    fail: { suspicion: 3 },
  },
  {
    id: 'crise', issue: 92, uses: 'both', route: [building('banco'), pool('quadras'), pool('aeroporto')],
    choices: [
      { id: 'fuga', effects: { complicity: 2, money: 900, suspicion: 14 } },
      { id: 'neide', effects: { integrity: 2, suspicion: -6 } },
      { id: 'cofre', needs: 'chave', effects: { integrity: 1, suspicion: 10, evidence: 'cofre' } },
    ],
    fail: { suspicion: 6 },
  },
] as const satisfies readonly OperationMission[];

export type OperationMissionId = (typeof OPERATION_MISSIONS)[number]['id'];
export type OperationEndingId = 'integridade' | 'cumplicidade' | 'denuncia' | 'demissao';
/** Decisão do último dia. `expediente` está sempre disponível: ninguém fica preso. */
export type FinalChoiceId = 'denunciar' | 'assinar' | 'expediente';

/** O que vai para o salvamento (JSON puro). */
export interface OperationState {
  /** Final da primeira campanha: muda o prólogo e o ponto de partida. */
  from: EndingId;
  integrity: number;
  complicity: number;
  evidence: EvidenceId[];
  /** Resultado de cada missão feita: a escolha ou 'falhou'. */
  outcomes: Partial<Record<OperationMissionId, string>>;
  ending: OperationEndingId | null;
}

export const FAILED = 'falhou';

/** Começa a operação: quem foi exemplar já entra com crédito; quem virou sócio, com débito. */
export function startOperation(from: EndingId): OperationState {
  return { from, integrity: from === 'exemplar' ? 1 : 0, complicity: from === 'socio' ? 2 : 0, evidence: [], outcomes: {}, ending: null };
}

/** Missão do momento, ou null quando só falta a decisão final. */
export function currentMission(s: OperationState): OperationMission | null {
  return OPERATION_MISSIONS.find((m) => s.outcomes[m.id] === undefined) ?? null;
}

/** Dia da campanha em que a operação está. */
export function operationDay(s: OperationState): number {
  const i = OPERATION_MISSIONS.findIndex((m) => s.outcomes[m.id] === undefined);
  return i < 0 ? OPERATION_DAYS.last : OPERATION_DAYS.first + i;
}

export function availableChoices(s: OperationState): readonly Choice[] {
  return currentMission(s)?.choices.filter((c) => !c.needs || s.evidence.includes(c.needs)) ?? [];
}

/**
 * Encerra a missão do momento com uma escolha (ou FAILED). Devolve o novo estado e os efeitos, que o jogo aplica
 * no dinheiro e na suspeição; null se a escolha não existe ou não está disponível.
 */
export function finishMission(s: OperationState, outcome: string): { state: OperationState; effects: Effects } | null {
  const mission = currentMission(s);
  if (!mission || s.ending) return null;
  const effects = outcome === FAILED ? mission.fail : availableChoices(s).find((c) => c.id === outcome)?.effects;
  if (!effects) return null;
  const evidence = effects.evidence && !s.evidence.includes(effects.evidence) ? [...s.evidence, effects.evidence] : s.evidence;
  return {
    effects,
    state: {
      ...s,
      integrity: s.integrity + (effects.integrity ?? 0),
      complicity: s.complicity + (effects.complicity ?? 0),
      evidence,
      outcomes: { ...s.outcomes, [mission.id]: outcome },
    },
  };
}

/** Decisões possíveis no último dia (vazio antes dele). */
export function finalChoices(s: OperationState): FinalChoiceId[] {
  if (s.ending || currentMission(s)) return [];
  const list: FinalChoiceId[] = [];
  if (s.evidence.length >= EVIDENCE_TO_REPORT) list.push('denunciar');
  if (s.complicity >= COMPLICITY_TO_SIGN) list.push('assinar');
  list.push('expediente');
  return list;
}

/** Final da operação; null se a decisão não está disponível. Empate entre os dois lados conta como integridade. */
export function finishOperation(s: OperationState, choice: FinalChoiceId): OperationState | null {
  if (!finalChoices(s).includes(choice)) return null;
  const ending = choice === 'denunciar' ? 'denuncia' : choice === 'assinar' || s.complicity > s.integrity ? 'cumplicidade' : 'integridade';
  return { ...s, ending };
}

/** Demissão, a qualquer momento: mesmas regras da primeira campanha, contadas só a partir do dia 11. */
export function fireFromOperation(s: OperationState): OperationState {
  return s.ending ? s : { ...s, ending: 'demissao' };
}
