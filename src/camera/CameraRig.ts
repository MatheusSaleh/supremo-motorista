// Câmera em terceira pessoa: orbita o alvo com yaw/pitch, zoom no scroll,
// suavização exponencial e raycast (BVH) para não atravessar paredes.
// Modo perseguição (passando `chase` em update): fica atrás da direção do movimento,
// afasta com a velocidade e abre o FOV; mexer o mouse olha em volta por alguns instantes.
import * as THREE from 'three';
import type { Config } from '../config';
import { clamp, damp, dampAngle, wrapAngle } from '../core/math';

export interface ChaseTarget {
  /** Direção para onde a câmera deve olhar (rad, 0 = +Z). */
  heading: number;
  /** Velocidade (m/s). */
  speed: number;
}

export class CameraRig {
  yaw = 0;
  pitch: number;
  /** Distância desejada pelo jogador (zoom). */
  distance: number;

  /** Multiplicador da distância no modo perseguição (scroll). */
  chaseZoom = 1;
  /** Dentro de um prédio: distância e pitch limitados (cfg.camera.indoor). */
  indoor = false;

  private currentDistance: number;
  /**
   * Materiais de parede dissolvidos neste frame (dithering via alphaHash, interiores I2): quando uma
   * parede marcada `fadeOccluder` fica entre a câmera e o Josué num interior/saguão, ela fica
   * semitransparente em vez de a câmera pular para dentro do cômodo de uma vez.
   */
  private readonly faded = new Set<THREE.Material>();
  private lookIdle = Infinity; // tempo desde o último movimento do mouse
  private readonly smoothTarget = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly dir = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private initialized = false;

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    private readonly cfg: Config,
    /** Malhas contra as quais a câmera colide (devem ter BVH). */
    private readonly colliders: (origin: THREE.Vector3, dir: THREE.Vector3, far: number) => readonly THREE.Object3D[],
  ) {
    this.pitch = cfg.camera.pitch;
    this.distance = cfg.camera.distance;
    this.currentDistance = this.distance;
    this.raycaster.firstHitOnly = true;
  }

  handleInput(mouseDX: number, mouseDY: number, wheel: number): void {
    const c = this.cfg.camera;
    this.yaw = wrapAngle(this.yaw - mouseDX * c.mouseSensitivity);
    this.pitch = clamp(this.pitch + mouseDY * c.mouseSensitivity, c.minPitch, c.maxPitch);
    const zoom = Math.exp(wheel * c.zoomSensitivity);
    this.distance = clamp(this.distance * zoom, c.minDistance, c.maxDistance);
    this.chaseZoom = clamp(this.chaseZoom * zoom, 0.6, 1.8);
    if (mouseDX !== 0 || mouseDY !== 0) this.lookIdle = 0;
  }

  // Câmera de cockpit: olhar livre (relativo ao carro) que volta para a frente sozinho.
  private lookYaw = 0;
  private lookPitch = 0;
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpE = new THREE.Euler(0, 0, 0, 'YXZ');

  /**
   * Primeira pessoa no banco do motorista. `eyes` é um objeto preso ao carro (frente = +Z local).
   * Usa os mesmos deltas de mouse: chame handleInput antes, como no modo normal.
   */
  updateCockpit(dt: number, eyes: THREE.Object3D, mouseDX: number, mouseDY: number): void {
    const c = this.cfg.camera;
    this.lookIdle += dt;
    if (mouseDX !== 0 || mouseDY !== 0) {
      this.lookYaw = clamp(this.lookYaw - mouseDX * c.mouseSensitivity, -1.9, 1.9);
      this.lookPitch = clamp(this.lookPitch - mouseDY * c.mouseSensitivity, -0.7, 0.5);
    } else if (this.lookIdle > c.chase.freeLookTime) {
      const k = damp(c.chase.yawDamping, dt);
      this.lookYaw -= this.lookYaw * k;
      this.lookPitch -= this.lookPitch * k;
    }
    eyes.getWorldPosition(this.camera.position);
    eyes.getWorldQuaternion(this.tmpQ);
    // A câmera olha para −Z; o carro anda para +Z: meia-volta + olhar livre.
    // Olhar um pouco para baixo por padrão: volante e mãos entram no quadro.
    this.camera.quaternion.copy(this.tmpQ).multiply(new THREE.Quaternion().setFromEuler(this.tmpE.set(this.lookPitch + c.cockpitPitch, Math.PI + this.lookYaw, 0)));
    if (Math.abs(this.camera.fov - c.cockpitFov) > 0.01) {
      this.camera.fov = c.cockpitFov;
      this.camera.updateProjectionMatrix();
    }
    // Ao voltar para a câmera externa, ela recomeça suave a partir de onde o carro está.
    this.smoothTarget.copy(this.camera.position);
  }

  /**
   * Recomeça do zero no próximo update (sem suavizar a partir da posição antiga): usado ao atravessar uma
   * porta de interior, quando o Josué é teleportado para longe.
   */
  snap(yaw?: number): void {
    if (yaw !== undefined) this.yaw = yaw;
    this.initialized = false;
    this.currentDistance = 0.5;
  }

  /** Direção "para frente" da câmera projetada no chão (XZ), normalizada. */
  forward(out: THREE.Vector3): THREE.Vector3 {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  /** @param focus pés do personagem ou centro do carro; @param chase ativa o modo perseguição. */
  update(dt: number, focus: THREE.Vector3Like, chase?: ChaseTarget): void {
    const c = this.cfg.camera;
    this.distance = clamp(this.distance, c.minDistance, c.maxDistance);
    this.lookIdle += dt;

    let distance = this.distance;
    let height = c.targetHeight;
    let fov = c.fov;
    let padding = c.collisionPadding;
    if (this.indoor) {
      const ind = c.indoor;
      distance = Math.min(distance, ind.distance);
      this.pitch = Math.min(this.pitch, ind.maxPitch);
      height = ind.targetHeight;
      fov = ind.fov;
      padding = ind.collisionPadding;
    } else if (chase) {
      const ch = c.chase;
      if (this.lookIdle > ch.freeLookTime) {
        this.yaw = wrapAngle(dampAngle(this.yaw, chase.heading + Math.PI, ch.yawDamping, dt));
        this.pitch += (ch.pitch - this.pitch) * damp(ch.yawDamping, dt);
      }
      distance = Math.min(ch.distance + chase.speed * ch.distancePerSpeed, ch.maxDistance) * this.chaseZoom;
      height = ch.targetHeight;
      fov += ch.fovBoost * clamp(chase.speed / this.cfg.car.maxSpeed, 0, 1);
    }
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov += (fov - this.camera.fov) * damp(4, dt);
      this.camera.updateProjectionMatrix();
    }

    const target = this.target.set(focus.x, focus.y + height, focus.z);
    if (!this.initialized) {
      this.smoothTarget.copy(target);
      this.initialized = true;
    } else {
      this.smoothTarget.lerp(target, damp(c.followDamping, dt));
    }

    // Direção do alvo para a câmera (coordenadas esféricas).
    const cp = Math.cos(this.pitch);
    this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);

    // Colisão: se algo estiver entre o alvo e a câmera, aproxima na hora; afasta suavemente.
    // Exceção (interiores): parede marcada para dithering se dissolve e a distância fica — sem o
    // tranco de encurtar de uma vez ao virar num corredor ou encostar no vidro do saguão.
    for (const m of this.faded) m.opacity = 1;
    this.faded.clear();
    let allowed = distance;
    this.raycaster.set(this.smoothTarget, this.dir);
    this.raycaster.far = distance + padding;
    const hit = this.raycaster.intersectObjects(this.colliders(this.smoothTarget, this.dir, this.raycaster.far) as THREE.Object3D[], false)[0];
    if (hit) {
      // Dissolver é o último recurso: só quando encurtar deixaria a câmera colada no Josué (parede
      // a menos de ~1 m das costas). Fora isso, encurtar mantém a câmera dentro do cômodo — atravessar
      // a parede a colocaria dentro do núcleo de serviços ou do prédio vizinho.
      if (this.indoor && hit.object.userData.fadeOccluder && hit.distance < 1.0) {
        const mats = (hit.object as THREE.Mesh).material;
        for (const m of Array.isArray(mats) ? mats : [mats]) {
          m.opacity = 0.15;
          this.faded.add(m);
        }
      } else {
        allowed = Math.max(c.minDistance * 0.25, hit.distance - padding);
      }
    }

    if (allowed < this.currentDistance) this.currentDistance = allowed;
    else this.currentDistance += (allowed - this.currentDistance) * damp(c.zoomDamping, dt);

    this.camera.position.copy(this.smoothTarget).addScaledVector(this.dir, this.currentDistance);
    this.camera.lookAt(this.smoothTarget);
  }
}
