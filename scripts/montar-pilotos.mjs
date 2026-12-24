// Monta os JSON dos pilotos a partir das durações das vozes temporárias.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lines = JSON.parse(readFileSync(join(root, 'scripts/vozes-pilotos.json'), 'utf8'));
const durations = JSON.parse(readFileSync(join(root, 'scripts/vozes-pilotos-duracao.json'), 'utf8').replace(/^\uFEFF/, ''));
const durationOf = new Map(durations.map((item) => [`${item.episode}/${item.file}`, item.seconds]));

const speakers = {
  josue: 'Josué',
  caixeta: 'Caixeta',
  dulce: 'Dulce',
  protocolista: 'Protocolista',
  secretaria: 'Secretaria',
};

const stages = {
  'juros-gorjeta': bancoStage('caixeta', 'Caixeta'),
  'caixeta-inflacao': bancoStage('caixeta', 'Caixeta'),
  'ministro-atrasado': bancoStage('dulce', 'Dulce'),
  'carimbo-do-carimbo': sidewalkStage('reparticao', 'atendimento.protocolista', [529.6, 0, 735.5], [532.3, 0, 736.7], [534.7, 0, 738.5], [525.0, 0, 733.6]),
  'sistema-caiu': sidewalkStage('reparticao', 'atendimento.secretaria', [529.6, 0, 735.5], [532.3, 0, 736.7], [534.7, 0, 738.5], [525.0, 0, 733.6]),
  'gazeta-obra': sidewalkStage('jornal', null, [489.2, 0, 897.5], [491.8, 0, 899.0], null, [484.8, 0, 895.7]),
};

function bancoStage(partner, partnerName) {
  return sidewalkStage('banco', partner, [511.4, 0, 827.3], [515.5, 0, 828.6], [516.7, 0, 831.8], [507.2, 0, 826.8], partnerName);
}

function sidewalkStage(location, partner, josueFrom, josueTo, partnerAt, carAt) {
  return { location, partner, josueFrom, josueTo, partnerAt, carAt };
}

const cards = {
  'juros-gorjeta': [{ after: 3, kind: 'nota', title: 'Exemplo didático', text: 'Não é taxa de mercado: 100 rende 1. No mês seguinte, esse 1 também rende.' }],
  'caixeta-inflacao': [{ after: 4, kind: 'nota', title: 'Número de piada', text: 'O copo passa de 2 para 3. Não é índice oficial.' }],
  'gazeta-obra': [
    { after: 0, kind: 'gazeta', title: 'GAZETA DA TESOURINHA · Edição extra', text: 'Obra de seis meses vira seis anos, e o tapume pede aposentadoria.' },
    { after: 4, kind: 'gazeta', title: 'GAZETA DA TESOURINHA · Dia seguinte', text: 'Tapume ganha crachá e passa a fiscalizar a própria obra.' },
  ],
};

const effects = {
  'carimbo-do-carimbo': [{ after: 6, src: 'audio/ui/confirm.ogg', volume: 0.55 }, { after: 7, src: 'audio/ui/click.ogg', volume: 0.5 }],
  'sistema-caiu': [{ after: 0, src: 'audio/ui/error.ogg', volume: 0.45 }],
};

function round(value) {
  return Math.round(value * 100) / 100;
}

function partnerSpeaker(character) {
  if (character === 'atendimento.protocolista') return 'protocolista';
  if (character === 'atendimento.secretaria') return 'secretaria';
  return character;
}

function conversationMarks(stage, dialogue, who) {
  const josue = who === 'Josué';
  const at = josue ? stage.josueTo : stage.partnerAt;
  const face = josue ? 0.12 : 3.18;
  const marks = josue
    ? [
      { t: 0, action: 'walk', at: stage.josueFrom, to: stage.josueTo },
      { t: 2.3, action: 'idle', at, yaw: 0.15 },
    ]
    : [{ t: 0, action: 'idle', at, yaw: 3.2 }];
  const push = (t, action, yaw) => {
    if (marks.some((mark) => mark.t === t)) return;
    marks.push({ t, action, at, yaw });
  };
  const opening = dialogue[0];
  if (opening && opening.end > 2.55) push(2.55, opening.speaker === who ? 'wave' : 'idle', face);
  for (const cue of dialogue) {
    if (cue.t < 2.7) continue;
    push(cue.t, cue.speaker === who ? 'wave' : 'idle', face);
    const settle = round(Math.min(cue.end - 0.08, cue.t + 1.45));
    if (settle > cue.t + 0.3) push(settle, 'idle', josue ? 0.1 : 3.22);
  }
  return marks;
}

const grounds = { banco: 54.15, reparticao: 51.48, jornal: 56.83 };

