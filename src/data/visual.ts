// Visual do jogador, montado na tela de personagem (src/hud/CharacterCreator.ts).
// Cada campo é um número: cor (0xrrggbb), posição na lista de opções ou nível de 0 a LEVELS. O conjunto vira
// um código curto de texto (encodeLook), que fica salvo nas preferências e viaja na entrada da sala; quem
// recebe refaz o mesmo cabeçudo com lookPersona(). Campo novo: acrescente em FIELDS e troque LOOK_VERSION.
import type { PlayerPersona } from './elenco';

/** Primeira letra do código. Código de outra versão é ignorado (volta ao visual sorteado). */
const LOOK_VERSION = 'a';
/** Passos dos controles deslizantes: 0 a LEVELS, com o meio no normal. */
export const LEVELS = 20;

export const LOOK_TABS = ['corpo', 'rosto', 'olhos', 'cabelo', 'roupa', 'acessorios'] as const;
export type LookTab = (typeof LOOK_TABS)[number];

const SKINS = [0xf6d9c3, 0xefcbb0, 0xecc3a2, 0xe0ac7d, 0xd9a27a, 0xc98e63, 0xb57e58, 0x9a6844, 0x8a5c40, 0x6f4a33, 0x553725, 0x3f281b] as const;
const HAIRS = [0x15100d, 0x2a1c14, 0x3a2618, 0x5a3a22, 0x6b4426, 0x8a5a2e, 0xb5652b, 0xd8a24a, 0xf0d48a, 0x8d8a86, 0xd9d6cf, 0xc23a3a, 0xe85d9c, 0x7b4bc9, 0x2f7fd0, 0x2fa866] as const;
const CLOTHES = [0x24262b, 0x4a4d55, 0x8d9199, 0xf1efe8, 0xe8dcc0, 0x5a4030, 0x8e2424, 0xd8442e, 0xe88a1a, 0xf2c23a, 0x2e7d32, 0x7cc04b, 0x1f8f8a, 0x1f7fa8, 0x22315c, 0x2f5fd0, 0x5e35b1, 0xa8326b, 0xf08db5] as const;
const IRISES = [0x3a2212, 0x5a3418, 0x8a5a22, 0x6b7a2e, 0x3f7a4a, 0x4a86b8, 0x5b7488, 0x7a4fb0, 0xb03a3a] as const;
const LIPS = [0xc23a48, 0x9a2438, 0xd8606a, 0xe07a9a, 0x7a2f5a, 0x4a2030, 0x8a4a38] as const;
const METALS = [0xe0b23a, 0xc9ccd2, 0xd08a62, 0x24262b, 0xd8442e, 0x2f5fd0, 0x2e7d32, 0xf08db5] as const;
/** Claras: o apelido é escrito sobre fundo escuro. */
const NAMES = [0x4fd1ff, 0xff9f43, 0x5fd35f, 0xff6fb3, 0xb388ff, 0xffd54f, 0xff6f6f, 0x6f9fff, 0x6fe8d0, 0xffffff] as const;

const color = (tab: LookTab, swatches: readonly number[]) => ({ kind: 'color', tab, swatches }) as const;
const level = (tab: LookTab) => ({ kind: 'level', tab }) as const;
const choice = <const O extends readonly string[]>(tab: LookTab, options: O) => ({ kind: 'choice', tab, options }) as const;

