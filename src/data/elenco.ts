// Elenco "cabeçudo": o mesmo dos vídeos do Brasil por Dentro (caras em oficina/motor-3d/caras-do-canal.js e
// cores em oficina/config/elenco/). Aqui só dados; quem desenha é src/player/cabecudo.ts.
// Mudou alguém nos vídeos? Mude aqui também, para o jogo e o canal continuarem com a mesma cara.

export type HeadShape = 'comprida' | 'pera' | 'triangulo' | 'quadrada' | 'redonda' | 'ovo';
export type HairStyle =
  | 'topete' | 'curto' | 'lateral' | 'careca' | 'capacete' | 'coque' | 'rabo'
  | 'franja' | 'black' | 'cacheado' | 'moicano' | 'longo' | 'mullet' | 'trancas' | 'chiquinhas';
export type MustacheStyle = 'grosso' | 'fino' | 'guidao' | 'morsa';
export type BeardStyle = 'rala' | 'cavanhaque' | 'barbicha' | 'cheia' | 'longa';
export type GlassesStyle = 'redondo' | 'quadrado' | 'escuro' | 'aviador' | 'gatinho' | 'monoculo';
export type MouthStyle = 'traco' | 'dentes' | 'aberta' | 'lingua' | 'batom';
export type MarkStyle = 'sardas' | 'pinta' | 'cicatriz' | 'curativo';
export type TopStyle = 'terno' | 'camisa' | 'camiseta' | 'futebol' | 'moletom' | 'jaqueta' | 'colete' | 'macacao' | 'toga';
export type PatternStyle = 'listras' | 'faixas' | 'xadrez' | 'metade';
export type PrintStyle = 'estrela' | 'coracao' | 'raio' | 'bola' | 'losango';
export type BottomStyle = 'calca' | 'bermuda' | 'saia';
export type ShoeStyle = 'sapato' | 'tenis' | 'bota' | 'chinelo';
export type HatStyle = 'bone' | 'quepe' | 'cartola' | 'panama' | 'cangaceiro' | 'gorro' | 'obra' | 'coroa' | 'festa' | 'fone' | 'laco';
export type AccessoryStyle = 'cracha' | 'corrente' | 'cachecol' | 'mochila' | 'bolsa' | 'capa';

export interface Persona {
  id: string;
  /** Cores (hex). */
  skin: number;
  suit: number;
  pants: number;
  hair: number;
  shoes: number;
  /** Gravata; sem ela, só o decote da camisa. */
  tie?: number;
  iris?: number;
  head: HeadShape;
  hairStyle: HairStyle;
  /** Nariz: largura, altura e ponta (1 = médio). */
  nose: readonly [number, number, number];
  /** Tamanho da orelha e grossura da sobrancelha (1 = médio). */
  ear: number;
  brow: number;
  mustache?: boolean;
  glasses?: boolean;
  /** Boca parada: −1 (emburrado) a 1 (sorriso). */
  smile: number;
  /** Corpo, de 0 a 1. */
  belly?: number;
  chest?: number;
  slim?: number;
  /** Cintura marcada e quadril mais largo. */
  feminine?: boolean;

  // Daqui para baixo, só o que o jogador monta na tela de personagem (src/data/visual.ts). Sem o campo, o
  // desenho é o do elenco dos vídeos: terno, calça e sapato.
  /** Escala do corpo inteiro (só em pé), da cabeça e da largura do rosto (1 = elenco). */
  height?: number;
  headSize?: number;
  headWide?: number;
  /** Bochecha corada (1 = elenco). */
  blush?: number;
  mark?: MarkStyle;
  /** Tamanho e afastamento dos olhos (1 = elenco); pálpebra de −1 (sono) a 1 (susto). */
  eyeSize?: number;
  eyeGap?: number;
  eyeOpen?: number;
  /** Cor da pálpebra maquiada. */
  eyeShadow?: number;
  lashes?: boolean;
  mustacheStyle?: MustacheStyle;
  beard?: BeardStyle;
  beardColor?: number;
  glassesStyle?: GlassesStyle;
  glassesColor?: number;
  mouth?: MouthStyle;
  mouthSize?: number;
  lip?: number;
  /** Roupa de cima (a cor é `suit`) e a segunda cor: camisa por baixo, estampa, punho. */
  top?: TopStyle;
  accent?: number;
  pattern?: PatternStyle;
  print?: PrintStyle;
  printColor?: number;
  /** A gravata (`tie`) é borboleta. */
  bowtie?: boolean;
  bottom?: BottomStyle;
  shoeStyle?: ShoeStyle;
  hat?: HatStyle;
  hatColor?: number;
  accessory?: AccessoryStyle;
  accessoryColor?: number;
  earring?: number;
  watch?: number;
  gloves?: number;
}

/** A mesma pessoa sentada num carro: tira o que não cabe entre o banco e o teto. */
export function seatedPersona(p: Persona): Persona {
  const tallHat = p.hat !== undefined && p.hat !== 'fone' && p.hat !== 'laco' && p.hat !== 'bone' && p.hat !== 'quepe';
  const bulky = p.accessory === 'mochila' || p.accessory === 'capa';
  if (!tallHat && !bulky) return p;
  return { ...p, id: `${p.id}~sentado`, hat: tallHat ? undefined : p.hat, accessory: bulky ? undefined : p.accessory };
}