function cameras(stage, cues) {
  const ground = grounds[stage.location];
  const eye = ground + 1.9;
  const face = ground + 1.55;
  const wide = stage.location === 'banco'
    ? {
      vertical: { position: [500.4, 56.9, 828.8], target: [516.2, 55.9, 830.0], fov: 54 },
      horizontal: { position: [498.8, 56.55, 828.2], target: [517.2, 55.75, 830.1], fov: 36 },
    }
    : {
      vertical: { position: [stage.josueFrom[0] - 8, ground + 2.5, stage.josueFrom[2] + 0.8], target: [stage.josueTo[0] + 1.2, face, stage.josueTo[2] + 0.8], fov: 52 },
      horizontal: { position: [stage.josueFrom[0] - 10, ground + 2.2, stage.josueFrom[2] + 0.4], target: [stage.josueTo[0] + 1.6, face, stage.josueTo[2] + 0.8], fov: 34 },
    };
  const close = (who, format) => {
    if (stage.location === 'banco') {
      const josue = who === 'Josué' || !stage.partnerAt;
      return format === 'vertical'
        ? (josue
          ? { position: [513.9, 56.14, 830.85], target: [515.5, 56.04, 828.6], fov: 42 }
          : { position: [514.15, 56.14, 829.05], target: [516.65, 56.04, 831.7], fov: 42 })
        : (josue
          ? { position: [513.4, 56.02, 830.7], target: [515.5, 55.96, 828.6], fov: 32 }
          : { position: [513.7, 56.02, 829.25], target: [516.65, 55.96, 831.7], fov: 32 });
    }
    const at = who === 'Josué' || !stage.partnerAt ? stage.josueTo : stage.partnerAt;
    return {
      position: [at[0] - 2.3, eye, at[2] + (who === 'Josué' || !stage.partnerAt ? 1.8 : -1.6)],
      target: [at[0], face, at[2]],
      fov: format === 'vertical' ? 40 : 30,
    };
  };
  const tracks = { vertical: [], horizontal: [] };
  for (const format of ['vertical', 'horizontal']) {
    tracks[format].push({ time: 0, ...wide[format], transition: 'cut' });
    const opening = cues.find((cue) => cue.t <= 2.4 && cue.end > 2.4) ?? cues[0];
    tracks[format].push({ time: 2.4, ...close(opening.speaker, format), transition: 'cut' });
    for (const cue of cues) {
      if (cue.t < 2.5) continue;
      tracks[format].push({ time: round(Math.max(2.5, cue.t - 0.15)), ...close(cue.speaker, format), transition: 'cut' });
    }
  }
  return tracks;
}

const grouped = new Map();
for (const line of lines) {
  if (!grouped.has(line.episode)) grouped.set(line.episode, []);
  grouped.get(line.episode).push(line);
}

for (const [id, episodeLines] of grouped) {
  const stage = stages[id];
  let cursor = 0.45;
  const dialogue = episodeLines.map((line) => {
    const seconds = durationOf.get(`${id}/${line.file}`);
    const cue = {
      t: round(cursor),
      end: round(cursor + seconds + 0.12),
      speaker: speakers[line.speaker],
      text: line.text,
      voice: `audio/studio/${id}/${line.file}`,
    };
    cursor = cue.end + 0.32;
    return cue;
  });
  const duration = round(cursor + 0.8);
  const episodeCards = (cards[id] ?? []).map((card) => {
    const cue = dialogue[card.after] ?? dialogue.at(-1);
    return { t: cue.t, end: Math.min(duration, cue.end + 0.4), kind: card.kind, title: card.title, text: card.text };
  });
  const episodeEffects = (effects[id] ?? []).map((effect) => ({
    t: dialogue[effect.after]?.t ?? 0.2,
    src: effect.src,
    volume: effect.volume,
  }));
  const actors = [{
    id: 'motorista',
    character: 'josue',
    marks: conversationMarks(stage, dialogue, 'Josué'),
  }];
  if (stage.partner && stage.partnerAt) {
    actors.push({
      id: 'parceiro',
      character: stage.partner,
      marks: conversationMarks(stage, dialogue, speakers[partnerSpeaker(stage.partner)]),
    });
  }
  const episode = {
    schema: 'supremo-studio/episode-v1',
    id,
    kind: 'short',
    title: {
      'juros-gorjeta': 'Juros explicados em gorjeta',
      'carimbo-do-carimbo': 'O carimbo do carimbo',
      'ministro-atrasado': 'O ministro atrasado',
      'sistema-caiu': 'O sistema caiu',
      'caixeta-inflacao': 'Caixeta explica inflação',
      'gazeta-obra': 'Gazeta: obra de seis meses',
    }[id],
    duration,
    location: stage.location,
    actors,
    vehicles: [{ id: 'fusao', marks: [{ t: 0, at: stage.carAt, yaw: 0.35 }] }],
    cameras: cameras(stage, dialogue),
    dialogue,
    cards: episodeCards,
    audio: {
      music: 'audio/music/bossa_town.mp3',
      volume: 0.14,
      effects: episodeEffects.length ? episodeEffects : undefined,
    },
  };
  writeFileSync(join(root, 'public/studio/episodes', `${id}.json`), `${JSON.stringify(episode, null, 2)}\n`);
  console.log(`${id} ${duration}s ${dialogue.length} falas`);
}
