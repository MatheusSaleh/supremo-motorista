import { toSrt, type Episode } from './episode';

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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

export async function recordEpisodeVideo(options: {
  source: HTMLCanvasElement;
  episode: Episode;
  format: 'vertical' | 'horizontal';
  width: number;
  height: number;
  seek: (time: number) => void;
  captionAt: (time: number) => string;
  signal: AbortSignal;
}): Promise<void> {
  const { source, episode, format, width, height, seek, captionAt, signal } = options;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar o quadro do vídeo.');

  const stream = canvas.captureStream(30);
  const audio = episode.audio?.music ? new Audio(`${import.meta.env.BASE_URL}${episode.audio.music}`) : null;
  let audioContext: AudioContext | undefined;
  if (audio) {
    audio.volume = episode.audio?.volume ?? 0.16;
    audioContext = new AudioContext();
    const sourceNode = audioContext.createMediaElementSource(audio);
    const dest = audioContext.createMediaStreamDestination();
    sourceNode.connect(dest);
    sourceNode.connect(audioContext.destination);
    for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
  }

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('A gravação do vídeo falhou.'));
  });

  const paint = (time: number) => {
    seek(time);
    ctx.drawImage(source, 0, 0, width, height);
    const caption = captionAt(time);
    if (!caption) return;
    ctx.font = `700 ${Math.round(height * 0.028)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const lines = wrapText(ctx, caption, width * 0.78);
    const lineHeight = Math.round(height * 0.036);
    let y = height * (format === 'vertical' ? 0.78 : 0.86);
    for (const line of lines) {
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#101418';
      ctx.strokeText(line, width / 2, y);
      ctx.fillStyle = '#fff8e8';
      ctx.fillText(line, width / 2, y);
      y += lineHeight;
    }
  };

  recorder.start();
  if (audio) {
    await audioContext?.resume();
    audio.currentTime = 0;
    await audio.play().catch(() => undefined);
  }
  const started = performance.now();
  await new Promise<void>((resolve, reject) => {
    const tick = (now: number) => {
      if (signal.aborted) {
        reject(new Error('Exportação cancelada.'));
        return;
      }
      const time = Math.min(episode.duration, (now - started) / 1000);
      paint(time);
      if (time >= episode.duration) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  audio?.pause();
  recorder.stop();
  await stopped;
  await audioContext?.close();
  download(new Blob(chunks, { type: mime }), `${episode.id}-${format}.webm`);
  if (episode.dialogue.length) {
    download(new Blob([toSrt(episode.dialogue)], { type: 'text/plain;charset=utf-8' }), `${episode.id}.srt`);
  }
}
