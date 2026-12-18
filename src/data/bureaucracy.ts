// Cadeia de burocracia dos interiores (I3, #29): lógica pura, sem three.js nem DOM — a mesma
// máquina serve ao jogo e ao teste (tools/teste-interiores-i3.mjs), como o floorPlan da I2.
// O fluxo é o do plano (docs/PLANO-INTERIORES.md): pegar senha → esperar o painel chamar (ele chama
// todo mundo, menos você) → falar com o balcão certo (protocolo do térreo) → carimbo em outro andar
// (assessor, no bolso) → voltar ao balcão e receber o documento. A missão de despacho (I4, #30)
// reaproveita esta cadeia: aqui ela anda sozinha, para testar NPCs e interação dentro dos prédios.
// Quem desenha os NPCs e o painel é world/interiors/npcs.ts; os textos vivem em data/i18n.
import type { StringKey } from '../core/i18n';

/** Papéis dos NPCs de missão dentro dos prédios. */
export type NpcRole = 'protocolista' | 'secretaria' | 'assessor' | 'seguranca';

export const NPC_ROLES: readonly NpcRole[] = ['protocolista', 'secretaria', 'assessor', 'seguranca'];

/** Nome do papel no aviso de interação ("E — Falar: …"). */
export const ROLE_NAME_KEYS: Record<NpcRole, StringKey> = {
  protocolista: 'interior.npc.protocolista',
  secretaria: 'interior.npc.secretaria',
  assessor: 'interior.npc.assessor',
  seguranca: 'interior.npc.seguranca',
};

/** Etapas da cadeia, na ordem em que o jogador as vence. */
export type ChainStep = 'idle' | 'waiting' | 'counter' | 'stamp' | 'deliver' | 'done';

/** Segundos entre uma chamada e outra do painel de senhas. */
export const PANEL_CALL_S = 4.5;
/** Chamadas de outras senhas antes da sua (sorteio ao pegar a senha). */
export const PANEL_SKIPS_MIN = 2;
export const PANEL_SKIPS_MAX = 4;
/** Segurança: raio (m) e intervalo (s) entre reclamações para quem corre no saguão/andar. */
export const SECURITY_RADIUS = 7;
export const SECURITY_COOLDOWN_S = 14;
/**
 * Variações da cadeia (I5, #31), ligadas pelo despacho: quantos carimbos o papel exige (1 = só o do
 * assessor; mais que 1 = um de cada papel em STAMP_ROLES, em qualquer ordem) e se "o sistema cai" no
 * balcão (segundos fora do ar, 0 = não cai). Sem despacho, a cadeia usa DEFAULT_RULES.
 */
export interface ChainRules {
  stamps: number;
  systemDownS: number;
}
export const DEFAULT_RULES: Readonly<ChainRules> = { stamps: 1, systemDownS: 0 };
/** Quem tem carimbo quando o papel pede mais de um (até o segurança tem o dele). */
export const STAMP_ROLES: readonly NpcRole[] = ['assessor', 'secretaria', 'seguranca'];

/** Teto de NPCs com mixer rodando por andar/saguão (desempenho); o resto fica em pose congelada. */
export const MAX_ANIMATED_NPCS = 3;

/** Uma fala já escolhida (chave i18n + parâmetros de interpolação). */
export interface NpcLine {
  key: StringKey;
  params?: Record<string, string | number>;
}

export interface TalkResult {
  line: NpcLine;
  /** A etapa mudou com esta conversa. */
  advanced: boolean;
  /** A cadeia terminou nesta conversa (documento entregue). */
  completed: boolean;
}

export interface PanelTick {
  /** Número agora no painel (mudou neste tick), ou null se nada mudou. */
  called: number | null;
  /** O painel chamou a senha do jogador (a etapa virou 'counter'). */
  calledMine: boolean;
}

/** Senha formatada como no painel e nas falas ("047"). */
export function formatTicket(n: number): string {
  return String(((n % 1000) + 1000) % 1000).padStart(3, '0');
}

