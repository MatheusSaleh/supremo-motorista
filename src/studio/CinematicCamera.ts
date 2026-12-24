import * as THREE from 'three';

export type Point = readonly [number, number, number];
export interface CameraPose {
  position: Point;
  target: Point;
  fov: number;
  cockpit?: boolean;
}
export interface CameraKeyframe extends CameraPose {
  time: number;
  transition: 'smooth' | 'cut';
}

const mixPoint = (a: Point, b: Point, t: number): Point =>
  [THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[1], b[1], t), THREE.MathUtils.lerp(a[2], b[2], t)];

/** A faixa deve ter ao menos uma chave, em ordem crescente de tempo (segundos). */
export function sampleCamera(keys: readonly CameraKeyframe[], time: number): CameraPose {
  const nextIndex = keys.findIndex((key) => key.time > time);
  if (nextIndex === -1) return keys[keys.length - 1];
  const next = keys[nextIndex];
  if (nextIndex === 0) return next;
  const previous = keys[nextIndex - 1];
  if (next.transition === 'cut' || Boolean(next.cockpit) !== Boolean(previous.cockpit)) return previous;

  const linear = (time - previous.time) / (next.time - previous.time);
  const eased = THREE.MathUtils.smoothstep(linear, 0, 1);
  return {
    position: mixPoint(previous.position, next.position, eased),
    target: mixPoint(previous.target, next.target, eased),
    fov: THREE.MathUtils.lerp(previous.fov, next.fov, eased),
    cockpit: previous.cockpit,
  };
}

export class CinematicCamera {
  readonly camera: THREE.PerspectiveCamera;

  /** Volumes conservadores do cenário estático, em coordenadas de mundo. */
  constructor(
    private readonly obstacles: readonly THREE.Box3[],
    private readonly vehicleBounds: THREE.Box3,
    far = 500,
  ) {
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.04, far);
  }
  private readonly target = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly size = new THREE.Vector2();

  /**
   * Encurta o plano quando um obstáculo intercepta o segmento alvo–câmera.
   * A margem inclui os cantos do plano de corte próximo para ambas as proporções.
   * Retorna o estado para a prévia sinalizar o ajuste ou bloquear uma pose inválida.
   */
  apply(pose: CameraPose, aspect: number): 'ok' | 'adjusted' | 'blocked' {
    this.camera.aspect = aspect;
    this.camera.fov = pose.fov;
    this.camera.updateProjectionMatrix();
    this.camera.getViewSize(this.camera.near, this.size);
    const padding = Math.hypot(this.size.x / 2, this.size.y / 2, this.camera.near) + 0.05;
    this.target.fromArray(pose.target);
    this.direction.fromArray(pose.position).sub(this.target);
    const distance = this.direction.length();
    if (!Number.isFinite(distance) || distance <= padding) return 'blocked';
    this.direction.divideScalar(distance);
    const ray = new THREE.Ray(this.target, this.direction);
    const expanded = new THREE.Box3();
    const hit = new THREE.Vector3();
    let allowed = distance;

    for (const obstacle of this.obstacles) {
      expanded.copy(obstacle).expandByScalar(padding);
      if (expanded.containsPoint(this.target)) return 'blocked';
      if (ray.intersectBox(expanded, hit)) allowed = Math.min(allowed, hit.distanceTo(this.target) - 0.001);
    }
    if (allowed <= padding) return 'blocked';
    ray.at(allowed, hit);
    if (!pose.cockpit && expanded.copy(this.vehicleBounds).expandByScalar(padding).containsPoint(hit)) {
      return 'blocked';
    }
    this.camera.position.copy(hit);
    this.camera.lookAt(this.target);
    return allowed < distance ? 'adjusted' : 'ok';
  }
}
