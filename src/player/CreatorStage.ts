// Palco da tela de personagem: uma cena pequena com o cabeçudo do jogador em cima de um tablado. Usa o
// renderer do jogo (enquanto a tela está aberta, a cidade não é desenhada) e centraliza o personagem na
// parte da tela que o painel deixa livre.
import * as THREE from 'three';
import type { Config } from '../config';
import type { PlayerPersona } from '../data/elenco';
import { Avatar } from './Avatar';
import type { CharacterAsset } from './CharacterAsset';
import { createPlayerState } from './PlayerState';

/** O que a câmera mostra: corpo inteiro, rosto, ou a cabeça com espaço para cabelo e chapéu. */
export type StageShot = 'corpo' | 'rosto' | 'cabeca';

/** Altura do centro (m, para quem tem altura 1) e tamanho (m) do que precisa caber na área livre. */
const SHOTS: Record<StageShot, { y: number; tall: number; wide: number }> = {
  corpo: { y: 0.98, tall: 2.3, wide: 1.3 },
  rosto: { y: 1.42, tall: 0.78, wide: 0.7 },
  cabeca: { y: 1.5, tall: 1.1, wide: 0.9 },
};

/** Área livre da tela, em px CSS a partir do canto do canvas. */
export interface FreeArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class CreatorStage {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  private readonly avatar: Avatar;
  private readonly state = createPlayerState('criador', '');
  private readonly owned: { dispose(): void }[] = [];
  private persona: PlayerPersona | null = null;
  private pending: PlayerPersona | null = null;
  private shot: StageShot = 'corpo';
  private yaw = 0.35;
  private yawTarget = 0.35;
  private zoom = 1;
  /** Enquadramento atual (suavizado). */
  private readonly view = { y: SHOTS.corpo.y, tall: SHOTS.corpo.tall, wide: SHOTS.corpo.wide, zoom: 1 };

  constructor(character: CharacterAsset | null, cfg: Config, environment: THREE.Texture | null) {
    const { scene } = this;
    const backdrop = gradientBackdrop();
    scene.background = backdrop;
    scene.environment = environment;
    scene.environmentIntensity = 0.45;

    const key = new THREE.DirectionalLight(0xfff1da, 2.5);
    key.position.set(2.2, 4.2, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006;
    Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 2.4, bottom: -1.2, near: 1, far: 12 });
    const rim = new THREE.DirectionalLight(0x9fd4ff, 1.5);
    rim.position.set(-3, 2.6, -3);
    scene.add(key, rim);

    const disc = new THREE.CylinderGeometry(0.95, 1.02, 0.12, 72);
    const discMat = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.85 });
    const floor = new THREE.Mesh(disc, discMat);
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    const ring = new THREE.TorusGeometry(0.985, 0.016, 10, 96).rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xffd34d, roughness: 0.5 });
    const trim = new THREE.Mesh(ring, ringMat);
    trim.position.y = -0.008;
    scene.add(floor, trim);

    this.avatar = new Avatar(character, cfg);
    scene.add(this.avatar.root);
    this.owned.push(backdrop, disc, discMat, ring, ringMat, key.shadow);
  }

  /** A malha nova é gerada no próximo quadro (arrastar um controle não acumula trabalho). */
  setPersona(persona: PlayerPersona): void {
    this.pending = persona;
  }

  setShot(shot: StageShot): void {
    if (shot === this.shot) return;
    this.shot = shot;
    this.zoom = 1;
  }

  /** Arrastar na área livre gira o personagem. */
  rotate(dx: number): void {
    this.yawTarget += dx * 0.011;
  }

  zoomBy(deltaY: number): void {
    this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(deltaY * 0.001), 0.55, 1.5);
  }

  /** Volta a olhar para a frente (ao abrir a tela). */
  reset(): void {
    this.yaw = this.yawTarget = 0.35;
    this.zoom = 1;
    this.shot = 'corpo';
    Object.assign(this.view, SHOTS.corpo, { zoom: 1 });
  }

  render(renderer: THREE.WebGLRenderer, dt: number, free: FreeArea): void {
    if (this.pending && this.pending.id !== this.persona?.id) {
      this.persona = this.pending;
      this.avatar.setPersona(this.persona);
    }
    this.pending = null;

    const k = 1 - Math.exp(-dt * 8);
    this.yaw += (this.yawTarget - this.yaw) * (1 - Math.exp(-dt * 14));
    this.state.yaw = this.yaw;
    this.avatar.update(dt, this.state);

    const height = this.persona?.height ?? 1;
    const target = SHOTS[this.shot];
    const v = this.view;
    v.y += (target.y * height - v.y) * k;
    v.tall += (target.tall * Math.max(1, height) - v.tall) * k;
    v.wide += (target.wide - v.wide) * k;
    v.zoom += (this.zoom - v.zoom) * k;

    // Metros por pixel para caber na área livre; a câmera enquadra a tela inteira nessa escala e
    // desloca o centro para o meio da área livre.
    const width = renderer.domElement.clientWidth || 1;
    const full = renderer.domElement.clientHeight || 1;
    const perPx = Math.max(v.tall / Math.max(1, free.height), v.wide / Math.max(1, free.width)) * v.zoom;
    const cam = this.camera;
    const distance = (perPx * full) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    cam.position.set(0, v.y + distance * 0.05, distance);
    cam.lookAt(0, v.y, 0);
    cam.aspect = width / full;
    cam.setViewOffset(width, full, width / 2 - (free.x + free.width / 2), full / 2 - (free.y + free.height / 2), width, full);
    renderer.render(this.scene, cam);
  }

  dispose(): void {
    this.avatar.dispose();
    for (const o of this.owned) o.dispose();
  }
}

/** Fundo do palco: céu de fim de tarde seco de Brasília, mais claro atrás do personagem. */
function gradientBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#24506b');
  g.addColorStop(0.55, '#6fa3b5');
  g.addColorStop(0.78, '#e2c9a0');
  g.addColorStop(1, '#a8573a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
