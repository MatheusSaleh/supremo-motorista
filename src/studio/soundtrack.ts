import type { DialogueCue, Episode } from './episode';

const DUCK = 0.28;
const DRIFT = 0.18;

interface VoiceClip {
  cue: DialogueCue;
  audio: HTMLAudioElement;
}

interface EffectClip {
  t: number;
  volume: number;
  audio: HTMLAudioElement;
  gain?: GainNode;
  started: boolean;
}

interface AmbienceClip {
  t: number;
  end: number;
  volume: number;
  audio: HTMLAudioElement;
  gain?: GainNode;
}

function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

function waitForAudio(audio: HTMLAudioElement): Promise<void> {
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA && Number.isFinite(audio.duration)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      audio.removeEventListener('loadedmetadata', onReady);
      audio.removeEventListener('error', onError);
      if (error) reject(error);
      else resolve();
    };
    const onReady = () => finish();
    const onError = () => finish(new Error(`Não carreguei o áudio ${audio.getAttribute('src') ?? ''}.`));
    audio.addEventListener('loadedmetadata', onReady);
    audio.addEventListener('error', onError);
  });
}

export class Soundtrack {
  private episode?: Episode;
  private music?: HTMLAudioElement;
  private voices: VoiceClip[] = [];
  private effects: EffectClip[] = [];
  private ambience: AmbienceClip[] = [];
  private lastTime = 0;
  private context?: AudioContext;
  private musicGain?: GainNode;
  private capture?: MediaStreamAudioDestinationNode;
  private outputs: AudioNode[] = [];
  private playing = false;
  private wired = false;

  hasAudio(): boolean {
    return Boolean(this.music || this.voices.length || this.effects.length || this.ambience.length);
  }

  async load(episode: Episode): Promise<void> {
    this.dispose();
    this.episode = episode;
    if (episode.audio?.music) {
      this.music = new Audio(assetUrl(episode.audio.music));
      this.music.preload = 'auto';
      this.music.loop = true;
      await waitForAudio(this.music);
    }
    for (const cue of episode.dialogue) {
      if (!cue.voice) continue;
      const audio = new Audio(assetUrl(cue.voice));
      audio.preload = 'auto';
      await waitForAudio(audio);
      this.voices.push({ cue, audio });
    }
    for (const effect of episode.audio?.effects ?? []) {
      const audio = new Audio(assetUrl(effect.src));
      audio.preload = 'auto';
      await waitForAudio(audio);
      this.effects.push({ t: effect.t, volume: effect.volume ?? 0.7, audio, started: false });
    }
    for (const bed of episode.audio?.ambience ?? []) {
      const audio = new Audio(assetUrl(bed.src));
      audio.preload = 'auto';
      audio.loop = true;
      await waitForAudio(audio);
      this.ambience.push({ t: bed.t, end: bed.end, volume: bed.volume ?? 0.14, audio });
    }
  }

  async play(from: number): Promise<void> {
    if (!this.hasAudio()) return;
    await this.ensureGraph();
    this.playing = true;
    this.sync(from);
  }

  pause(): void {
    this.playing = false;
    this.music?.pause();
    for (const voice of this.voices) voice.audio.pause();
    for (const effect of this.effects) effect.audio.pause();
    for (const bed of this.ambience) bed.audio.pause();
  }

