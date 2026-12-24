import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CameraRig } from '../camera/CameraRig';
import { config } from '../config';
import { FLEET } from '../data/vehicles';
import { buildCarAsset } from '../vehicle/carDesign';
import { createCarModelFromAsset } from '../vehicle/CarVisual';
import { isCameraObstacle } from '../world/Level';
import type { Level } from '../world/Level';
import { CinematicCamera } from './CinematicCamera';
import type { CameraPose } from './CinematicCamera';

/** A sessão assume a propriedade dos recursos visuais do nível recebido. */
export function initScene(renderer: THREE.WebGLRenderer, level: Pick<Level, 'root'>) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xaac3d0);
  scene.fog = new THREE.FogExp2(0xaac3d0, 0.012);
  scene.add(new THREE.HemisphereLight(0xe0efff, 0x928471, 2));
  const sun = new THREE.DirectionalLight(0xffe2bd, 3);
  sun.position.set(-7, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -12;
  sun.shadow.camera.right = sun.shadow.camera.top = 12;
  sun.shadow.bias = -0.0003;
  scene.add(sun);

  scene.add(level.root);
  level.root.updateMatrixWorld(true);
  const obstacles: THREE.Box3[] = [];
  level.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && isCameraObstacle(obj)) {
      obstacles.push(new THREE.Box3().setFromObject(obj));
    }
  });

  const vehicle = FLEET.find(({ id }) => id === 'fusao')!;
  const asset = buildCarAsset(vehicle.design);
  const car = createCarModelFromAsset(asset, vehicle.paint, vehicle.modelInterior, { distanceLod: false });
  scene.add(car.root);
  car.root.position.y = -asset.geometry.groundOffset;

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
  const cinematic = new CinematicCamera(obstacles, new THREE.Box3().setFromObject(car.root));

  function draw(pose: CameraPose, aspect: number) {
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
    reflections.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    renderer.forceContextLoss();
  }

  return { cockpit, draw, dispose, scene, car };
}
