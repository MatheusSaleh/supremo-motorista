import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CameraRig } from '../camera/CameraRig';
import { config } from '../config';
import { FLEET, vehicleParams } from '../data/vehicles';
import { WHEEL_Y } from '../vehicle/Car';
import { buildCarAsset } from '../vehicle/carDesign';
import { createCarModelFromAsset } from '../vehicle/CarVisual';
import { isCameraObstacle } from '../world/Level';
import type { Level } from '../world/Level';
import { Rain } from '../env/Rain';
import { CinematicCamera } from './CinematicCamera';
import type { CameraPose } from './CinematicCamera';
import type { WeatherId } from './episode';

export interface SceneOptions {
  city?: boolean;
  focus?: { x: number; z: number };
  heightAt?: (x: number, z: number) => number;
}

/** A sessão assume a propriedade dos recursos visuais do nível recebido. */
export function initScene(renderer: THREE.WebGLRenderer, level: Pick<Level, 'root'>, options: SceneOptions = {}) {
  const city = Boolean(options.city);
  const focus = options.focus ?? { x: 0, z: 0 };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xaac3d0);
  scene.fog = new THREE.FogExp2(0xaac3d0, city ? 0.0016 : 0.012);
  scene.add(new THREE.HemisphereLight(0xe0efff, 0x928471, 2));
  const ground = options.heightAt?.(focus.x, focus.z) ?? 0;
  const sun = new THREE.DirectionalLight(0xffe2bd, 3);
  sun.position.set(focus.x - 18, ground + 28, focus.z + 16);
  sun.target.position.set(focus.x, ground, focus.z);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(1024);
  const shadowSpan = city ? 36 : 12;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -shadowSpan;
  sun.shadow.camera.right = sun.shadow.camera.top = shadowSpan;
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  scene.add(sun.target);

  scene.add(level.root);
  level.root.updateMatrixWorld(true);
  const obstacles: THREE.Box3[] = [];
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  level.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !isCameraObstacle(obj)) return;
    const box = new THREE.Box3().setFromObject(obj);
    box.getSize(size);
    if (size.x > 80 || size.z > 80) return;
    if (city) {
      box.getCenter(center);
      if (Math.hypot(center.x - focus.x, center.z - focus.z) > 160) return;
    }
    obstacles.push(box);
  });

  const vehicle = FLEET.find(({ id }) => id === 'fusao')!;
  const asset = buildCarAsset(vehicle.design);
  const car = createCarModelFromAsset(asset, vehicle.paint, vehicle.modelInterior, { distanceLod: false });
  const params = vehicleParams(config.car, vehicle, asset.geometry.wheelRadius);
  const wheelY = WHEEL_Y - params.suspensionRest;
  asset.geometry.wheels.forEach(([x, z], i) => car.wheels[i]?.position.set(x, wheelY, z));
  scene.add(car.root);
  // Mesma altura de repouso do jogo: o chassi sobe e as rodas encostam no chão.
  car.root.position.y = params.wheelRadius + params.suspensionRest - WHEEL_Y;

  const camera = new THREE.PerspectiveCamera();
  new CameraRig(camera, config, () => []).updateCockpit(0, car.eyes, 0, 0);
  const cockpit: CameraPose = {
    position: camera.position.toArray(),
    target: camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2).add(camera.position).toArray(),
    fov: camera.fov,
    cockpit: true,
  };
  renderer.setClearColor(0x090b0d);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const reflections = pmrem.fromScene(room, 0.04);
  car.setEnvironment(reflections.texture);
  room.dispose();
  pmrem.dispose();
  const vehicleBounds = new THREE.Box3().setFromObject(car.root);
  const cinematic = new CinematicCamera(obstacles, vehicleBounds, city ? 1800 : 500);
  const rain = new Rain();
  scene.add(rain.mesh);
  const hemi = scene.children.find((child) => child instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  let weather: WeatherId = 'dia';
  let lastTime = 0;

  function setWeather(next: WeatherId): void {
    weather = next;
    const night = next === 'noite';
    const wet = next === 'chuva';
    scene.background = new THREE.Color(night ? 0x2a3d5c : wet ? 0x6d7c86 : 0xaac3d0);
    scene.fog = new THREE.FogExp2(night ? 0x2a3d5c : wet ? 0x6d7c86 : 0xaac3d0, city ? (wet ? 0.0032 : night ? 0.0018 : 0.0016) : 0.012);
    hemi.color.set(night ? 0xd5def5 : 0xe0efff);
    hemi.groundColor.set(night ? 0x3d4658 : 0x928471);
    hemi.intensity = night ? 1.7 : wet ? 1.3 : 2;
    sun.color.set(night ? 0xd7e2ff : wet ? 0xd5dde4 : 0xffe2bd);
    sun.intensity = night ? 1.55 : wet ? 1.4 : 3;
  }

  function draw(pose: CameraPose, aspect: number, time = lastTime) {
    const dt = Math.max(0, Math.min(0.1, time - lastTime || 1 / 30));
    lastTime = time;
    rain.update(dt, cinematic.camera.position, weather === 'chuva' ? 0.85 : 0, weather === 'noite' ? 1 : 0);
    car.root.updateMatrixWorld(true);
    vehicleBounds.setFromObject(car.root);
    const state = cinematic.apply(pose, aspect);
    if (state === 'blocked') renderer.clear();
    else renderer.render(scene, cinematic.camera);
    return state;
  }

  function dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const collect = (obj: THREE.Object3D) => {
      if (!(obj instanceof THREE.Mesh)) return;
      geometries.add(obj.geometry);
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        materials.add(material);
      }
    };
    scene.traverse(collect);
    asset.template.traverse(collect);
    geometries.forEach((geometry) => geometry.dispose());
    const textures = new Set<THREE.Texture>();
    materials.forEach((material) => {
      if (material instanceof THREE.MeshStandardMaterial && material.map) textures.add(material.map);
      material.dispose();
    });
    textures.forEach((texture) => texture.dispose());
    sun.shadow.dispose();
    rain.dispose();
    reflections.dispose();
  }

  return { cockpit, draw, dispose, scene, car, setWeather, heightAt: options.heightAt ?? (() => 0) };
}
