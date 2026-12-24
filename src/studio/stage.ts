import * as THREE from 'three';
import { createActor, loadStudioCharacters, type StudioActor, type StudioCharacters } from './actors';
import type { Episode, Point } from './episode';

export interface StudioStage {
  evaluate(time: number): void;
  dispose(): void;
}

function lerp(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export async function mountEpisode(
  scene: THREE.Scene,
  car: { root: THREE.Object3D },
  episode: Episode,
): Promise<StudioStage> {
  const characters: StudioCharacters = await loadStudioCharacters();
  const actors = new Map<string, { actor: StudioActor; spec: Episode['actors'][number] }>();
  for (const spec of episode.actors) {
    const actor = createActor(characters, spec.character);
    scene.add(actor.root);
    actors.set(spec.id, { actor, spec });
  }
  const groundY = car.root.position.y;
  const vehicle = episode.vehicles[0];

  return {
    evaluate(time: number) {
      for (const item of actors.values()) item.actor.evaluate(item.spec, time);
      if (!vehicle) return;
      const marks = vehicle.marks;
      let index = 0;
      for (let i = 0; i < marks.length; i++) if (marks[i].t <= time) index = i;
      const mark = marks[index];
      const next = marks[index + 1];
      const moving = Boolean(mark.to);
      const span = Math.max(0.001, (next?.t ?? time) - mark.t);
      const progress = moving ? THREE.MathUtils.clamp((time - mark.t) / span, 0, 1) : 0;
      const at = moving && mark.to ? lerp(mark.at, mark.to, progress) : mark.at;
      car.root.position.set(at[0], groundY + at[1], at[2]);
      car.root.rotation.y = mark.yaw;
    },
    dispose() {
      for (const item of actors.values()) item.actor.dispose();
      actors.clear();
      characters.dispose();
    },
  };
}