// Falas por situação. As de avanço são únicas; as de conversa fiada rodam em rodízio (sem repetir
// em seguida), para o NPC não virar papagaio ao apertar E várias vezes.
const LINES = {
  protoNeedTicket: ['interior.line.proto.needTicket'],
  protoWaiting: ['interior.line.proto.waiting'],
  protoToStamp: ['interior.line.proto.toStamp'],
  protoStampMissing: ['interior.line.proto.stampMissing'],
  protoDone: ['interior.line.proto.done'],
  protoIdle: ['interior.line.proto.idle1', 'interior.line.proto.idle2', 'interior.line.proto.idle3'],
  secWrongDesk: ['interior.line.sec.wrongDesk1', 'interior.line.sec.wrongDesk2'],
  secToCounter: ['interior.line.sec.toCounter'],
  secToStamp: ['interior.line.sec.toStamp'],
  secIdle: ['interior.line.sec.idle1', 'interior.line.sec.idle2', 'interior.line.sec.idle3'],
  assNoProtocol: ['interior.line.ass.noProtocol1', 'interior.line.ass.noProtocol2'],
  assStamped: ['interior.line.ass.stamped'],
  assIdle: ['interior.line.ass.idle1', 'interior.line.ass.idle2'],
  guardIdle: ['interior.line.guard.idle1', 'interior.line.guard.idle2', 'interior.line.guard.idle3'],
  wrongBuilding: ['interior.line.wrongBuilding'],
  protoSystemDown: ['interior.line.proto.systemDown'],
  protoSystemBack: ['interior.line.proto.systemBack'],
  protoStampsMissing: ['interior.line.proto.stampsMissing'],
  stampAss: ['interior.line.stamp.assessor'],
  stampSec: ['interior.line.stamp.secretaria'],
  stampGuard: ['interior.line.stamp.seguranca'],
  stampAgain: ['interior.line.stamp.again'],
} as const satisfies Record<string, readonly StringKey[]>;

/** Reclamações do segurança para quem corre (sem impedir ninguém). */
export const SECURITY_RUN_LINES: readonly StringKey[] = [
  'interior.line.guard.run1',
  'interior.line.guard.run2',
  'interior.line.guard.run3',
];

/** Dica do próximo passo por etapa (aviso na tela ao avançar; {ticket} = a senha do jogador). */
export const STEP_HINT_KEYS: Partial<Record<ChainStep, StringKey>> = {
  waiting: 'interior.hint.waiting',
  counter: 'interior.hint.counter',
  stamp: 'interior.hint.stamp',
  deliver: 'interior.hint.deliver',
  done: 'interior.hint.done',
};

/**
 * A cadeia de um atendimento. Uma instância por jogador (as carreiras não se misturam, como no
 * plano do multiplayer): a senha vale para o prédio onde foi tirada, e o painel — um só estado —
 * é o que os três saguões mostram (só um saguão está à vista de cada vez).
 */
export class BureaucracyChain {
  step: ChainStep = 'idle';
  /** Prédio (MissionBuildingId) onde a senha foi tirada; '' = nenhum. */
  building = '';
  /** Senha do jogador (0 = sem senha). */
  ticket = 0;
  /** Número exibido no painel agora. */
  called = 41;
  /** Variações em vigor: quem manda é o despacho (o Game copia a cada frame); reset() não mexe nelas. */
  rules: Readonly<ChainRules> = DEFAULT_RULES;
  /** Carimbos já dados (papéis), quando rules.stamps > 1. */
  readonly stamped = new Set<NpcRole>();
  /** "O sistema caiu": segundos até voltar (0 = no ar); systemWent = já caiu neste atendimento. */
  systemDownLeft = 0;
  private systemWent = false;
  private nextTicket = 44;
  private skipsLeft = 0;
  private panelTimer = 0;
  private readonly rotation = new Map<string, number>();
  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  /** Tira uma senha no totem do saguão `building`. Com uma cadeia em curso, só lembra a senha. */
  takeTicket(building: string): { line: NpcLine; taken: boolean } {
    if (this.step !== 'idle' && this.step !== 'done') {
      return { line: { key: 'interior.line.totem.have', params: { ticket: formatTicket(this.ticket) } }, taken: false };
    }
    this.building = building;
    this.stamped.clear();
    this.systemWent = false;
    this.systemDownLeft = 0;
    this.ticket = Math.max(this.nextTicket, this.called + 3);
    this.nextTicket = this.ticket + 1;
    this.skipsLeft = PANEL_SKIPS_MIN + Math.floor(this.rng() * (PANEL_SKIPS_MAX - PANEL_SKIPS_MIN + 1));
    this.panelTimer = 0;
    this.step = 'waiting';
    return { line: { key: 'interior.line.totem.took', params: { ticket: formatTicket(this.ticket) } }, taken: true };
  }

  /**
   * Relógio do painel: a cada PANEL_CALL_S chama outra senha. Enquanto o jogador espera, chama
   * todo mundo menos ele (inclusive pulando o número dele, que é a piada); esgotadas as chamadas
   * alheias, chama a dele e libera o balcão.
   */
  tickPanel(dt: number): PanelTick {
    this.systemDownLeft = Math.max(0, this.systemDownLeft - dt);
    this.panelTimer += dt;
    if (this.panelTimer < PANEL_CALL_S) return { called: null, calledMine: false };
    this.panelTimer = 0;
    if (this.step === 'waiting' && this.skipsLeft <= 0) {
      this.called = this.ticket;
      this.step = 'counter';
      return { called: this.called, calledMine: true };
    }
    this.called += 1;
    if (this.step === 'waiting') {
      if (this.called === this.ticket) this.called += 1; // passou direto pela sua, sem dó
      this.skipsLeft -= 1;
    } else if (this.called >= this.nextTicket) {
      this.nextTicket = this.called + 3; // o balcão nunca chama senha que ninguém tirou… por muito tempo
    }
    return { called: this.called, calledMine: false };
  }