/** A ordem é a do código e a da tela. */
export const FIELDS = {
  skin: color('corpo', SKINS),
  height: level('corpo'),
  headSize: level('corpo'),
  belly: level('corpo'),
  chest: level('corpo'),
  slim: level('corpo'),
  waist: choice('corpo', ['reta', 'marcada']),

  head: choice('rosto', ['comprida', 'redonda', 'ovo', 'quadrada', 'pera', 'triangulo']),
  headWide: level('rosto'),
  noseWidth: level('rosto'),
  noseHeight: level('rosto'),
  noseTip: level('rosto'),
  ear: level('rosto'),
  mouth: choice('rosto', ['traco', 'dentes', 'aberta', 'lingua', 'batom']),
  lip: color('rosto', LIPS),
  mouthSize: level('rosto'),
  smile: level('rosto'),
  blush: level('rosto'),
  mark: choice('rosto', ['nenhum', 'sardas', 'pinta', 'cicatriz', 'curativo']),

  iris: color('olhos', IRISES),
  eyeSize: level('olhos'),
  eyeGap: level('olhos'),
  eyeOpen: level('olhos'),
  brow: level('olhos'),
  lashes: choice('olhos', ['nao', 'sim']),
  makeup: choice('olhos', ['nao', 'sim']),
  eyeShadow: color('olhos', CLOTHES),
  glasses: choice('olhos', ['nenhum', 'redondo', 'quadrado', 'escuro', 'aviador', 'gatinho', 'monoculo']),
  glassesColor: color('olhos', CLOTHES),

  hairStyle: choice('cabelo', ['careca', 'curto', 'topete', 'franja', 'cacheado', 'black', 'moicano', 'mullet', 'longo', 'capacete', 'coque', 'rabo', 'trancas', 'chiquinhas', 'lateral']),
  hair: color('cabelo', HAIRS),
  mustache: choice('cabelo', ['nenhum', 'fino', 'grosso', 'guidao', 'morsa']),
  beard: choice('cabelo', ['nenhum', 'rala', 'barbicha', 'cavanhaque', 'cheia', 'longa']),
  beardColor: color('cabelo', HAIRS),

  top: choice('roupa', ['terno', 'camisa', 'camiseta', 'futebol', 'moletom', 'jaqueta', 'colete', 'macacao', 'toga']),
  suit: color('roupa', CLOTHES),
  accent: color('roupa', CLOTHES),
  pattern: choice('roupa', ['liso', 'listras', 'faixas', 'xadrez', 'metade']),
  print: choice('roupa', ['nenhum', 'estrela', 'coracao', 'raio', 'bola', 'losango']),
  printColor: color('roupa', CLOTHES),
  neck: choice('roupa', ['nenhum', 'gravata', 'borboleta']),
  tie: color('roupa', CLOTHES),
  bottom: choice('roupa', ['calca', 'bermuda', 'saia']),
  pants: color('roupa', CLOTHES),
  shoeStyle: choice('roupa', ['sapato', 'tenis', 'bota', 'chinelo']),
  shoes: color('roupa', CLOTHES),

  hat: choice('acessorios', ['nenhum', 'bone', 'quepe', 'cartola', 'panama', 'cangaceiro', 'gorro', 'obra', 'coroa', 'festa', 'fone', 'laco']),
  hatColor: color('acessorios', CLOTHES),
  accessory: choice('acessorios', ['nenhum', 'cracha', 'corrente', 'cachecol', 'mochila', 'bolsa', 'capa']),
  accessoryColor: color('acessorios', CLOTHES),
  earring: choice('acessorios', ['nao', 'sim']),
  earringColor: color('acessorios', METALS),
  watch: choice('acessorios', ['nao', 'sim']),
  watchColor: color('acessorios', METALS),
  gloves: choice('acessorios', ['nao', 'sim']),
  glovesColor: color('acessorios', CLOTHES),
  nameColor: color('acessorios', NAMES),
} as const;

export type FieldKey = keyof typeof FIELDS;
export type Look = Record<FieldKey, number>;
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];

type ChoiceKey = { [K in FieldKey]: (typeof FIELDS)[K] extends { kind: 'choice' } ? K : never }[FieldKey];
type OptionOf<K extends ChoiceKey> = (typeof FIELDS)[K] extends { options: readonly (infer O)[] } ? O : never;

function option<K extends ChoiceKey>(l: Look, key: K): OptionOf<K> {
  const { options } = FIELDS[key];
  return (options[l[key]] ?? options[0]) as OptionOf<K>;
}

const SHIRT_TOPS: readonly string[] = ['terno', 'camisa', 'jaqueta', 'colete', 'toga'];

