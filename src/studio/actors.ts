import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Assets } from '../core/Assets';
import { config } from '../config';
import { loadCharacterAsset, type CharacterAsset } from '../player/CharacterAsset';
import { makeDresser } from '../player/outfit';
import { castMember, type Action } from './cast';
import type { ActorMark, EpisodeActor, Point } from './episode';

export interface StudioCharacters {
  executivo: CharacterAsset;
  passageiro: CharacterAsset;
  dispose(): void;
}

export async function loadStudioCharacters(): Promise<StudioCharacters> {
  const assets = new Assets();
  const [executivo, passageiro] = await Promise.all([
    loadCharacterAsset(assets, config, undefined, config.character.url),
    loadCharacterAsset(assets, config, undefined, config.character.passengerUrls[0]),
  ]);
  return { executivo, passageiro, dispose: () => assets.dispose() };
}

function findClip(clips: readonly THREE.AnimationClip[], name: string): THREE.AnimationClip | undefined {
  const lower = name.toLowerCase();
  return clips.find((clip) => clip.name === name) ?? clips.find((clip) => clip.name.toLowerCase().includes(lower));
}

function clipName(action: Action): string {
  if (action === 'walk') return config.character.clips.walk;
  if (action === 'run') return config.character.clips.run;
  if (action === 'jump') return config.character.clips.jump;
  if (action === 'wave') return config.character.waveClip;
  if (action === 'sit') return config.character.sitClip;
  return config.character.clips.idle;
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export class StudioActor {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<Action, THREE.AnimationAction>();

  constructor(asset: CharacterAsset, look?: { suit: [number, number, number]; skin: [number, number, number]; fabric?: number }) {
    const body = cloneSkinned(asset.template);
    if (look) makeDresser(body)(look);
    this.root.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    for (const action of ['idle', 'walk', 'run', 'wave', 'sit', 'jump'] as const) {
      const clip = findClip(asset.clips, clipName(action));
      if (!clip) continue;
      const item = this.mixer.clipAction(clip);
      const once = action === 'wave' || action === 'sit' || action === 'jump';
      item.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      item.clampWhenFinished = once;
      this.actions.set(action, item);
    }
  }

  evaluate(actor: EpisodeActor, time: number, speaking = false): void {
    const marks = actor.marks;
    let index = 0;
    for (let i = 0; i < marks.length; i++) if (marks[i].t <= time) index = i;
    const mark = marks[index];
    const next = marks[index + 1];
    const start = mark.at ?? mark.to ?? [0, 0, 0];
    const moving = (mark.action === 'walk' || mark.action === 'run') && mark.to;
    const span = Math.max(0.001, (next?.t ?? time) - mark.t);
    const progress = moving ? THREE.MathUtils.clamp((time - mark.t) / span, 0, 1) : 0;
    const position = moving && mark.to ? lerpPoint(start, mark.to, progress) : start;
    this.root.position.set(position[0], position[1], position[2]);
    if (moving && mark.to) {
      const dx = mark.to[0] - start[0];
      const dz = mark.to[2] - start[2];
      this.root.rotation.y = Math.atan2(dx, dz);
    } else if (mark.yaw !== undefined) this.root.rotation.y = mark.yaw;

    const action = this.actions.get(mark.action) ?? this.actions.get('idle');
    if (!action) return;
    const previousMark = index > 0 ? marks[index - 1] : undefined;
    const previous = previousMark ? this.actions.get(previousMark.action) : undefined;
    const fade = config.character.fadeTime;
    const since = Math.max(0, time - mark.t);
    const blend = Boolean(previous && previous !== action && since < fade);
    const weight = blend ? THREE.MathUtils.smoothstep(since / fade, 0, 1) : 1;

    this.actions.forEach((item) => {
      if (item !== action && item !== previous) item.stop();
    });
    this.pose(action, mark, next?.t ?? time, time, weight);
    if (blend && previous && previousMark) this.pose(previous, previousMark, mark.t, time, 1 - weight);
    this.mixer.update(0);
    if (speaking) this.talk(time);
  }

  /** Os modelos do jogo só têm seis clips. Enquanto a fala toca, a cabeça acompanha o ritmo. */
  private talk(time: number): void {
    const head = this.root.getObjectByName(config.character.headBone);
    if (!head) return;
    head.rotation.x += Math.sin(time * 9.5) * 0.045;
    head.rotation.y += Math.sin(time * 6.2) * 0.03;
  }

  private pose(
    action: THREE.AnimationAction,
    mark: ActorMark,
    until: number,
    time: number,
    weight: number,
  ): void {
    const clip = action.getClip();
    const duration = Math.max(clip.duration, 0.001);
    const local = Math.max(0, time - mark.t);
    let clipTime = action.loop === THREE.LoopRepeat ? local % duration : Math.min(local, duration);
    if ((mark.action === 'walk' || mark.action === 'run') && mark.at && mark.to) {
      const distance = Math.hypot(mark.to[0] - mark.at[0], mark.to[2] - mark.at[2]);
      const speed = distance / Math.max(0.001, until - mark.t);
      const natural = mark.action === 'run' ? config.character.runClipSpeed : config.character.walkClipSpeed;
      const scale = THREE.MathUtils.clamp(speed / natural, 0.5, 1.8);
      clipTime = (local * scale) % duration;
    }
    if (mark.action === 'jump') clipTime = Math.min(duration, local + config.character.jumpClipOffset);
    action.enabled = true;
    action.paused = false;
    action.setEffectiveWeight(weight);
    action.play();
    action.time = clipTime;
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}

export function createActor(characters: StudioCharacters, characterId: string): StudioActor {
  const member = castMember(characterId);
  if (!member) throw new Error(`Personagem fora do catálogo: ${characterId}`);
  const asset = member.mesh.includes('passageiro') ? characters.passageiro : characters.executivo;
  return new StudioActor(asset, member.look);
}