  /** Debug/teste: a próxima chamada do painel é a do jogador. */
  callMineNow(): void {
    if (this.step !== 'waiting') return;
    this.skipsLeft = 0;
    this.panelTimer = PANEL_CALL_S;
  }

  /** Conversa com um NPC. `building` é o prédio onde ele está (saguão ou andar dele). */
  talk(role: NpcRole, building: string): TalkResult {
    const mine = { ticket: formatTicket(this.ticket) };
    const say = (group: keyof typeof LINES, advanced = false, completed = false): TalkResult => ({
      line: { key: this.pick(group), params: mine },
      advanced,
      completed,
    });
    // Senha de outro prédio não vale aqui (o segurança não quer nem saber).
    if (role !== 'seguranca' && this.building && building !== this.building && this.step !== 'idle' && this.step !== 'done') {
      return say('wrongBuilding');
    }
    // Vários carimbos (I5): cada papel de STAMP_ROLES dá o seu, em qualquer ordem.
    if (this.step === 'stamp' && this.rules.stamps > 1 && STAMP_ROLES.includes(role) && building === this.building) {
      if (this.stamped.has(role)) return say('stampAgain');
      this.stamped.add(role);
      if (this.stamped.size >= this.rules.stamps) this.step = 'deliver';
      const group = role === 'assessor' ? 'stampAss' : role === 'secretaria' ? 'stampSec' : 'stampGuard';
      return { line: { key: this.pick(group), params: { ...mine, have: this.stamped.size, need: this.rules.stamps } }, advanced: true, completed: false };
    }
    switch (role) {
      case 'seguranca':
        return say('guardIdle');
      case 'secretaria':
        if (this.step === 'counter') return say('secToCounter');
        if (this.step === 'stamp' || this.step === 'deliver') return say('secToStamp');
        if (this.step === 'waiting') return say('secWrongDesk');
        return say('secIdle');
      case 'assessor':
        if (this.step === 'stamp') {
          this.step = 'deliver';
          return say('assStamped', true);
        }
        if (this.step === 'deliver' || this.step === 'done') return say('assIdle');
        return say('assNoProtocol');
      case 'protocolista':
        switch (this.step) {
          case 'idle':
            return say('protoNeedTicket');
          case 'waiting':
            return say('protoWaiting');
          case 'counter': {
            // "O sistema caiu" (I5): uma vez por atendimento, o balcão fica fora do ar por um tempo.
            if (this.rules.systemDownS > 0 && !this.systemWent) {
              this.systemWent = true;
              this.systemDownLeft = this.rules.systemDownS;
            }
            if (this.systemDownLeft > 0) return { line: { key: this.pick('protoSystemDown'), params: { ...mine, s: Math.ceil(this.systemDownLeft) } }, advanced: false, completed: false };
            this.step = 'stamp';
            return say(this.systemWent && this.rules.systemDownS > 0 ? 'protoSystemBack' : 'protoToStamp', true);
          }
          case 'stamp':
            if (this.rules.stamps > 1) return { line: { key: this.pick('protoStampsMissing'), params: { ...mine, have: this.stamped.size, need: this.rules.stamps } }, advanced: false, completed: false };
            return say('protoStampMissing');
          case 'deliver': {
            this.step = 'done';
            const r = say('protoDone', true, true);
            return r;
          }
          case 'done':
            return say('protoIdle');
        }
    }
  }

  /** Reclamação do segurança em rodízio (quem chama controla distância e intervalo). */
  securityLine(): NpcLine {
    return { key: this.pickList('guardRun', SECURITY_RUN_LINES) };
  }

  /** Dica da etapa atual para o aviso na tela, ou null. */
  hint(): NpcLine | null {
    if (this.step === 'stamp' && this.rules.stamps > 1) {
      return { key: 'interior.hint.stamps', params: { have: this.stamped.size, need: this.rules.stamps } };
    }
    const key = STEP_HINT_KEYS[this.step];
    return key ? { key, params: { ticket: formatTicket(this.ticket) } } : null;
  }

  /** Abandona o atendimento (fim do expediente, menu, novo dia). O painel continua a vida dele. */
  reset(): void {
    this.step = 'idle';
    this.building = '';
    this.ticket = 0;
    this.skipsLeft = 0;
    this.stamped.clear();
    this.systemDownLeft = 0;
    this.systemWent = false;
  }

  private pick(group: keyof typeof LINES): StringKey {
    return this.pickList(group, LINES[group]);
  }

  /** Rodízio determinístico por grupo: percorre a lista sem repetir em sequência. */
  private pickList(id: string, list: readonly StringKey[]): StringKey {
    const i = (this.rotation.get(id) ?? 0) % list.length;
    this.rotation.set(id, i + 1);
    return list[i];
  }
}