/** O campo muda alguma coisa com as escolhas atuais? (a tela esconde os que não mudam) */
export function fieldApplies(l: Look, key: FieldKey): boolean {
  switch (key) {
    case 'lip': return option(l, 'mouth') === 'batom';
    case 'eyeShadow': return option(l, 'makeup') === 'sim';
    case 'glassesColor': return option(l, 'glasses') !== 'nenhum';
    case 'hair': return true; // a sobrancelha usa a mesma cor, até no careca
    case 'beardColor': return option(l, 'beard') !== 'nenhum' || option(l, 'mustache') !== 'nenhum';
    case 'accent': return option(l, 'pattern') !== 'liso' || option(l, 'top') !== 'camiseta';
    case 'print': return !SHIRT_TOPS.includes(option(l, 'top')) && option(l, 'top') !== 'macacao';
    case 'printColor': return fieldApplies(l, 'print') && option(l, 'print') !== 'nenhum';
    case 'neck': return SHIRT_TOPS.includes(option(l, 'top'));
    case 'tie': return fieldApplies(l, 'neck') && option(l, 'neck') !== 'nenhum';
    case 'bottom': return option(l, 'top') !== 'toga';
    case 'hatColor': return option(l, 'hat') !== 'nenhum';
    case 'accessoryColor': return option(l, 'accessory') !== 'nenhum';
    case 'earringColor': return option(l, 'earring') === 'sim';
    case 'watchColor': return option(l, 'watch') === 'sim';
    case 'glovesColor': return option(l, 'gloves') === 'sim';
    default: return true;
  }
}

// ---------------------------------------------------------------- código

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function encodeLook(l: Look): string {
  let out = LOOK_VERSION;
  for (const key of FIELD_KEYS) {
    const v = l[key];
    if (FIELDS[key].kind === 'color') for (const shift of [18, 12, 6, 0]) out += ALPHABET[(v >> shift) & 63];
    else out += ALPHABET[v & 63];
  }
  return out;
}

/** Lê o código de um visual (o próprio, salvo, ou o de outro jogador). Null se não for um código válido. */
export function decodeLook(code: string | null | undefined): Look | null {
  if (!code || code[0] !== LOOK_VERSION) return null;
  const look = {} as Look;
  let i = 1;
  const next = () => ALPHABET.indexOf(code[i++] ?? '?');
  for (const key of FIELD_KEYS) {
    const f = FIELDS[key];
    if (f.kind === 'color') {
      let v = 0;
      for (let k = 0; k < 4; k++) {
        const d = next();
        if (d < 0) return null;
        v = v * 64 + d;
      }
      look[key] = v;
    } else {
      const v = next();
      if (v < 0 || v > (f.kind === 'level' ? LEVELS : f.options.length - 1)) return null;
      look[key] = v;
    }
  }
  return i === code.length ? look : null;
}

// ---------------------------------------------------------------- do visual ao cabeçudo

