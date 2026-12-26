// Tela de personagem: o jogador monta o próprio cabeçudo antes de entrar na cidade (e quando quiser, pelo
// menu). Só DOM: os controles nascem da lista FIELDS (data/visual.ts), e cada escolha sai por callback.
import { t, type StringKey } from '../core/i18n';
import { FIELDS, FIELD_KEYS, LEVELS, LOOK_TABS, cssColor, fieldApplies, randomLook, type FieldKey, type Look, type LookTab } from '../data/visual';
import { NAME_MAX, cleanName } from '../net/protocol';

export interface CreatorCallbacks {
  onChange(look: Look): void;
  onTab(tab: LookTab): void;
  onConfirm(look: Look, nickname: string): void;
  onCancel(): void;
  /** Arrastar e rolar em cima do personagem. */
  onRotate(dx: number): void;
  onZoom(deltaY: number): void;
}

/** Quantas mudanças dá para desfazer. */
const HISTORY = 40;

/** Campos de sim ou não: viram uma chave liga/desliga. */
const isToggle = (key: FieldKey) => {
  const f = FIELDS[key];
  return f.kind === 'choice' && (f.options as readonly string[])[1] === 'sim';
};

export class CharacterCreator {
  readonly element: HTMLElement;
  /** Parte livre da tela, onde o personagem aparece. */
  private readonly stage: HTMLElement;
  private readonly body: HTMLElement;
  private readonly nickname: HTMLInputElement;
  private readonly undoButton: HTMLButtonElement;
  private readonly confirmButton: HTMLButtonElement;
  private readonly cancelButton: HTMLButtonElement;
  private readonly rows = new Map<FieldKey, HTMLElement>();
  private look: Look = randomLook();
  private tab: LookTab = 'corpo';
  private history: Look[] = [];
  /** Campo da última mudança: arrastar o mesmo controle conta como uma mudança só. */
  private lastKey: FieldKey | null = null;

