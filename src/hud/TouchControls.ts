// Controles de toque (celular/tablet): joystick analógico flutuante à esquerda (aparece onde o polegar
// encosta), arrastar à direita para a câmera e botões de ação em arco ao redor do polegar direito.
// Botões viram teclas virtuais e o joystick vira um eixo analógico no Input: o resto do jogo não muda.
import { t } from '../core/i18n';
import type { Input } from '../core/Input';
import { canFullscreen, enterFullscreen, exitFullscreen, haptic, isFullscreen } from '../core/platform';
import type { HudMode } from './controls';

export { isTouchDevice } from '../core/platform';

/** Fração do raio ignorada no centro do joystick (evita andar sem querer ao apoiar o dedo). */
const DEAD_ZONE = 0.12;
/** Sensibilidade da câmera ao arrastar (pixels de tela → "pixels de mouse"). */
const LOOK_GAIN = 1.5;

// Ícones em SVG (glifos como ⛶ não existem nas fontes de todo celular).
const ICON_FULLSCREEN = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>`;

export class TouchControls {
  readonly element: HTMLElement;
  private readonly zone: HTMLElement;
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly buttons: Record<string, HTMLButtonElement> = {};
  private readonly fullscreenBtn: HTMLButtonElement;
  private stickPointer: number | null = null;
  private stickCenter = { x: 0, y: 0 };
  private lookPointer: number | null = null;
  private lastLook = { x: 0, y: 0 };
  private readonly held = new Map<string, number>(); // tecla → pointerId que a segura
  private mode: HudMode | null = null;
  private useAction = false;
  private active = true;

  constructor(
    private readonly input: Input,
    onPause: () => void,
  ) {
    const el = document.createElement('div');
    el.className = 'touch-controls';
    el.innerHTML = `
      <div class="touch-look" data-ref="look"></div>
      <div class="touch-zone" data-ref="zone"></div>
      <div class="touch-stick" data-ref="stick"><div class="touch-knob" data-ref="knob"></div></div>
      <div class="touch-buttons">
        <button type="button" data-key="Space" class="tb-main"></button>
        <button type="button" data-key="ShiftLeft" class="tb-shift"></button>
        <button type="button" data-key="KeyE" class="tb-e"></button>
        <button type="button" data-key="KeyH" class="tb-h">${t('touch.horn')}</button>
        <button type="button" data-key="KeyC" class="tb-c small">${t('touch.camera')}</button>
        <button type="button" data-key="KeyR" class="tb-r small" aria-label="${t('controls.resetCar')}">↻</button>
      </div>
      <div class="touch-top">
        <button type="button" class="touch-fs" data-ref="fullscreen" aria-label="${t('touch.fullscreen')}">${ICON_FULLSCREEN}</button>
        <button type="button" class="touch-pause" data-ref="pause" aria-label="${t('pause.title')}">${ICON_PAUSE}</button>
      </div>`;
    this.element = el;
    const q = <T extends HTMLElement>(ref: string) => el.querySelector<T>(`[data-ref="${ref}"]`)!;
    this.zone = q('zone');
    this.stick = q('stick');
    this.knob = q('knob');
    this.fullscreenBtn = q<HTMLButtonElement>('fullscreen');
    this.fullscreenBtn.hidden = !canFullscreen();

    // Joystick: o toque em qualquer ponto da zona esquerda centraliza a base ali.
    this.zone.addEventListener('pointerdown', (e) => {
      if (this.stickPointer !== null || !this.active) return;
      e.preventDefault();
      this.stickPointer = e.pointerId;
      this.zone.setPointerCapture(e.pointerId);
      const zr = this.zone.getBoundingClientRect();
      const r = this.stick.offsetWidth / 2;
      // A base não sai da zona (nem fica cortada na borda da tela).
      const cx = Math.min(Math.max(e.clientX, zr.left + r), zr.right - r);
      const cy = Math.min(Math.max(e.clientY, zr.top + r), zr.bottom - r);
      this.stickCenter = { x: cx, y: cy };
      this.stick.classList.add('active');
      const box = this.element.getBoundingClientRect(); // a base é posicionada dentro dos controles
      this.stick.style.left = `${cx - box.left - r}px`;
      this.stick.style.top = `${cy - box.top - r}px`;
      this.stick.style.bottom = 'auto';
      this.moveStick(e);
    });
    this.zone.addEventListener('pointermove', (e) => e.pointerId === this.stickPointer && this.moveStick(e));
    const releaseStick = (e: PointerEvent) => e.pointerId === this.stickPointer && this.releaseStick();
    this.zone.addEventListener('pointerup', releaseStick);
    this.zone.addEventListener('pointercancel', releaseStick);

    // Arrastar na área da direita gira a câmera.
    const look = q('look');
    look.addEventListener('pointerdown', (e) => {
      if (this.lookPointer !== null) return;
      this.lookPointer = e.pointerId;
      look.setPointerCapture(e.pointerId);
      this.lastLook = { x: e.clientX, y: e.clientY };
    });
    look.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointer) return;
      input.addLook((e.clientX - this.lastLook.x) * LOOK_GAIN, (e.clientY - this.lastLook.y) * LOOK_GAIN);
      this.lastLook = { x: e.clientX, y: e.clientY };
    });
    const endLook = (e: PointerEvent) => e.pointerId === this.lookPointer && (this.lookPointer = null);
    look.addEventListener('pointerup', endLook);
    look.addEventListener('pointercancel', endLook);

    // Botões seguram a tecla enquanto pressionados.
    for (const b of el.querySelectorAll<HTMLButtonElement>('[data-key]')) {
      const key = b.dataset.key!;
      this.buttons[key] = b;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.held.set(key, e.pointerId);
        input.setVirtualKey(key, true);
        b.classList.add('on');
        haptic();
      });
      const up = (e: PointerEvent) => {
        if (this.held.get(key) !== e.pointerId) return;
        this.held.delete(key);
        input.setVirtualKey(key, false);
        b.classList.remove('on');
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    q('pause').addEventListener('click', () => {
      haptic();
      onPause();
    });
    this.fullscreenBtn.addEventListener('click', () => (isFullscreen() ? exitFullscreen() : enterFullscreen()));
  }

  /** Atualiza os rótulos dos botões conforme a pé / dirigindo. */
  setMode(mode: HudMode, useAction: boolean): void {
    const driving = mode === 'driving';
    if (mode !== this.mode || useAction !== this.useAction) {
      this.useAction = useAction;
      this.buttons.KeyE.textContent = t(driving ? 'touch.exit' : useAction ? 'touch.use' : 'touch.enter');
    }
    if (mode === this.mode) return;
    this.mode = mode;
    this.element.dataset.mode = mode;
    this.buttons.Space.textContent = t(driving ? 'touch.handbrake' : 'touch.jump');
    this.buttons.ShiftLeft.textContent = t(driving ? 'touch.turbo' : 'touch.run');
    for (const k of ['KeyH', 'KeyC', 'KeyR']) this.buttons[k].hidden = !driving;
  }

  /** Esconde os controles (pausa, menus) e solta tudo o que estava pressionado. */
  setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    this.element.classList.toggle('inactive', !active);
    if (!active) this.releaseAll();
  }

  /** Um toque rápido numa tecla (ex.: tocar no aviso "E — Entrar"). */
  tap(key: string): void {
    haptic();
    this.input.setVirtualKey(key, true);
    window.setTimeout(() => {
      if (!this.held.has(key)) this.input.setVirtualKey(key, false);
    }, 90);
  }

  private releaseAll(): void {
    this.releaseStick();
    this.lookPointer = null;
    for (const key of this.held.keys()) {
      this.input.setVirtualKey(key, false);
      this.buttons[key]?.classList.remove('on');
    }
    this.held.clear();
  }

  private releaseStick(): void {
    this.stickPointer = null;
    this.knob.style.transform = '';
    this.stick.classList.remove('active');
    this.stick.style.left = this.stick.style.top = this.stick.style.bottom = '';
    this.input.setStick(0, 0);
  }

  private moveStick(e: PointerEvent): void {
    const radius = this.stick.offsetWidth / 2;
    let x = (e.clientX - this.stickCenter.x) / radius;
    let y = (e.clientY - this.stickCenter.y) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this.knob.style.transform = `translate(${x * radius * 0.62}px, ${y * radius * 0.62}px)`;
    // Zona morta radial, reescalada para o valor sair de 0 suavemente na borda dela.
    const m = Math.min(1, len);
    const k = m < DEAD_ZONE ? 0 : (m - DEAD_ZONE) / (1 - DEAD_ZONE) / (m || 1);
    this.input.setStick(x * k, y * k);
  }
}