  sync(time: number): void {
    if (!this.playing) return;
    if (time + 0.05 < this.lastTime) {
      for (const effect of this.effects) {
        effect.started = false;
        effect.audio.pause();
      }
    }
    this.lastTime = time;
    const speaking = this.voices.some((voice) => {
      const local = time - voice.cue.t;
      return local >= 0 && local < voice.audio.duration;
    });
    if (this.music) {
      const base = this.episode?.audio?.volume ?? 0.16;
      const level = speaking ? base * DUCK : base;
      if (this.musicGain) this.musicGain.gain.value = level;
      else this.music.volume = level;
      const span = this.music.duration;
      const target = Number.isFinite(span) && span > 0 ? time % span : time;
      if (Math.abs(this.music.currentTime - target) > DRIFT) this.music.currentTime = target;
      if (this.music.paused) void this.music.play().catch(() => undefined);
    }
    for (const voice of this.voices) {
      const local = time - voice.cue.t;
      if (local < 0 || local >= voice.audio.duration - 0.02) {
        if (!voice.audio.paused) voice.audio.pause();
        continue;
      }
      if (Math.abs(voice.audio.currentTime - local) > DRIFT) voice.audio.currentTime = Math.max(0, local);
      if (voice.audio.paused) void voice.audio.play().catch(() => undefined);
    }
    for (const bed of this.ambience) {
      const active = time >= bed.t && time < bed.end;
      const level = speaking ? bed.volume * DUCK : bed.volume;
      if (bed.gain) bed.gain.gain.value = level;
      else bed.audio.volume = level;
      if (!active) {
        if (!bed.audio.paused) bed.audio.pause();
        continue;
      }
      const span = bed.audio.duration;
      const local = time - bed.t;
      const target = Number.isFinite(span) && span > 0 ? local % span : local;
      if (Math.abs(bed.audio.currentTime - target) > DRIFT) bed.audio.currentTime = Math.max(0, target);
      if (bed.audio.paused) void bed.audio.play().catch(() => undefined);
    }
    for (const effect of this.effects) {
      const local = time - effect.t;
      if (local < 0) {
        effect.started = false;
        if (!effect.audio.paused) effect.audio.pause();
        continue;
      }
      if (local >= effect.audio.duration) {
        if (!effect.audio.paused) effect.audio.pause();
        continue;
      }
      if (effect.gain) effect.gain.gain.value = effect.volume;
      else effect.audio.volume = effect.volume;
      if (!effect.started || effect.audio.paused || Math.abs(effect.audio.currentTime - local) > DRIFT) {
        effect.audio.currentTime = Math.max(0, local);
        effect.started = true;
        void effect.audio.play().catch(() => undefined);
      }
    }
  }

  async captureTrack(): Promise<MediaStreamTrack | undefined> {
    if (!this.hasAudio()) return undefined;
    await this.ensureGraph(true);
    return this.capture?.stream.getAudioTracks()[0];
  }

  dispose(): void {
    this.pause();
    this.music = undefined;
    this.voices = [];
    this.effects = [];
    this.ambience = [];
    this.lastTime = 0;
    this.episode = undefined;
    this.outputs = [];
    this.musicGain = undefined;
    this.capture = undefined;
    this.wired = false;
    if (this.context) {
      void this.context.close();
      this.context = undefined;
    }
  }

  private async ensureGraph(capture = false): Promise<void> {
    this.context ??= new AudioContext();
    await this.context.resume();
    if (capture && !this.capture) {
      this.capture = this.context.createMediaStreamDestination();
      for (const node of this.outputs) node.connect(this.capture);
    }
    if (this.wired) return;
    if (this.music) {
      const source = this.context.createMediaElementSource(this.music);
      this.musicGain = this.context.createGain();
      this.musicGain.gain.value = this.episode?.audio?.volume ?? 0.16;
      source.connect(this.musicGain);
      this.route(this.musicGain);
      this.music.volume = 1;
    }
    for (const voice of this.voices) {
      this.route(this.context.createMediaElementSource(voice.audio));
    }
    for (const effect of this.effects) {
      const source = this.context.createMediaElementSource(effect.audio);
      effect.gain = this.context.createGain();
      effect.gain.gain.value = effect.volume;
      source.connect(effect.gain);
      this.route(effect.gain);
      effect.audio.volume = 1;
    }
    for (const bed of this.ambience) {
      const source = this.context.createMediaElementSource(bed.audio);
      bed.gain = this.context.createGain();
      bed.gain.gain.value = bed.volume;
      source.connect(bed.gain);
      this.route(bed.gain);
      bed.audio.volume = 1;
    }
    this.wired = true;
  }

  private route(node: AudioNode): void {
    if (!this.context) return;
    node.connect(this.context.destination);
    if (this.capture) node.connect(this.capture);
    this.outputs.push(node);
  }
}