  constructor(
    root: HTMLElement,
    private readonly cb: CreatorCallbacks,
  ) {
    const el = document.createElement('div');
    el.className = 'creator';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', t('creator.title'));
    el.innerHTML = `
      <div class="creator-stage" data-ref="stage">
        <label class="creator-name">
          <span>${t('online.name')}</span>
          <input type="text" data-ref="nickname" maxlength="${NAME_MAX}" autocomplete="nickname" spellcheck="false" placeholder="${t('online.namePlaceholder')}" />
        </label>
        <p class="creator-hint">${t('creator.hint')}</p>
      </div>
      <div class="creator-panel">
        <header>
          <h1>${t('creator.title')}</h1>
          <div class="creator-tools">
            <button type="button" class="hud-secondary" data-ref="undo">${t('creator.undo')}</button>
            <button type="button" class="hud-secondary" data-ref="random">${t('creator.random')}</button>
          </div>
        </header>
        <div class="creator-tabs" role="tablist">
          ${LOOK_TABS.map((tab) => `<button type="button" role="tab" data-tab="${tab}" aria-selected="false">${t(`look.tab.${tab}`)}</button>`).join('')}
        </div>
        <div class="creator-body" data-ref="body">${FIELD_KEYS.map(fieldRow).join('')}</div>
        <footer>
          <button type="button" class="hud-secondary" data-ref="cancel">${t('creator.cancel')}</button>
          <button type="button" class="hud-primary" data-ref="confirm">${t('creator.enter')}</button>
        </footer>
      </div>`;
    root.appendChild(el);
    this.element = el;
    const q = <T extends HTMLElement>(ref: string) => el.querySelector<T>(`[data-ref="${ref}"]`)!;
    this.stage = q('stage');
    this.body = q('body');
    this.nickname = q('nickname');
    this.undoButton = q('undo');
    this.confirmButton = q('confirm');
    this.cancelButton = q('cancel');
    for (const row of el.querySelectorAll<HTMLElement>('[data-field]')) this.rows.set(row.dataset.field as FieldKey, row);

    this.confirmButton.addEventListener('click', () => this.confirm());
    this.cancelButton.addEventListener('click', () => cb.onCancel());
    q('random').addEventListener('click', () => this.replace(randomLook(), null));
    this.undoButton.addEventListener('click', () => this.undo());
    el.querySelector('.creator-tabs')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-tab]');
      if (b) this.showTab(b.dataset.tab as LookTab);
    });
    this.body.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-value]');
      if (b) this.set(b.closest<HTMLElement>('[data-field]')!.dataset.field as FieldKey, Number(b.dataset.value));
    });
    // Controles deslizantes, cor livre e chaves: "input" sai a cada passo, sem esperar soltar.
    this.body.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.closest<HTMLElement>('[data-field]')!.dataset.field as FieldKey;
      if (input.type === 'color') this.set(key, parseInt(input.value.slice(1), 16));
      else if (input.type === 'checkbox') this.set(key, input.checked ? 1 : 0);
      else this.set(key, Number(input.value));
    });

    // O jogo escuta o teclado na janela: nada do que se digita ou aperta aqui chega lá.
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' && !this.cancelButton.hidden) cb.onCancel();
      else if (e.key === 'Enter' && e.target === this.nickname) {
        e.preventDefault(); // senão o mesmo Enter aperta o botão do menu que aparece em seguida
        this.confirm();
      }
    });
    el.addEventListener('keyup', (e) => e.stopPropagation());
    this.listenStage();
  }

  /** Área livre para o personagem (px da janela): abaixo da plaquinha do apelido. */
  freeArea(): DOMRect {
    const stage = this.stage.getBoundingClientRect();
    const top = this.nickname.getBoundingClientRect().bottom + 4;
    return new DOMRect(stage.left, top, stage.width, Math.max(1, stage.bottom - top));
  }

  /** `cancelable`: aberta pelo menu (dá para sair sem salvar); na entrada do jogo, só segue montando. */
  open(look: Look, nickname: string, cancelable: boolean): void {
    this.look = { ...look };
    this.history = [];
    this.lastKey = null;
    this.nickname.value = nickname;
    this.cancelButton.hidden = !cancelable;
    this.confirmButton.textContent = t(cancelable ? 'creator.save' : 'creator.enter');
    this.element.hidden = false;
    this.showTab('corpo');
    this.sync();
    this.cb.onChange(this.look);
  }

  close(): void {
    this.element.hidden = true;
    if (this.element.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  confirm(): void {
    this.cb.onConfirm(this.look, cleanName(this.nickname.value) ?? '');
  }

  private showTab(tab: LookTab): void {
    this.tab = tab;
    for (const b of this.element.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    this.body.scrollTop = 0;
    this.syncRows();
    this.cb.onTab(tab);
  }

  private set(key: FieldKey, value: number): void {
    if (this.look[key] === value) return;
    this.replace({ ...this.look, [key]: value }, key);
  }

  private replace(look: Look, key: FieldKey | null): void {
    if (key === null || key !== this.lastKey) {
      this.history.push(this.look);
      if (this.history.length > HISTORY) this.history.shift();
    }
    this.lastKey = key;
    this.look = look;
    this.sync();
    this.cb.onChange(look);
  }

  private undo(): void {
    const previous = this.history.pop();
    if (!previous) return;
    this.lastKey = null;
    this.look = previous;
    this.sync();
    this.cb.onChange(previous);
  }

  /** Controles com o valor atual. */
  private sync(): void {
    this.undoButton.disabled = this.history.length === 0;
    this.nickname.style.color = cssColor(this.look.nameColor);
    for (const [key, row] of this.rows) {
      const value = this.look[key];
      let known = false;
      for (const b of row.querySelectorAll<HTMLElement>('button[data-value]')) {
        const on = Number(b.dataset.value) === value;
        known ||= on;
        b.setAttribute('aria-pressed', String(on));
      }
      const input = row.querySelector('input');
      if (!input) continue;
      if (input.type === 'color') {
        input.value = cssColor(value);
        input.parentElement!.classList.toggle('active', !known);
      } else if (input.type === 'checkbox') input.checked = value === 1;
      else input.value = String(value);
    }
    this.syncRows();
  }

  /** Só os campos da aba atual que fazem diferença com as escolhas de agora. */
  private syncRows(): void {
    for (const [key, row] of this.rows) row.hidden = FIELDS[key].tab !== this.tab || !fieldApplies(this.look, key);
  }

  private listenStage(): void {
    const { stage } = this;
    let dragging = -1;
    let lastX = 0;
    stage.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.creator-name')) return;
      this.nickname.blur();
      dragging = e.pointerId;
      lastX = e.clientX;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dragging) return;
      this.cb.onRotate(e.clientX - lastX);
      lastX = e.clientX;
    });
    const end = () => (dragging = -1);
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cb.onZoom(e.deltaY);
    }, { passive: false });
  }
}

function fieldRow(key: FieldKey): string {
  const f = FIELDS[key];
  const label = t(`look.${key}` as StringKey);
  if (f.kind === 'level')
    return `<label class="creator-field level" data-field="${key}"><span>${label}</span><input type="range" min="0" max="${LEVELS}" step="1" /></label>`;
  if (f.kind === 'color')
    return `<div class="creator-field" data-field="${key}" role="group" aria-label="${label}"><span>${label}</span><div class="creator-swatches">
      ${f.swatches.map((c) => `<button type="button" data-value="${c}" style="background:${cssColor(c)}" aria-label="${label} ${cssColor(c)}"></button>`).join('')}
      <label class="creator-custom" title="${t('creator.anyColor')}"><input type="color" aria-label="${label}: ${t('creator.anyColor')}" /></label></div></div>`;
  if (isToggle(key)) return `<label class="creator-field toggle" data-field="${key}"><span>${label}</span><input type="checkbox" role="switch" /></label>`;
  return `<div class="creator-field" data-field="${key}" role="group" aria-label="${label}"><span>${label}</span><div class="creator-options">
    ${f.options.map((o, i) => `<button type="button" data-value="${i}">${t(`look.${key}.${o}` as StringKey)}</button>`).join('')}</div></div>`;
}
