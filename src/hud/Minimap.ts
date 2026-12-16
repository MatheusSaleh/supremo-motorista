// Minimapa circular em canvas 2D. A imagem de fundo é gerada uma única vez renderizando o nível
// de cima (câmera ortográfica), então funciona para qualquer Level: procedural ou .glb.
import * as THREE from 'three';
import type { Landmark, Level, LevelBounds } from '../world/Level';

export interface MinimapActor {
  x: number;
  z: number;
  yaw: number;
  /** Cor da seta (outros atores; ex.: perseguidores da facção). */
  color?: string;
}

/** Área colorida pintada sobre a imagem do minimapa (ex.: territórios das facções). */
export interface MinimapZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  color: string;
}

/** Pinta zonas semitransparentes, com contorno tracejado, sobre a imagem já capturada do mapa. */
export function paintZones(image: HTMLCanvasElement, bounds: LevelBounds, zones: readonly MinimapZone[]): void {
  const ctx = image.getContext('2d')!;
  const sx = image.width / (bounds.maxX - bounds.minX);
  const sz = image.height / (bounds.maxZ - bounds.minZ);
  for (const z of zones) {
    const x = (z.minX - bounds.minX) * sx;
    const y = (z.minZ - bounds.minZ) * sz;
    const w = (z.maxX - z.minX) * sx;
    const h = (z.maxZ - z.minZ) * sz;
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = z.color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = z.color;
    ctx.lineWidth = Math.max(2, image.width / 600);
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
}

/**
 * Renderiza o nível visto de cima para um canvas (norte do mapa = −Z no topo).
 * A leitura dos pixels é assíncrona (não trava o navegador esperando a GPU).
 */
export async function bakeMinimapImage(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  bounds: LevelBounds,
  hidden: THREE.Object3D[],
  maxPx = 2048,
): Promise<HTMLCanvasElement> {
  const wM = bounds.maxX - bounds.minX;
  const hM = bounds.maxZ - bounds.minZ;
  const ppm = Math.min(1, maxPx / Math.max(wM, hM)); // pixels por metro
  const W = Math.max(1, Math.round(wM * ppm));
  const H = Math.max(1, Math.round(hM * ppm));
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;

  const cam = new THREE.OrthographicCamera(-wM / 2, wM / 2, hM / 2, -hM / 2, 1, 3000);
  cam.position.set(cx, 1500, cz);
  cam.up.set(0, 0, -1); // topo da imagem = −Z
  cam.lookAt(cx, 0, cz);

  const rt = new THREE.WebGLRenderTarget(W, H);
  rt.texture.colorSpace = THREE.SRGBColorSpace;

  // Sem neblina, céu, jogador etc. durante a captura.
  // (alterar near/far em vez de remover a neblina evita recompilar os shaders)
  const fog = scene.fog instanceof THREE.Fog ? scene.fog : null;
  const fogRange = fog ? [fog.near, fog.far] : null;
  const background = scene.background;
  const visibility = hidden.map((o) => o.visible);
  if (fog) {
    fog.near = 1e6;
    fog.far = 1e7;
  }
  scene.background = new THREE.Color(0x5d8a3e);
  hidden.forEach((o) => (o.visible = false));

  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  if (fog && fogRange) [fog.near, fog.far] = fogRange;
  scene.background = background;
  hidden.forEach((o, i) => (o.visible = visibility[i]));

  const pixels = new Uint8Array(W * H * 4);
  await renderer.readRenderTargetPixelsAsync(rt, 0, 0, W, H, pixels);
  rt.dispose();

  // readPixels vem de baixo para cima: inverte as linhas.
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const row = W * 4;
  for (let y = 0; y < H; y++) img.data.set(pixels.subarray((H - 1 - y) * row, (H - y) * row), y * row);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface MinimapMarker {
  x: number;
  z: number;
  color: string;
}

export class Minimap {
  readonly element: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bounds: LevelBounds;
  private readonly landmarks: Landmark[];
  private dpr = 1;

  /** Imagem de fundo; null até a captura terminar (mostra só o fundo verde). */
  image: HTMLCanvasElement | null = null;

  constructor(
    level: Level,
    private readonly sizePx = 190,
    /** Raio visível em metros. */
    public viewRadius = 160,
  ) {
    this.bounds = level.bounds;
    this.landmarks = level.landmarks;
    this.element = document.createElement('canvas');
    this.element.className = 'hud-minimap';
    this.ctx = this.element.getContext('2d')!;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.element.width = this.element.height = Math.round(this.sizePx * this.dpr);
    this.element.style.width = this.element.style.height = `${this.sizePx}px`;
  }

  /**
   * @param cameraYaw  yaw do CameraRig; com rotate=true a direção da câmera aponta para cima.
   * @param others     outros atores a marcar no mapa (ex.: perseguidores).
   */
  draw(
    player: MinimapActor,
    cameraYaw: number,
    rotate: boolean,
    others: readonly MinimapActor[] = [],
    markers: readonly MinimapMarker[] = [],
  ): void {
    const ctx = this.ctx;
    const r = this.sizePx / 2;
    const rot = rotate ? cameraYaw : Math.PI / 2; // sem girar: norte (−X) para cima
    const scale = r / this.viewRadius;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    // Mundo (x, z) → tela, relativo ao centro do minimapa.
    const toScreen = (x: number, z: number) => {
      const dx = (x - player.x) * scale;
      const dz = (z - player.z) * scale;
      return { x: dx * cos - dz * sin, y: dx * sin + dz * cos };
    };

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.sizePx, this.sizePx);

    // Mapa (recortado em círculo).
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#4f7a34';
    ctx.fillRect(0, 0, this.sizePx, this.sizePx);
    ctx.translate(r, r);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.translate(-player.x, -player.z);
    const b = this.bounds;
    ctx.imageSmoothingEnabled = true;
    if (this.image) ctx.drawImage(this.image, b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
    ctx.restore();

    ctx.save();
    ctx.translate(r, r);

    // Pontos de interesse: dentro do círculo com nome; fora, um ponto na borda.
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labels: { x: number; y: number; w: number }[] = [];
    // Marcos primeiro (ponto + nome; fora do círculo, ponto na borda); depois os nomes de bairros/setores,
    // menores e sem ponto, só onde couberem.
    const ordered = [...this.landmarks].sort((a, c) => Number(!!a.minor) - Number(!!c.minor));
    for (const lm of ordered) {
      const p = toScreen(lm.x, lm.z);
      const d = Math.hypot(p.x, p.y);
      const inside = d < r - 14;
      if (lm.minor && !inside) continue;
      if (lm.icon === 'office') {
        const k = inside ? 1 : (r - 9) / d;
        this.drawOfficeIcon(p.x * k, p.y * k, inside ? 7 : 5);
      } else if (lm.icon === 'mission') {
        const k = inside ? 1 : (r - 9) / d;
        this.drawMissionIcon(p.x * k, p.y * k, inside ? 7 : 5);
      } else if (!lm.minor) {
        const k = inside ? 1 : (r - 8) / d;
        ctx.fillStyle = '#ffd34d';
        ctx.beginPath();
        ctx.arc(p.x * k, p.y * k, inside ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = lm.minor ? 'italic 500 9px system-ui, sans-serif' : '600 10px system-ui, sans-serif';
      // Pula o nome se encostar em outro já desenhado (o ponto continua).
      const w = ctx.measureText(lm.name).width;
      const y = lm.minor ? p.y + 3 : p.y - (lm.icon ? 11 : 7);
      const overlaps = labels.some((l) => Math.abs(l.y - y) < 12 && Math.abs(l.x - p.x) < (l.w + w) / 2 + 4);
      if (inside && !overlaps) {
        labels.push({ x: p.x, y, w });
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.strokeText(lm.name, p.x, y);
        ctx.fillStyle = lm.minor ? 'rgba(235,240,245,0.85)' : '#fff';
        ctx.fillText(lm.name, p.x, y);
      }
    }

    for (const o of others) {
      const p = toScreen(o.x, o.z);
      if (Math.hypot(p.x, p.y) > r - 6) continue;
      this.drawArrow(p.x, p.y, Math.PI - o.yaw + rot, o.color ?? '#4fc3ff', 5);
    }

    // Alvos (corridas): dentro do círculo, um alvo; fora, uma seta presa na borda apontando para ele.
    for (const mk of markers) {
      const p = toScreen(mk.x, mk.z);
      const d = Math.hypot(p.x, p.y);
      const edge = r - 12;
      ctx.fillStyle = mk.color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      if (d <= edge) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#000';
        ctx.fill();
      } else {
        const k = edge / d;
        this.drawArrow(p.x * k, p.y * k, Math.atan2(p.x, -p.y), mk.color, 7);
      }
    }

    // Jogador local (sempre no centro). Seta "para cima" na tela = olhando para −Z sem rotação.
    this.drawArrow(0, 0, Math.PI - player.yaw + rot, '#ff5a36', 7);

    // Indicador do norte (−X no mundo).
    const n = { x: -cos, y: -sin };
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(n.x * (r - 11), n.y * (r - 11), 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', n.x * (r - 11), n.y * (r - 11) + 0.5);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();

    // Borda.
    ctx.beginPath();
    ctx.arc(r, r, r - 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
  }

  /** Prédio de missão (I2): folha de ofício âmbar com o carimbo vermelho no canto. */
  private drawMissionIcon(x: number, y: number, half: number): void {
    const ctx = this.ctx;
    ctx.save();
    const w = half * 1.5;
    const h = half * 2;
    ctx.fillStyle = '#f7f5ee';
    ctx.strokeStyle = '#b7791f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 1.5);
    ctx.fill();
    ctx.stroke();
    if (half >= 6) {
      // Linhas do ofício e o carimbo.
      ctx.strokeStyle = 'rgba(60,60,60,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x - w / 2 + 2.5, y - h / 2 + 3.5 + i * 3);
        ctx.lineTo(x + w / 2 - 2.5, y - h / 2 + 3.5 + i * 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(x + w / 2 - 3.5, y + h / 2 - 3.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Escritório do Josué: quadradinho escuro com "</>" ciano (as cores da sala e da vitrine). */
  private drawOfficeIcon(x: number, y: number, half: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#1d2a33';
    ctx.strokeStyle = '#43e6ed';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - half, y - half, half * 2, half * 2, 2);
    ctx.fill();
    ctx.stroke();
    if (half >= 6) {
      ctx.fillStyle = '#43e6ed';
      ctx.font = `bold ${Math.round(half * 1.05)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('</>', x, y + 0.5);
    }
    ctx.restore();
  }

  private drawArrow(x: number, y: number, angle: number, color: string, size: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.4);
    ctx.lineTo(size, size);
    ctx.lineTo(0, size * 0.45);
    ctx.lineTo(-size, size);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.restore();
  }
}
