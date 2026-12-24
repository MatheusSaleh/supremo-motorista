import type { EpisodeCard } from './episode';

export function paintCard(
  ctx: CanvasRenderingContext2D,
  card: EpisodeCard,
  width: number,
  height: number,
  format: 'vertical' | 'horizontal',
): void {
  const pad = Math.round(width * 0.08);
  const boxWidth = width - pad * 2;
  const top = Math.round(height * (format === 'vertical' ? 0.1 : 0.08));
  const title = card.kind === 'gazeta' ? (card.title ?? 'GAZETA DA TESOURINHA · Edição extra') : (card.title ?? 'Exemplo didático');
  ctx.font = `700 ${Math.round(height * 0.018)}px Georgia, serif`;
  const titleLines = wrap(ctx, title, boxWidth - 36);
  ctx.font = `${Math.round(height * 0.022)}px Georgia, serif`;
  const bodyLines = wrap(ctx, card.text, boxWidth - 36);
  const line = Math.round(height * 0.03);
  const boxHeight = 28 + (titleLines.length + bodyLines.length) * line;
  ctx.fillStyle = card.kind === 'gazeta' ? '#f4efe1' : '#fff8e8';
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 3;
  ctx.fillRect(pad, top, boxWidth, boxHeight);
  ctx.strokeRect(pad, top, boxWidth, boxHeight);
  ctx.strokeRect(pad + 6, top + 6, boxWidth - 12, boxHeight - 12);
  ctx.fillStyle = '#1c1c1c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let y = top + 16;
  ctx.font = `700 ${Math.round(height * 0.018)}px Georgia, serif`;
  for (const row of titleLines) {
    ctx.fillText(row, width / 2, y);
    y += line;
  }
  ctx.font = `${Math.round(height * 0.022)}px Georgia, serif`;
  for (const row of bodyLines) {
    ctx.fillText(row, width / 2, y);
    y += line;
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}
