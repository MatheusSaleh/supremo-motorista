// Ajustes da página para celular/tablet, instalados antes do jogo carregar: sem zoom de pinça/toque
// duplo, sem a página "elástica" do iOS, classes de plataforma no <html> e o aviso de girar o aparelho.
import { t } from './i18n';
import { isIOS, isMobile, isNativeApp, isStandalone, isTouchDevice } from './platform';

const PORTRAIT_OK_KEY = 'supremo.portraitOk';

export function installMobileShell(): void {
  const root = document.documentElement;
  root.classList.toggle('mobile', isMobile);
  root.classList.toggle('touch', isTouchDevice());
  root.classList.toggle('ios', isIOS);
  root.classList.toggle('standalone', isStandalone());
  root.classList.toggle('native', isNativeApp);
  if (!isTouchDevice()) return;

  // O Safari ignora user-scalable=no: a pinça só para cancelando os eventos de gesto dele.
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  // Nada na página rola, exceto os painéis com conteúdo comprido (pausa, Oficina, cartões, personagem).
  document.addEventListener(
    'touchmove',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (e.cancelable && !target?.closest?.('.hud-panel, .career-panel, .creator-panel')) e.preventDefault();
    },
    { passive: false },
  );

  if (isMobile) installRotateHint();
}

/** Celular de pé: cobre a tela pedindo para girar (o HUD e os controles foram pensados na horizontal). */
function installRotateHint(): void {
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem(PORTRAIT_OK_KEY) === '1';
  } catch {
    /* sem storage */
  }
  if (dismissed) {
    document.body.classList.add('portrait-ok');
    return;
  }
  const el = document.createElement('div');
  el.className = 'rotate-hint';
  el.innerHTML = `
    <div class="rotate-phone" aria-hidden="true"></div>
    <p>${t('mobile.rotate')}</p>
    <button type="button">${t('mobile.rotateDismiss')}</button>`;
  el.querySelector('button')!.addEventListener('click', () => {
    document.body.classList.add('portrait-ok');
    try {
      sessionStorage.setItem(PORTRAIT_OK_KEY, '1');
    } catch {
      /* sem storage: vale só até recarregar */
    }
  });
  document.body.appendChild(el);
}