export function lookPersona(l: Look): PlayerPersona {
  /** Nível → valor: `mid` no meio do controle, `min` e `max` nas pontas. */
  const range = (key: FieldKey, min: number, mid: number, max: number) => {
    const u = l[key] / LEVELS;
    return u < 0.5 ? min + (mid - min) * u * 2 : mid + (max - mid) * (u - 0.5) * 2;
  };
  const unit = (key: FieldKey) => l[key] / LEVELS;
  const some = <K extends ChoiceKey>(key: K): Exclude<OptionOf<K>, 'nenhum' | 'liso'> | undefined => {
    const v = option(l, key);
    return v === 'nenhum' || v === 'liso' || !fieldApplies(l, key) ? undefined : (v as Exclude<OptionOf<K>, 'nenhum' | 'liso'>);
  };
  const yes = (key: ChoiceKey) => option(l, key) === 'sim';
  const glasses = some('glasses');
  const mustache = some('mustache');
  const neck = some('neck');
  return {
    id: `visual-${encodeLook(l)}`,
    color: cssColor(l.nameColor),
    skin: l.skin,
    height: range('height', 0.86, 1, 1.12),
    headSize: range('headSize', 0.82, 1, 1.22),
    belly: unit('belly'),
    chest: unit('chest'),
    slim: unit('slim'),
    feminine: option(l, 'waist') === 'marcada',
    head: option(l, 'head'),
    headWide: range('headWide', 0.84, 1, 1.2),
    nose: [range('noseWidth', 0.6, 1.05, 1.9), range('noseHeight', 0.55, 1.05, 1.9), range('noseTip', 0.5, 1.1, 2)],
    ear: range('ear', 0.5, 1.05, 1.9),
    mouth: option(l, 'mouth'),
    lip: l.lip,
    mouthSize: range('mouthSize', 0.6, 1, 1.45),
    smile: range('smile', -1, 0.25, 1.3),
    blush: range('blush', 0, 1, 2.6),
    mark: some('mark'),
    iris: l.iris,
    eyeSize: range('eyeSize', 0.75, 1, 1.32),
    eyeGap: range('eyeGap', 0.86, 1, 1.22),
    eyeOpen: range('eyeOpen', -1, 0, 1),
    brow: range('brow', 0.4, 1.1, 2.2),
    lashes: yes('lashes'),
    eyeShadow: yes('makeup') ? l.eyeShadow : undefined,
    glasses: !!glasses,
    glassesStyle: glasses,
    glassesColor: l.glassesColor,
    hairStyle: option(l, 'hairStyle'),
    hair: l.hair,
    mustache: !!mustache,
    mustacheStyle: mustache,
    beard: some('beard'),
    beardColor: l.beardColor,
    top: option(l, 'top'),
    suit: l.suit,
    accent: l.accent,
    pattern: some('pattern'),
    print: some('print'),
    printColor: l.printColor,
    tie: neck ? l.tie : undefined,
    bowtie: neck === 'borboleta',
    bottom: option(l, 'bottom'),
    pants: l.pants,
    shoeStyle: option(l, 'shoeStyle'),
    shoes: l.shoes,
    hat: some('hat'),
    hatColor: l.hatColor,
    accessory: some('accessory'),
    accessoryColor: l.accessoryColor,
    earring: yes('earring') ? l.earringColor : undefined,
    watch: yes('watch') ? l.watchColor : undefined,
    gloves: yes('gloves') ? l.glovesColor : undefined,
  };
}

export const cssColor = (v: number) => `#${v.toString(16).padStart(6, '0')}`;

// ---------------------------------------------------------------- sorteio

/** Chance de cada enfeite aparecer no sorteio (senão, fica na primeira opção da lista). */
const RARE: Partial<Record<FieldKey, number>> = {
  mark: 0.3, lashes: 0.35, makeup: 0.15, glasses: 0.35, mustache: 0.25, beard: 0.3, pattern: 0.3, print: 0.5,
  neck: 0.65, bottom: 0.35, hat: 0.45, accessory: 0.4, earring: 0.25, watch: 0.3, gloves: 0.12, mouth: 0.5,
};

/** Um visual inteiro ao acaso, com cores das paletas e medidas mais perto do meio que das pontas. */
export function randomLook(random: () => number = Math.random): Look {
  const look = {} as Look;
  for (const key of FIELD_KEYS) {
    const f = FIELDS[key];
    if (f.kind === 'color') look[key] = f.swatches[Math.floor(random() * f.swatches.length)];
    else if (f.kind === 'level') look[key] = Math.round(((random() + random()) / 2) * LEVELS);
    else {
      const rare = RARE[key];
      if (rare === undefined) look[key] = Math.floor(random() * f.options.length);
      else look[key] = random() < rare ? 1 + Math.floor(random() * (f.options.length - 1)) : 0;
    }
  }
  // Barriga, peito e magreza somadas deformam o corpo: no sorteio, no máximo uma delas de cada vez.
  const body = (['belly', 'chest', 'slim'] as const)[Math.floor(random() * 3)];
  for (const key of ['belly', 'chest', 'slim'] as const) look[key] = key === body ? Math.round(random() * LEVELS) : 0;
  // A barba acompanha o cabelo, e a sobrancelha já usa a cor dele.
  look.beardColor = look.hair;
  return look;
}
