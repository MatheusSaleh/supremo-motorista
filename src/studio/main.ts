import * as THREE from 'three';
import { createCity } from '../world/city';
import { createTestArena } from '../world/testArena';
import { sampleCamera } from './CinematicCamera';
import { initScene } from './scene';
import type { CameraKeyframe, CameraPose, Point } from './CinematicCamera';
import { duration, formats, makeComposition } from './composition';
import type { Format } from './composition';
import { cardAt, cueAt, EpisodeError, validateEpisode, type Episode } from './episode';
import { recordEpisodeVideo } from './exportVideo';
import { Soundtrack } from './soundtrack';
import { mountEpisode, type StudioStage } from './stage';
import './studio.css';

if (import.meta.env.DEV && import.meta.env.MODE === 'studio') void init();

async function init(): Promise<void> {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const frame = byId('frame');
  const preview = byId('preview');
  const panel = byId('controls');
  const guides = byId('guides');
  const caption = byId('caption');
  const card = byId('card');
  const status = byId<HTMLOutputElement>('status');
  const formatInput = byId<HTMLSelectElement>('format');
  const episodeSelect = byId<HTMLSelectElement>('episode');
  const episodeFile = byId<HTMLInputElement>('episode-file');
  const safe = byId<HTMLInputElement>('safe');
  const timeInput = byId<HTMLInputElement>('time');
  const timeValue = byId<HTMLOutputElement>('time-value');
  const keyframes = byId<HTMLSelectElement>('keyframes');
  const presetInput = byId<HTMLSelectElement>('preset');
  const transition = byId<HTMLSelectElement>('transition');
  const fov = byId<HTMLInputElement>('fov');
  const cabin = byId<HTMLInputElement>('cockpit');
  const play = byId<HTMLButtonElement>('play');
  const save = byId<HTMLButtonElement>('save');
  const remove = byId<HTMLButtonElement>('remove');
  const render = byId<HTMLButtonElement>('render');
  const exportVideo = byId<HTMLButtonElement>('export');
  const clean = byId<HTMLButtonElement>('clean');
  const close = byId<HTMLButtonElement>('close');

  const vectorInputs = (id: string) => (['X', 'Y', 'Z'] as const).map((axis) => {
    const label = document.createElement('label');
    label.textContent = axis;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.required = true;
    label.append(input);
    byId(id).append(label);
    return input;
  });
  const position = vectorInputs('position');
  const target = vectorInputs('target');
  const poseInputs = [...position, ...target, fov];

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  } catch (error) {
    const header = panel.querySelector('header')!;
    close.hidden = true;
    status.value = 'A prévia precisa de WebGL 2.';
    panel.replaceChildren(header, status);
    console.error(error);
    return;
  }
  let scene: ReturnType<typeof initScene> | undefined;
  let sceneLocation: string | undefined;
  let presets = makeComposition({ position: [0, 1, 4], target: [0, 1, 0], fov: 55 }).presets;
  let tracks = makeComposition({ position: [0, 1, 4], target: [0, 1, 0], fov: 55 }).tracks;
  const breathe = () => new Promise<void>((resolve) => window.setTimeout(resolve, 0));

  function mountScene(location: string, focus: Point): void {
    stage?.dispose();
    stage = undefined;
    scene?.dispose();
    const city = location !== 'arena';
    const level = city ? createCity() : createTestArena();
    scene = initScene(renderer, level, {
      city,
      focus: { x: focus[0], z: focus[2] },
      heightAt: 'heightAt' in level ? level.heightAt : undefined,
    });
    ({ presets, tracks } = makeComposition(scene.cockpit));
    frame.prepend(renderer.domElement);
    sceneLocation = location;
  }

  let format: Format = 'vertical';
  let time = 0;
  let showDuration = duration;
  let episode: Episode | undefined;
  let stage: StudioStage | undefined;
  const soundtrack = new Soundtrack();
  let draft: CameraPose | undefined;
  let startedAt: number | undefined;
  let frameRequest = 0;
  let exporting = false;
  let cameraState: ReturnType<NonNullable<typeof scene>['draw']> | undefined;
  const events = new AbortController();
  const listeners = { signal: events.signal };

  function captionText(at: number): string {
    const cue = episode ? cueAt(episode.dialogue, at) : undefined;
    return cue ? `${cue.speaker}: ${cue.text}` : '';
  }

  function showCaption(at: number): void {
    const text = captionText(at);
    caption.hidden = !text;
    caption.textContent = text;
    const current = episode ? cardAt(episode.cards, at) : undefined;
    card.hidden = !current;
    card.classList.toggle('nota', current?.kind === 'nota');
    card.textContent = current ? `${current.title ?? (current.kind === 'gazeta' ? 'GAZETA DA TESOURINHA · Edição extra' : 'Exemplo didático')} — ${current.text}` : '';
  }

  function seek(next: number): void {
    time = THREE.MathUtils.clamp(next, 0, showDuration);
    draft = undefined;
    presetInput.value = '';
    stage?.evaluate(time);
    updateFields(sampleCamera(tracks[format], time));
    refresh();
  }

  function updateFields(pose: CameraPose): void {
    const values = [...pose.position, ...pose.target, pose.fov];
    poseInputs.forEach((input, i) => { input.value = String(values[i]); });
    cabin.checked = Boolean(pose.cockpit);
    transition.value = tracks[format].find((key) => key.time === time)?.transition ?? 'smooth';
  }

  function draw(): void {
    if (!scene) return;
    const { width, height } = formats[format];
    cameraState = scene.draw(draft ?? sampleCamera(tracks[format], time), width / height, time);
  }

  function refresh(): void {
    draw();
    showCaption(time);
    timeInput.value = String(time);
    timeValue.value = `${time.toFixed(3)} s`;
    const track = tracks[format];
    const atKey = track.some((key) => key.time === time);
    keyframes.value = atKey ? String(time) : '';
    remove.disabled = !atKey || time === 0;
    save.disabled = cameraState === 'blocked';
    render.disabled = cameraState === 'blocked' || exporting;
    exportVideo.disabled = !episode || cameraState === 'blocked' || exporting;
    status.value = exporting ? `Exportando ${episode?.title ?? 'vídeo'}…`
      : cameraState === 'blocked' ? 'A pose está obstruída. Ajuste a posição ou o alvo.'
      : cameraState === 'adjusted' ? 'Câmera aproximada para evitar a geometria do cenário.'
      : draft ? 'Pose em edição'
      : episode ? episode.title : '';
  }

  function resize(): void {
    const { width, height, safe: margins } = formats[format];
    const scale = Math.min(preview.clientWidth / width, preview.clientHeight / height);
    frame.style.width = `${width * scale}px`;
    frame.style.height = `${height * scale}px`;
    guides.style.inset = margins.map((value) => `${value}%`).join(' ');
  }

  function updateKeyList(): void {
    keyframes.replaceChildren(new Option('Escolher tempo', ''));
    for (const key of tracks[format]) {
      keyframes.add(new Option(`${key.time.toFixed(3)} s · ${key.transition === 'cut' ? 'Corte' : 'Suave'}`, String(key.time)));
    }
  }

  function pause(): void {
    startedAt = undefined;
    cancelAnimationFrame(frameRequest);
    soundtrack.pause();
    play.textContent = 'Reproduzir';
  }

  function replay(): void {
    pause();
    seek(0);
  }

  function tick(now: number): void {
    if (startedAt === undefined) return;
    seek(Math.round((now - startedAt)) / 1000);
    soundtrack.sync(time);
    if (time === showDuration) pause();
    else frameRequest = requestAnimationFrame(tick);
  }

  function setClean(value: boolean): void {
    panel.hidden = value;
    guides.hidden = value || !safe.checked;
    document.body.classList.toggle('clean', value);
    showCaption(time);
    if (!value) clean.focus();
    resize();
  }

  function editPose(): void {
    pause();
    if (!poseInputs.every((input) => input.validity.valid && Number.isFinite(input.valueAsNumber))) {
      save.disabled = render.disabled = true;
      status.value = 'Preencha as coordenadas e use FOV entre 15° e 105°.';
      return;
    }
    const readPoint = (inputs: HTMLInputElement[]): Point =>
      [inputs[0].valueAsNumber, inputs[1].valueAsNumber, inputs[2].valueAsNumber];
    draft = {
      position: readPoint(position),
      target: readPoint(target),
      fov: fov.valueAsNumber,
      cockpit: cabin.checked,
    };
    presetInput.value = '';
    refresh();
  }

  function setFormat(): void {
    format = formatInput.value as Format;
    const { width, height } = formats[format];
    renderer.setSize(width, height, false);
    resize();
    updateKeyList();
    seek(time);
  }

  function applyEpisode(next: Episode): void {
    episode = next;
    showDuration = next.duration;
    timeInput.max = String(showDuration);
    tracks.vertical = next.cameras.vertical.map((key) => ({
      ...key,
      position: [...key.position] as Point,
      target: [...key.target] as Point,
    }));
    tracks.horizontal = next.cameras.horizontal.map((key) => ({
      ...key,
      position: [...key.position] as Point,
      target: [...key.target] as Point,
    }));
    setFormat();
  }

  async function loadEpisode(raw: unknown): Promise<void> {
    pause();
    const next = validateEpisode(raw);
    const focus = next.actors[0]?.marks[0]?.at ?? [0, 0, 0];
    if (!scene || sceneLocation !== next.location) {
      status.value = next.location === 'arena' ? 'Montando a arena…' : 'Montando a cidade…';
      await breathe();
      mountScene(next.location, focus);
    }
    status.value = 'Montando o episódio…';
    stage?.dispose();
    scene!.setWeather(next.weather);
    stage = await mountEpisode(scene!.scene, scene!.car, next, scene!.heightAt);
    status.value = 'Carregando o áudio…';
    await soundtrack.load(next);
    applyEpisode(next);
    seek(0);
  }

  async function loadBundled(id: string): Promise<void> {
    const response = await fetch(`${import.meta.env.BASE_URL}studio/episodes/${id}.json`);
    if (!response.ok) throw new Error(`Não achei o episódio ${id}.`);
    await loadEpisode(await response.json());
  }

  formatInput.addEventListener('change', () => { pause(); setFormat(); }, listeners);
  safe.addEventListener('change', () => { guides.hidden = !safe.checked; }, listeners);
  clean.addEventListener('click', () => setClean(true), listeners);
  preview.addEventListener('click', () => { if (panel.hidden) setClean(false); }, listeners);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.hidden) setClean(false);
  }, listeners);
  timeInput.addEventListener('input', () => { pause(); seek(timeInput.valueAsNumber); }, listeners);
  keyframes.addEventListener('change', () => {
    if (keyframes.value === '') return;
    pause();
    seek(Number(keyframes.value));
  }, listeners);
  play.addEventListener('click', () => {
    if (startedAt !== undefined) { pause(); return; }
    void (async () => {
      if (time === showDuration) seek(0);
      await soundtrack.play(time);
      if (events.signal.aborted) return;
      startedAt = performance.now() - time * 1000;
      play.textContent = 'Pausar';
      frameRequest = requestAnimationFrame(tick);
    })().catch((error: unknown) => {
      pause();
      status.value = error instanceof Error ? error.message : 'Não foi possível tocar o áudio.';
    });
  }, listeners);
  byId('replay').addEventListener('click', replay, listeners);
  presetInput.addEventListener('change', () => {
    if (!presetInput.value) return;
    pause();
    draft = presets[format][presetInput.value as keyof typeof presets[Format]];
    updateFields(draft);
    refresh();
  }, listeners);
  poseInputs.forEach((input) => input.addEventListener('input', editPose, listeners));
  cabin.addEventListener('change', editPose, listeners);
  episodeSelect.addEventListener('change', () => {
    void loadBundled(episodeSelect.value).catch((error: unknown) => {
      status.value = error instanceof Error ? error.message : 'Não foi possível abrir o episódio.';
    });
  }, listeners);
  episodeFile.addEventListener('change', () => {
    const file = episodeFile.files?.[0];
    if (!file) return;
    void file.text().then((text) => loadEpisode(JSON.parse(text))).catch((error: unknown) => {
      status.value = error instanceof EpisodeError ? error.issues.join(' ')
        : error instanceof Error ? error.message : 'JSON de episódio inválido.';
    });
  }, listeners);

  save.addEventListener('click', () => {
    pause();
    const track = tracks[format];
    const key: CameraKeyframe = {
      ...(draft ?? sampleCamera(track, time)),
      time,
      transition: transition.value === 'cut' ? 'cut' : 'smooth',
    };
    const next = track.filter((other) => other.time !== time);
    next.push(key);
    tracks[format] = next.sort((a, b) => a.time - b.time);
    updateKeyList();
    seek(time);
  }, listeners);
  remove.addEventListener('click', () => {
    pause();
    tracks[format] = tracks[format].filter((key) => key.time !== time || key.time === 0);
    updateKeyList();
    seek(time);
  }, listeners);
  render.addEventListener('click', () => {
    pause();
    draw();
    if (cameraState === 'blocked') return;
    const filename = `studio-${format}-${time.toFixed(3)}s.png`;
    renderer.domElement.toBlob((blob) => {
      if (!blob || events.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }, listeners);
  exportVideo.addEventListener('click', () => {
    if (!episode || exporting) return;
    pause();
    exporting = true;
    refresh();
    const { width, height } = formats[format];
    void recordEpisodeVideo({
      source: renderer.domElement,
      episode,
      format,
      width,
      height,
      seek: (next) => {
        time = THREE.MathUtils.clamp(next, 0, showDuration);
        stage?.evaluate(time);
        draw();
      },
      captionAt: captionText,
      soundtrack,
      signal: events.signal,
    }).then(() => {
      exporting = false;
      seek(time);
      status.value = `Vídeo exportado: ${episode?.id}-${format}`;
    }).catch((error: unknown) => {
      exporting = false;
      seek(time);
      status.value = error instanceof Error ? error.message : 'A exportação falhou.';
    });
  }, listeners);

  const observer = new ResizeObserver(resize);
  observer.observe(preview);
  function dispose(): void {
    if (events.signal.aborted) return;
    pause();
    events.abort();
    observer.disconnect();
    soundtrack.dispose();
    stage?.dispose();
    scene?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    renderer.forceContextLoss();
  }
  close.addEventListener('click', () => {
    dispose();
    guides.hidden = true;
    caption.hidden = true;
    const reopen = byId('reopen');
    reopen.hidden = false;
    close.hidden = true;
    status.value = 'Sessão encerrada.';
    panel.replaceChildren(panel.querySelector('header')!, status);
    reopen.focus();
  }, listeners);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) pause();
    else dispose();
  }, listeners);
  import.meta.hot?.dispose(dispose);
  exportVideo.disabled = true;
  status.value = 'Carregando o episódio…';
  try {
    await loadBundled(episodeSelect.value);
  } catch (error) {
    console.error(error);
    status.value = error instanceof Error ? error.message : 'Não foi possível carregar o episódio.';
  }
}