const BLACK_SHOES = 0x1c1b1d;

export const ELENCO = {
  josue: {
    id: 'josue', skin: 0xc98e63, suit: 0x24262b, pants: 0x24262b, hair: 0x231913, shoes: BLACK_SHOES, tie: 0x7a2030,
    head: 'comprida', hairStyle: 'topete', nose: [1.05, 1.25, 1.25], ear: 1.35, brow: 1.25, smile: 0.45, slim: 0.55,
  },
  caixeta: {
    id: 'caixeta', skin: 0xcf9468, suit: 0xe8dcc0, pants: 0xe8dcc0, hair: 0x8d8a86, shoes: 0x6b4a2e, tie: 0x8a6a1f,
    head: 'pera', hairStyle: 'lateral', nose: [1.5, 1, 1.35], ear: 1.1, brow: 1.5, mustache: true, smile: 0.35, belly: 1,
  },
  tiburcio: {
    id: 'tiburcio', skin: 0xd9a27a, suit: 0x22315c, pants: 0x22315c, hair: 0x9a9793, shoes: BLACK_SHOES, tie: 0x8e2424,
    head: 'quadrada', hairStyle: 'lateral', nose: [1.25, 0.8, 1], ear: 1, brow: 1.8, smile: -0.35, chest: 0.9, belly: 0.35,
  },
  clotilde: {
    id: 'clotilde', skin: 0xecc3a2, suit: 0x4a4d55, pants: 0x4a4d55, hair: 0x5a3a22, shoes: BLACK_SHOES, iris: 0x4d6b52,
    head: 'triangulo', hairStyle: 'capacete', nose: [0.7, 1.35, 1.5], ear: 0.8, brow: 0.7, glasses: true, smile: -0.2, slim: 0.4, feminine: true,
  },
  anselmo: {
    id: 'anselmo', skin: 0x8a5c40, suit: 0x5a4030, pants: 0x5a4030, hair: 0x17110e, shoes: BLACK_SHOES, tie: 0xc07a2a,
    head: 'quadrada', hairStyle: 'curto', nose: [1.55, 1, 1.15], ear: 0.9, brow: 1.3, mustache: true, smile: 0.5, chest: 0.7,
  },
  dulce: {
    id: 'dulce', skin: 0xb57e58, suit: 0x3f4a30, pants: 0x3f4a30, hair: 0x2a211c, shoes: BLACK_SHOES,
    head: 'pera', hairStyle: 'coque', nose: [0.85, 0.8, 0.9], ear: 0.8, brow: 0.8, smile: 0.4, belly: 0.35, feminine: true,
  },
  euclides: {
    id: 'euclides', skin: 0xefcbb0, suit: 0x7d8087, pants: 0x7d8087, hair: 0xb9b6b0, shoes: BLACK_SHOES, tie: 0x3b4a63, iris: 0x5b7488,
    head: 'comprida', hairStyle: 'lateral', nose: [1, 1.7, 1.7], ear: 1.5, brow: 1.4, glasses: true, smile: -0.3, slim: 0.8,
  },
  protocolista: {
    id: 'protocolista', skin: 0xd8a47e, suit: 0x3a4660, pants: 0x2d3444, hair: 0x4a3626, shoes: BLACK_SHOES, tie: 0x4f6b3a,
    head: 'triangulo', hairStyle: 'topete', nose: [0.85, 1.5, 1.2], ear: 1.6, brow: 0.9, glasses: true, smile: -0.1, slim: 1,
  },
  secretaria: {
    id: 'secretaria', skin: 0xc08a66, suit: 0x6a4038, pants: 0x33303a, hair: 0x1f1713, shoes: BLACK_SHOES, iris: 0x6b4a1e,
    head: 'comprida', hairStyle: 'rabo', nose: [0.7, 0.8, 1], ear: 0.75, brow: 0.65, smile: 0.1, slim: 0.3, feminine: true,
  },
  // Só no jogo (os vídeos ainda não usam os dois).
  assessor: {
    id: 'assessor', skin: 0xe0ac7d, suit: 0x3b5a57, pants: 0x2b3a3a, hair: 0x6b4426, shoes: BLACK_SHOES, tie: 0xb8862b,
    head: 'pera', hairStyle: 'curto', nose: [0.9, 1.1, 1], ear: 1.2, brow: 1, smile: 0.6, belly: 0.5,
  },
  seguranca: {
    id: 'seguranca', skin: 0x6f4a33, suit: 0x33363f, pants: 0x26282e, hair: 0x15100d, shoes: BLACK_SHOES, tie: 0x20222a,
    head: 'quadrada', hairStyle: 'careca', nose: [1.35, 0.9, 1], ear: 0.85, brow: 1.6, smile: -0.5, chest: 1,
  },
} as const satisfies Record<string, Persona>;

export type ElencoId = keyof typeof ELENCO;

