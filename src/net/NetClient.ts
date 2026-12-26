// Conexão com o servidor do multiplayer: WebSocket nativo do navegador, reconexão automática e
// tradução das mensagens do protocolo. Se o servidor estiver fora ou lotado, fica tentando de tempos em
// tempos (o jogo espera na tela de conexão: hud/OnlineGate.ts).
import {
  PROTOCOL_VERSION,
  decodePursuers,
  decodeServerState,
  encodeClientState,
  type ClientMessage,
  type PeerInfo,
  type PlayerState,
  type PursuerNetState,
  type ServerMessage,
} from './protocol';

export type NetStatus = 'off' | 'connecting' | 'online' | 'offline' | 'full' | 'outdated';
/** `play`: jogador (sala, garagem, manda estado). `watch`: espectador da vitrine (só recebe poses). */
export type NetMode = 'play' | 'watch';

export interface NetClientEvents {
  status(status: NetStatus): void;
  /** A conexão caiu ou foi desligada: some com todos os jogadores remotos. */
  reset(): void;
  welcome(id: number, peers: PeerInfo[], host: number, garage: number): void;
  /** Modo espectador: o servidor aceitou o `watch` (sem sala, garagem ou anfitrião). */
  watching?(): void;
  /** O anfitrião da sala mudou. */
  host(id: number): void;
  join(peer: PeerInfo): void;
  leave(id: number): void;
  rename(peer: PeerInfo): void;
  /** Alguém trocou o visual do personagem. */
  look?(id: number, look: string): void;
  state(id: number, state: PlayerState): void;
  /** Perseguidores compartilhados (ver Multiplayer). */
  message(msg: Extract<ServerMessage, { type: 'want' | 'clear' | 'pev' | 'tomato' }>): void;
  pursuers(states: PursuerNetState[]): void;
}

export class NetClient {
  private ws: WebSocket | null = null;
  private wanted = false;
  private name = '';
  private look = '';
  /** O servidor respondeu que está lotado: a próxima espera mostra isso em vez de "fora do ar". */
  private refusedFull = false;
  private retryDelay: number;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private _status: NetStatus = 'off';

  constructor(
    private readonly url: string,
    private readonly events: NetClientEvents,
    private readonly retry: { min: number; max: number },
    private readonly mode: NetMode = 'play',
  ) {
    this.retryDelay = retry.min;
  }

  get watchMode(): boolean {
    return this.mode === 'watch';
  }

  get status(): NetStatus {
    return this._status;
  }

  get connected(): boolean {
    return this._status === 'online';
  }

  /** Liga/desliga a conexão. Trocar o apelido ou o visual com a conexão aberta só avisa a sala. */
  setEnabled(enabled: boolean, name: string, look = ''): void {
    const renamed = name !== this.name;
    const redressed = look !== this.look;
    this.name = name;
    this.look = look;
    if (enabled && !this.wanted) {
      this.wanted = true;
      this.retryDelay = this.retry.min;
      this.connect();
    } else if (!enabled && this.wanted) {
      this.wanted = false;
      this.clearRetry();
      this.ws?.close(1000, 'off');
      this.ws = null;
      this.events.reset();
      this.setStatus('off');
    } else if (enabled && this.connected && !this.watchMode) {
      if (renamed) this.sendJson({ type: 'rename', name });
      if (redressed && look) this.sendJson({ type: 'look', look });
    }
  }

  /** Tenta já, sem esperar o próximo horário (botão da tela de conexão). */
  retryNow(): void {
    if (!this.wanted || this.ws) return;
    this.retryDelay = this.retry.min;
    this.connect();
  }

  sendState(state: PlayerState): void {
    if (this.watchMode) return; // espectador nunca manda estado
    this.sendBinary(encodeClientState(state));
  }

  /** Mensagens frequentes: descartadas se a conexão estiver engasgada (a próxima já vem com o estado novo). */
  sendBinary(buf: ArrayBuffer): void {
    if (this.watchMode) return;
    if (this.connected && this.ws!.bufferedAmount < 8192) this.ws!.send(buf);
  }

  send(msg: ClientMessage): void {
    if (this.watchMode) return;
    if (this.connected) this.sendJson(msg);
  }

  dispose(): void {
    this.setEnabled(false, this.name);
  }

  private connect(): void {
    this.clearRetry();
    this.setStatus('connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.scheduleRetry();
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    ws.onopen = () =>
      this.sendJson(this.watchMode ? { type: 'watch', version: PROTOCOL_VERSION } : { type: 'hello', version: PROTOCOL_VERSION, name: this.name, look: this.look || undefined });
    ws.onmessage = (e: MessageEvent) => {
      if (e.data instanceof ArrayBuffer) {
        const s = decodeServerState(e.data);
        if (s) this.events.state(s.id, s.state);
        else {
          const list = decodePursuers(e.data);
          if (list) this.events.pursuers(list);
        }
        return;
      }
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(e.data)) as ServerMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case 'welcome':
          this.retryDelay = this.retry.min;
          this.setStatus('online');
          if ('watch' in msg) this.events.watching?.();
          else this.events.welcome(msg.id, msg.peers, msg.host, msg.garage);
          break;
        case 'host':
          this.events.host(msg.id);
          break;
        case 'want':
        case 'clear':
        case 'pev':
        case 'tomato':
          this.events.message(msg);
          break;
        case 'join':
          this.events.join(msg.peer);
          break;
        case 'leave':
          this.events.leave(msg.id);
          break;
        case 'rename':
          this.events.rename(msg.peer);
          break;
        case 'look':
          this.events.look?.(msg.id, msg.look);
          break;
        case 'error':
          // Versão antiga do jogo (a página precisa recarregar): não adianta insistir.
          if (msg.reason === 'version') {
            this.wanted = false;
            this.setStatus('outdated');
          } else if (msg.reason === 'full') this.refusedFull = true;
          break;
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return; // conexão antiga, já substituída ou desligada
      this.ws = null;
      this.events.reset();
      if (this.wanted) this.scheduleRetry();
    };
    ws.onerror = () => ws.close();
  }

  private scheduleRetry(): void {
    this.setStatus(this.refusedFull ? 'full' : 'offline');
    this.refusedFull = false;
    this.clearRetry();
    this.retryTimer = setTimeout(() => this.connect(), this.retryDelay * 1000);
    this.retryDelay = Math.min(this.retry.max, this.retryDelay * 2);
  }

  private clearRetry(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private sendJson(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private setStatus(s: NetStatus): void {
    if (s === this._status) return;
    this._status = s;
    this.events.status(s);
  }
}
