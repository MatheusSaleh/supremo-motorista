import * as THREE from 'three';
import { FLEET, vehicleParams } from '../data/vehicles';
import { config } from '../config';
import { WHEEL_Y } from '../vehicle/Car';
import { buildCarAsset } from '../vehicle/carDesign';
import { createCarModelFromAsset, type CarModel } from '../vehicle/CarVisual';
import { createActor, loadStudioCharacters, type StudioActor, type StudioCharacters } from './actors';
import { cueAt, type Episode, type EpisodeVehicle, type Point } from './episode';

export interface StudioStage {
  evaluate(time: number): void;
  dispose(): void;
}

interface StudioCar {
  root: THREE.Object3D;
  seat: THREE.Object3D;
  rearSeat: THREE.Object3D;
}

const SPEAKERS: Record<string, string> = {
  josue: 'josue',
  caixeta: 'caixeta',
  tiburcio: 'tiburcio',
  dulce: 'dulce',
  protocolista: 'atendimento.protocolista',
  secretaria: 'atendimento.secretaria',
  clotilde: 'clotilde',
  anselmo: 'anselmo',
  euclides: 'euclides',
};

function speakerMatches(speaker: string | undefined, character: string): boolean {
  if (!speaker) return false;
  const folded = speaker.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return (SPEAKERS[folded] ?? folded) === character;
}

function lerp(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function sampleVehicle(vehicle: EpisodeVehicle, time: number): { at: Point; yaw: number } {
  const marks = vehicle.marks;
  let index = 0;
  for (let i = 0; i < marks.length; i++) if (marks[i].t <= time) index = i;
  const mark = marks[index];
  const next = marks[index + 1];
  const moving = Boolean(mark.to);
  const span = Math.max(0.001, (next?.t ?? time) - mark.t);
  const progress = moving ? THREE.MathUtils.clamp((time - mark.t) / span, 0, 1) : 0;
  const at = moving && mark.to ? lerp(mark.at, mark.to, progress) : mark.at;
  const yaw = moving && mark.to ? Math.atan2(mark.to[0] - mark.at[0], mark.to[2] - mark.at[2]) : mark.yaw;
  return { at, yaw };
}

function placeCar(car: StudioCar, lift: number, at: Point, yaw: number, heightAt: (x: number, z: number) => number): void {
  car.root.position.set(at[0], lift + heightAt(at[0], at[2]) + at[1], at[2]);
  car.root.rotation.y = yaw;
  car.root.updateMatrixWorld(true);
}

function buildFleetCar(id: EpisodeVehicle['id']): { model: CarModel; lift: number } {
  const vehicle = FLEET.find((item) => item.id === id) ?? FLEET.find((item) => item.id === 'fusao')!;
  const asset = buildCarAsset(vehicle.design);
  const model = createCarModelFromAsset(asset, vehicle.paint, vehicle.modelInterior, { distanceLod: false });
  const params = vehicleParams(config.car, vehicle, asset.geometry.wheelRadius);
  const wheelY = WHEEL_Y - params.suspensionRest;
  asset.geometry.wheels.forEach(([x, z], i) => model.wheels[i]?.position.set(x, wheelY, z));
  return { model, lift: params.wheelRadius + params.suspensionRest - WHEEL_Y };
}

export async function mountEpisode(
  scene: THREE.Scene,
  car: StudioCar,
  episode: Episode,
  heightAt: (x: number, z: number) => number = () => 0,
): Promise<StudioStage> {
  const characters: StudioCharacters = await loadStudioCharacters();
  const actors = new Map<string, { actor: StudioActor; spec: Episode['actors'][number] }>();
  for (const spec of episode.actors) {
    const actor = createActor(characters, spec.character);
    scene.add(actor.root);
    actors.set(spec.id, { actor, spec });
  }
  const heroLift = car.root.position.y;
  const extras = episode.vehicles.slice(1).map((vehicle) => {
    const built = buildFleetCar(vehicle.id);
    scene.add(built.model.root);
    return { vehicle, car: built.model, lift: built.lift };
  });
  const seatPoint = new THREE.Vector3();

  return {
    evaluate(time: number) {
      const hero = episode.vehicles[0];
      if (hero) {
        const pose = sampleVehicle(hero, time);
        placeCar(car, heroLift, pose.at, pose.yaw, heightAt);
      }
      for (const extra of extras) {
        const pose = sampleVehicle(extra.vehicle, time);
        placeCar(extra.car, extra.lift, pose.at, pose.yaw, heightAt);
      }
      for (const item of actors.values()) {
        const cue = cueAt(episode.dialogue, time);
        const speaking = speakerMatches(cue?.speaker, item.spec.character);
        item.actor.evaluate(item.spec, time, speaking);
        const root = item.actor.root;
        const marks = item.spec.marks;
        let index = 0;
        for (let i = 0; i < marks.length; i++) if (marks[i].t <= time) index = i;
        if (marks[index]?.action === 'sit' && hero) {
          const seat = item.spec.character === 'josue' ? car.seat : car.rearSeat;
          seat.getWorldPosition(seatPoint);
          root.position.copy(seatPoint);
          // A pose sentada nasce no chão. O motorista aparece com 16 cm; o banco de trás pede um pouco mais para o rosto passar da janela.
          root.position.y += item.spec.character === 'josue' ? 0.16 : 0.28;
          root.rotation.y = car.root.rotation.y;
        } else {
          root.position.y += heightAt(root.position.x, root.position.z);
        }
      }
    },
    dispose() {
      for (const item of actors.values()) item.actor.dispose();
      actors.clear();
      characters.dispose();
      for (const extra of extras) extra.car.root.removeFromParent();
    },
  };
}
