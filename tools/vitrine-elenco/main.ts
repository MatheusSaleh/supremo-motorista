// Vitrine do elenco cabeçudo: todos lado a lado, com a câmera livre. Fora do jogo.
// Parâmetros: ?who=josue,caixeta · ?remote=1 (jogadores online) · ?clip=Walking · ?t=0.4 (congela no instante)
// · ?view=front|side|back|face|rest (rest = pose de repouso do esqueleto)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { config } from '../../src/config';
import { Assets } from '../../src/core/Assets';
import { ELENCO, REMOTE_PERSONAS, persona, type Persona } from '../../src/data/elenco';
import { loadCharacterAsset } from '../../src/player/CharacterAsset';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe4f7);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
sun.position.set(4, 7, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 5, bottom: -5 });
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc4b698, roughness: 1 }));
floor.receiveShadow = true;
scene.add(floor);

const asset = await loadCharacterAsset(new Assets(), config);
const ids = q.get('who')?.split(',');
const people: Persona[] = q.has('remote') ? [...REMOTE_PERSONAS] : ids ? ids.map((id) => persona(id)!) : Object.values(ELENCO);
const view = q.get('view') ?? 'front';
const clip = asset.clips.find((c) => c.name === (q.get('clip') ?? 'Idle'))!;
const mixers = people.map((who, i) => {
  const body = clone(asset.template);
  asset.dress(body, who);
  const root = new THREE.Group();
  root.add(body);
  root.position.x = (i - (people.length - 1) / 2) * 0.95;
  root.rotation.y = view === 'side' ? Math.PI / 2 : view === 'back' ? Math.PI : 0;
  scene.add(root);
  const mixer = new THREE.AnimationMixer(body);
  if (view !== 'rest') mixer.clipAction(clip).play();
  mixer.setTime(Number(q.get('t') ?? 0));
  return mixer;
});

const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 100);
const controls = new OrbitControls(camera, renderer.domElement);
const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const face = view === 'face';
  const wide = people.length * 0.95 + (face ? 0 : 0.6);
  const tall = face ? 0.95 : 2.3;
  const d = Math.max(wide / camera.aspect, tall) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  controls.target.set(0, face ? 1.45 : 0.95, 0);
  camera.position.set(face ? d * 0.25 : 0, controls.target.y + (face ? 0 : 0.25), d);
  controls.update();
};
addEventListener('resize', resize);
resize();
const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  if (!q.has('t')) for (const m of mixers) m.update(timer.getDelta());
  renderer.render(scene, camera);
});
Object.assign(window, { pronto: true, renderer, scene, camera });