/** Personagem pelo id do jogo ou do catálogo do Studio (`atendimento.protocolista` → protocolista). */
export function persona(id: string): Persona | undefined {
  return (ELENCO as Record<string, Persona>)[id.replace(/^atendimento\./, '')];
}

/**
 * Jogadores remotos (multiplayer e visitantes da vitrine): caras próprias e terno colorido, para ninguém ser
 * confundido com o Josué. `color` é o destaque (apelido, minimapa).
 */
export type PlayerPersona = Persona & { color: string };

const remote = (n: number, suit: number, color: string, p: Omit<Persona, 'id' | 'suit' | 'pants' | 'shoes'>): PlayerPersona => ({
  id: `jogador-${n}`, suit, pants: suit, shoes: BLACK_SHOES, color, ...p,
});

export const REMOTE_PERSONAS: readonly PlayerPersona[] = [
  remote(0, 0x1f7fa8, '#4fd1ff', { skin: 0xe0ac7d, hair: 0x3a2618, tie: 0xf2e6c8, head: 'quadrada', hairStyle: 'topete', nose: [1.1, 1, 1], ear: 1.1, brow: 1.2, smile: 0.6 }),
  remote(1, 0xb35c14, '#ff9f43', { skin: 0x8d5a3c, hair: 0x17110e, head: 'comprida', hairStyle: 'coque', nose: [0.9, 0.9, 1], ear: 0.8, brow: 0.75, smile: 0.5, feminine: true, slim: 0.4 }),
  remote(2, 0x2e7d32, '#5fd35f', { skin: 0xd9a27a, hair: 0x6b4426, tie: 0xf2c94c, head: 'pera', hairStyle: 'curto', nose: [1.4, 1, 1.2], ear: 1.2, brow: 1.3, smile: 0.5, mustache: true, belly: 0.8 }),
  remote(3, 0xa8326b, '#ff6fb3', { skin: 0xecc3a2, hair: 0x2a1c14, head: 'triangulo', hairStyle: 'capacete', nose: [0.75, 1.1, 1.2], ear: 0.8, brow: 0.8, smile: 0.5, feminine: true, slim: 0.3 }),
  remote(4, 0x5e35b1, '#b388ff', { skin: 0x6f4a33, hair: 0x15100d, tie: 0xe8dcc0, head: 'comprida', hairStyle: 'curto', nose: [1.3, 1.1, 1.1], ear: 1, brow: 1.2, smile: 0.6, slim: 0.6, glasses: true }),
  remote(5, 0xa8801a, '#ffd54f', { skin: 0xc68a5e, hair: 0x8d8a86, tie: 0x5a2030, head: 'quadrada', hairStyle: 'lateral', nose: [1.2, 1.3, 1.3], ear: 1.3, brow: 1.5, smile: 0.3, belly: 0.5 }),
  remote(6, 0x8e2424, '#ff6f6f', { skin: 0xb57e58, hair: 0x1f1713, head: 'pera', hairStyle: 'rabo', nose: [0.85, 0.85, 0.95], ear: 0.8, brow: 0.8, smile: 0.6, feminine: true }),
  remote(7, 0x24478e, '#6f9fff', { skin: 0xefcbb0, hair: 0xb5652b, tie: 0x8e2424, head: 'triangulo', hairStyle: 'topete', nose: [0.9, 1.4, 1.3], ear: 1.5, brow: 1, smile: 0.5, slim: 0.9 }),
];

/**
 * Visual estável de um jogador, derivado só do id (o mesmo em todos os clientes, sem trafegar nada).
 * Os ids da sala nascem em sequência, então vizinhos de sala caem em caras e cores vizinhas — diferentes.
 */
export function personaForPlayer(id: number): PlayerPersona {
  return REMOTE_PERSONAS[Math.abs(Math.floor(id)) % REMOTE_PERSONAS.length];
}

const VARIANT_SKINS = [0x8d5a3c, 0xe0ac7d, 0x6f4a33, 0xecc3a2, 0xc68a5e];
const VARIANT_SUITS = [0x4a4d55, 0x5a4030, 0x3f4a30, 0x2f4a66, 0x5b4663];
const VARIANT_HEADS: readonly HeadShape[] = ['quadrada', 'pera', 'comprida', 'triangulo'];

/** Outra pessoa no mesmo papel (dois seguranças no mesmo saguão não são gêmeos). `n` = 0 é o próprio. */
export function variantOf(p: Persona, n: number): Persona {
  if (n <= 0) return p;
  const suit = VARIANT_SUITS[(n - 1) % VARIANT_SUITS.length];
  return {
    ...p,
    id: `${p.id}~${n}`,
    skin: VARIANT_SKINS[(n - 1) % VARIANT_SKINS.length],
    suit,
    pants: suit,
    head: VARIANT_HEADS[(n - 1 + VARIANT_HEADS.indexOf(p.head) + 1) % VARIANT_HEADS.length],
    nose: [p.nose[0] * (n % 2 ? 1.2 : 0.85), p.nose[1] * (n % 2 ? 0.85 : 1.2), p.nose[2]],
    glasses: n % 2 ? !p.glasses : p.glasses,
  };
}
