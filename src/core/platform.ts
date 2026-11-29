// Onde o jogo está rodando: celular/tablet, iOS, app instalado (PWA na tela de início) ou app nativo
// (Capacitor, para Play Store/App Store). O resto do código pergunta aqui em vez de olhar o userAgent.

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

const nav = navigator as Navigator & { standalone?: boolean };
const ua = navigator.userAgent;

/** iPhone/iPad/iPod. O iPad com iPadOS 13+ se apresenta como Mac, mas tem toque. */
export const isIOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

export const isAndroid = /Android/.test(ua);

/** Dentro do app nativo (Capacitor: WKWebView no iOS, WebView no Android). */
export const isNativeApp = !!(window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor?.isNativePlatform?.();

/** Aberto como app instalado (PWA "Adicionar à Tela de Início"), sem a barra do navegador. */
export function isStandalone(): boolean {
  return isNativeApp || nav.standalone === true || window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
}

/** Há tela de toque como entrada principal? (celular/tablet; um notebook com toque e mouse não conta). */
export function isTouchDevice(): boolean {
  return window.matchMedia('(pointer: coarse)').matches || (isIOS && navigator.maxTouchPoints > 0) || (isAndroid && 'ontouchstart' in window);
}

/** Celular ou tablet (toque + sistema móvel): usado para os padrões de gráficos e o aviso de orientação. */
export const isMobile = isIOS || isAndroid || (isTouchDevice() && Math.min(screen.width, screen.height) < 820);

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

/** A API de tela cheia existe? (não existe no Safari do iPhone; no iPad e no Android, sim). */
export function canFullscreen(): boolean {
  if (isNativeApp) return false; // o app nativo já é tela cheia
  const el = document.documentElement as FsEl;
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
}

export function isFullscreen(): boolean {
  const d = document as FsDoc;
  return !!(d.fullscreenElement ?? d.webkitFullscreenElement);
}

/** Entra em tela cheia e trava na horizontal quando o navegador deixa (precisa de um gesto do usuário). */
export function enterFullscreen(): void {
  if (!canFullscreen() || isFullscreen()) return;
  const el = document.documentElement as FsEl;
  try {
    const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.();
    void Promise.resolve(p)
      .then(() => lockLandscape())
      .catch(() => undefined);
  } catch {
    /* recusado: segue sem tela cheia */
  }
}

export function exitFullscreen(): void {
  const d = document as FsDoc;
  if (!isFullscreen()) return;
  if (d.exitFullscreen) void d.exitFullscreen().catch(() => undefined);
  else d.webkitExitFullscreen?.();
}

/** Trava na horizontal (Android em tela cheia e PWA instalado). No Safari não existe; falha em silêncio. */
export function lockLandscape(): void {
  const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  o?.lock?.('landscape').catch(() => undefined);
}

/** Vibração curta ao tocar num botão (só Android; o Safari não tem a API). */
export function haptic(ms = 8): void {
  if (isMobile) navigator.vibrate?.(ms);
}
