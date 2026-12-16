import * as THREE from 'three';
import { advanceTrafficCar, createTrafficCar, startTrafficWalker, type TrafficCar, type TrafficObstacle } from '../ambient/trafficMotion';
import { config } from '../config';
import { createRng } from '../core/random';
import { simpleCarGeometry } from '../vehicle/simpleCarGeometry';
import type { RoadGraph } from '../world/RoadGraph';
import { OFFICE } from '../world/office/geometry';
import { FLAT_CAR_Y } from './liveLogic';

interface WindowCar extends TrafficCar {
  hiddenTime: number;
}

const CAR_RADIUS = 4; // cobre a silhueta inteira, com folga para o balanço da câmera
const SPAWN_MARGIN = 100;
const NEARBY_M = 480;
const RECYCLE_AFTER_S = 20;
const SAMPLE_FRAMES = 180;

/** Tráfego local da vitrine, com o chão plano e todos os NPCs na mesma malha. */
export class WindowTraffic {
  private readonly cars: WindowCar[] = [];
  private readonly rng = createRng(4242);
  private readonly material: THREE.MeshStandardMaterial;
  private readonly mesh: THREE.InstancedMesh;
  private readonly frustum = new THREE.Frustum();
  private readonly projView = new THREE.Matrix4();
  private readonly sphere = new THREE.Sphere();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private target: number;
  private samples = 0;
  private elapsedMs = 0;

  constructor(scene: THREE.Scene, private readonly graph: RoadGraph, private readonly mobile: boolean, private readonly debug: boolean) {
    this.target = mobile ? config.showcase.trafficMobile : config.showcase.trafficDesktop;
    const emission = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1);
    emission.needsUpdate = true;
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.45, metalness: 0.25, vertexColors: true,
      emissive: 0xffefd0, emissiveMap: emission, emissiveIntensity: 0,
    });
    this.mesh = new THREE.InstancedMesh(simpleCarGeometry(true), this.material, this.target);
    this.mesh.name = 'trafego-vitrine';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // cada carro é recortado antes de enviar as instâncias
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.color);
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  /** Antes do primeiro quadro, já deixa carros circulando no trecho visível. */
  seed(camera: THREE.Camera): void {
    this.setView(camera);
    // Reserva alguns carros para o trecho em primeiro plano, que ocupa poucos nós do grafo.
    for (let i = 0; i < this.target * 12 && this.cars.length < this.target / 4; i++) this.trySpawn([], NEARBY_M);
    for (let i = 0; i < this.target * 12 && this.cars.length < this.target; i++) this.trySpawn([], Infinity);
  }

  update(dt: number, camera: THREE.Camera, obstacles: readonly TrafficObstacle[], lightsOn: number): void {
    const measure = this.mobile || this.debug;
    const start = measure ? performance.now() : 0;
    this.setView(camera);
    this.material.emissiveIntensity = 1.7 * lightsOn;

    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      const w = car.walker;
      if (this.inView(w.x, w.z)) {
        car.hiddenTime = 0;
        continue;
      }
      car.hiddenTime += dt;
      const atExit = w.to.edges.length === 1 && w.len - w.s < 6;
      if (atExit || car.hiddenTime >= RECYCLE_AFTER_S || this.cars.length > this.target) this.cars.splice(i, 1);
    }
    for (let i = 0; i < 4 && this.cars.length < this.target; i++) this.trySpawn(obstacles);

    let visible = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      advanceTrafficCar(this.cars, i, dt, obstacles, this.graph.nodes, this.rng);
      const w = car.walker;
      if (!this.inView(w.x, w.z)) continue;
      this.matrix.makeRotationY(w.yaw).setPosition(w.x, FLAT_CAR_Y, w.z);
      this.mesh.setMatrixAt(visible, this.matrix);
      this.mesh.setColorAt(visible++, this.color.setHex(car.color));
    }
    this.mesh.count = visible;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    if (measure) this.recordFrame(performance.now() - start);
  }

  private trySpawn(obstacles: readonly TrafficObstacle[], initialRadius?: number): void {
    const nodes = this.graph.nodes;
    const from = nodes[Math.floor(this.rng() * nodes.length)];
    if (!from?.edges.length) return;
    const edge = from.edges[Math.floor(this.rng() * from.edges.length)];
    const w = startTrafficWalker(from, nodes[edge.to], edge.cost * this.rng());
    if (initialRadius !== undefined) {
      const distanceSq = (w.x - OFFICE.x) ** 2 + (w.z - OFFICE.z) ** 2;
      if (distanceSq > initialRadius ** 2 || !this.inView(w.x, w.z)) return;
    } else {
      if (this.inView(w.x, w.z) || !this.inView(w.x, w.z, SPAWN_MARGIN)) return;
      // Prefere quem vem em direção à janela, para repor o fluxo logo depois de uma saída.
      const lookAhead = 70;
      if (!this.inView(w.x + Math.sin(w.yaw) * lookAhead, w.z + Math.cos(w.yaw) * lookAhead, 20)) return;
    }
    const tooClose = (p: TrafficObstacle) => (p.x - w.x) ** 2 + (p.z - w.z) ** 2 < 24 ** 2;
    if (this.cars.some((c) => tooClose(c.walker)) || obstacles.some(tooClose)) return;
    this.cars.push({ ...createTrafficCar(w, this.rng), hiddenTime: 0 });
  }

  private setView(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  private inView(x: number, z: number, radius = CAR_RADIUS): boolean {
    this.sphere.center.set(x, FLAT_CAR_Y, z);
    this.sphere.radius = radius;
    return this.frustum.intersectsSphere(this.sphere);
  }

  private recordFrame(ms: number): void {
    this.elapsedMs += ms;
    if (++this.samples < SAMPLE_FRAMES) return;
    const mean = this.elapsedMs / this.samples;
    if (this.debug) console.info(`[vitrine] tráfego: ${mean.toFixed(3)} ms/quadro, ${this.cars.length} carros (${this.mesh.count} no quadro), meta ${this.target}`);
    if (this.mobile && mean > config.showcase.trafficBudgetMs) {
      // Ajusta só com uma janela inteira de medição. Os carros excedentes saem pela borda.
      this.target = Math.max(2, Math.floor(this.target * 0.75));
    }
    this.elapsedMs = 0;
    this.samples = 0;
  }
}
