import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { config } from '../config';
import { FLEET } from '../data/vehicles';
import { buildCarAsset } from '../vehicle/carDesign';
import { createCarModelFromAsset } from '../vehicle/CarVisual';
import { createTestArena } from '../world/testArena';
import { CinematicCamera, sampleCamera } from './CinematicCamera';
import type { CameraKeyframe, CameraPose, Point } from './CinematicCamera';
import { duration, formats, makeComposition } from './composition';
import type { Format } from './composition';
import './studio.css';

if (import.meta.env.DEV) startStudio();

function startStudio(): void {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const frame = byId('frame');
  const preview = byId('preview');
  const panel = byId('controls');
  const guides = byId('guides');
  const status = byId<HTMLOutputElement>('status');
  const formatInput = byId<HTMLSelectElement>('format');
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
  const clean = byId<HTMLButtonElement>('clean');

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

  const level = createTestArena();
  scene.add(level.root);
  const obstacles: THREE.Box3[] = [];
  level.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !obj.userData.cameraIgnore && !obj.userData.noCollision) {
      obstacles.push(new THREE.Box3().setFromObject(obj));
    }
  });

  const vehicle = FLEET.find(({ id }) => id === 'fusao')!;
  const asset = buildCarAsset(vehicle.design);
  const car = createCarModelFromAsset(asset, vehicle.paint, vehicle.modelInterior, { distanceLod: false });
  scene.add(car.root);
  car.root.position.y = -asset.geometry.groundOffset;
  const eyes = car.eyes.getWorldPosition(new THREE.Vector3());
  const forward = new THREE.Vector3(0, Math.sin(config.camera.cockpitPitch), Math.cos(config.camera.cockpitPitch));
  const cockpit: CameraPose = {
    position: eyes.toArray(),
    target: eyes.clone().addScaledVector(forward, 2).toArray(),
    fov: config.camera.cockpitFov,
    cockpit: true,
  };
  const { presets, tracks } = makeComposition(cockpit);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (error) {
    const header = panel.querySelector('header')!;
    status.value = 'A prévia precisa de WebGL 2.';
    panel.replaceChildren(header, status);
    console.error(error);
    return;
  }
  renderer.setClearColor(0x090b0d);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const reflections = pmrem.fromScene(room, 0.04);
  car.setEnvironment(reflections.texture);
  room.dispose();
  pmrem.dispose();
  frame.prepend(renderer.domElement);
  const cinematic = new CinematicCamera(obstacles, new THREE.Box3().setFromObject(car.root));

  let format: Format = 'vertical';
  let time = 0;
  let draft: CameraPose | undefined;
  let startedAt: number | undefined;
  let frameRequest = 0;
  let cameraState: ReturnType<CinematicCamera['apply']>;
  const events = new AbortController();
  const listeners = { signal: events.signal };

  function seek(next: number): void {
    time = THREE.MathUtils.clamp(next, 0, duration);
    draft = undefined;
    presetInput.value = '';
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
    const { width, height } = formats[format];
    cameraState = cinematic.apply(draft ?? sampleCamera(tracks[format], time), width / height);
    if (cameraState === 'blocked') renderer.clear();
    else renderer.render(scene, cinematic.camera);
  }

  function refresh(): void {
    draw();
    timeInput.value = String(time);
    timeValue.value = `${time.toFixed(3)} s`;
    const track = tracks[format];
    const atKey = track.some((key) => key.time === time);
    keyframes.value = atKey ? String(time) : '';
    remove.disabled = !atKey || time === 0;
    save.disabled = cameraState === 'blocked';
    render.disabled = cameraState === 'blocked';
    status.value = cameraState === 'blocked' ? 'A pose está obstruída. Ajuste a posição ou o alvo.'
      : cameraState === 'adjusted' ? 'Câmera aproximada para evitar a geometria do cenário.'
      : draft ? 'Pose em edição' : '';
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
    play.textContent = 'Reproduzir';
  }

  function tick(now: number): void {
    if (startedAt === undefined) return;
    seek(Math.round((now - startedAt)) / 1000);
    if (time === duration) pause();
    else frameRequest = requestAnimationFrame(tick);
  }

  function setClean(value: boolean): void {
    panel.hidden = value;
    guides.hidden = value || !safe.checked;
    document.body.classList.toggle('clean', value);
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
    if (time === duration) seek(0);
    startedAt = performance.now() - time * 1000;
    play.textContent = 'Pausar';
    frameRequest = requestAnimationFrame(tick);
  }, listeners);
  byId('replay').addEventListener('click', () => { pause(); seek(0); }, listeners);
  presetInput.addEventListener('change', () => {
    if (!presetInput.value) return;
    pause();
    draft = presets[format][presetInput.value as keyof typeof presets[Format]];
    updateFields(draft);
    refresh();
  }, listeners);
  poseInputs.forEach((input) => input.addEventListener('input', editPose, listeners));
  cabin.addEventListener('change', editPose, listeners);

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

  const observer = new ResizeObserver(resize);
  observer.observe(preview);
  function dispose(): void {
    pause();
    events.abort();
    observer.disconnect();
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
    materials.forEach((material) => {
      if (material instanceof THREE.MeshStandardMaterial) material.map?.dispose();
      material.dispose();
    });
    sun.shadow.dispose();
    reflections.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
  window.addEventListener('pagehide', (event) => { if (!event.persisted) dispose(); }, listeners);
  import.meta.hot?.dispose(dispose);
  setFormat();
}
