// O jogo é sempre online: enquanto não há conexão com o servidor, esta tela cobre tudo, conta o que está
// acontecendo e some sozinha quando a conexão volta.
import { t } from '../core/i18n';
import type { NetStatus } from '../net/NetClient';

type Problem = 'offline' | 'full' | 'outdated';

export class OnlineGate {
  private readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;
  private readonly spinner: HTMLElement;
  private readonly retry: HTMLButtonElement;
  private readonly reload: HTMLButtonElement;
  private status: NetStatus | null = null;
  /** Último problema: continua na tela durante cada nova tentativa, sem piscar. */
  private problem: Problem | null = null;

  constructor(root: HTMLElement, onRetry: () => void) {
    const el = document.createElement('div');
    el.className = 'online-gate';
    el.hidden = true;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div class="online-gate-box">
        <div class="online-gate-spinner" data-ref="spinner" aria-hidden="true"></div>
        <h2 data-ref="title"></h2>
        <p data-ref="text"></p>
        <button type="button" class="hud-primary" data-ref="retry">${t('gate.retry')}</button>
        <button type="button" class="hud-primary" data-ref="reload">${t('gate.reload')}</button>
      </div>`;
    root.appendChild(el);
    this.element = el;
    const q = <T extends HTMLElement>(ref: string) => el.querySelector<T>(`[data-ref="${ref}"]`)!;
    this.title = q('title');
    this.text = q('text');
    this.spinner = q('spinner');
    this.retry = q('retry');
    this.reload = q('reload');
    this.retry.addEventListener('click', onRetry);
    this.reload.addEventListener('click', () => location.reload());
  }

  /** null = jogando (tela escondida). */
  show(status: NetStatus | null): void {
    if (status === this.status) return;
    this.status = status;
    this.element.hidden = status === null;
    if (status === null) {
      this.problem = null;
      return;
    }
    if (status === 'offline' || status === 'full' || status === 'outdated') this.problem = status;
    const p = this.problem;
    this.title.textContent = t(p ? `gate.${p}.title` : 'gate.connecting.title');
    this.text.textContent = t(p ? `gate.${p}.text` : 'gate.connecting.text');
    this.spinner.hidden = p === 'outdated';
    this.retry.hidden = p !== 'offline' && p !== 'full';
    this.retry.disabled = status === 'connecting';
    this.retry.textContent = t(status === 'connecting' ? 'gate.retrying' : 'gate.retry');
    this.reload.hidden = p !== 'outdated';
  }
}
