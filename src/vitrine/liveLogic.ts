// Decisões puras dos visitantes ao vivo da vitrine (issue #11): sem three.js e sem DOM, para o teste em
// tools/teste-vitrine-ao-vivo.mjs rodar no Node direto. Quem desenha é LiveVisitors.ts; quem liga e
// desliga a conexão é o Showcase. As medidas da sala vêm de src/world/office/geometry.ts (passadas por
// quem chama, para este arquivo não importar nada).

/** Quantos avatares a sala mostra ao mesmo tempo (página pública: ninguém tampa a cena). */
export const MAX_ROOM_AVATARS = 4;
/** Quantos carros (jogadores + perseguidores) a janela mostra ao mesmo tempo, os mais perto primeiro. */
export const MAX_WINDOW_CARS = 16;
/** Distância (m, em planta) da lente dentro da qual o avatar fica semitransparente em vez de tampar a cena. */
export const LENS_EXCLUSION_M = 1;
/** Opacidade do avatar dentro da zona de exclusão da lente. */
export const LENS_EXCLUSION_OPACITY = 0.25;
/**
 * Colado na lente (até isto, em m), o avatar some de vez: a esta distância o modelo cruza o plano
 * próximo da câmera e, mesmo semitransparente, borrava a tela inteira.
 */
export const LENS_HIDE_M = 0.4;
/** Espera mínima (s) entre reações do Josué para o mesmo jogador. */
export const REACTION_COOLDOWN_S = 20;
/** Chegou a menos disto (m) da cadeira do Josué: ele acena (o mesmo raio do escritório no jogo). */
export const WAVE_RADIUS_M = 2;
/** Sem pose nova por este tempo (s), o visitante some (saiu da área do espectador ou desconectou). */
export const VISITOR_TTL_S = 3;
/** Perseguidores somem mais rápido: o pacote seguinte já traz o conjunto atual da área. */
export const PURSUER_TTL_S = 1.5;
/**
 * Carência (s) além do TTL antes de sumir de vez: se a página travar por segundos (celular ocupado),
 * as poses que chegaram no meio-tempo ainda estão na fila de eventos quando o quadro volta — sem a
 * carência, o visitante sumiria e reapareceria no quadro seguinte.
 */
export const STALE_GRACE_S = 0.6;
/**
 * Atraso (s) de desenho das poses do espectador. O servidor repassa a 10 Hz (WATCH_RATE), então o
 * atraso de 0,1 s do jogo (20 Hz) não basta para interpolar: 0,2 s cobre dois intervalos.
 */
export const WATCH_INTERP_DELAY_S = 0.2;
/**
 * Altura (y) dos carros vistos pela janela: a cidade da vitrine é plana (chão em y = 0), então o y do
 * jogo (com relevo) é trocado por este — o centro da geometria simples do tráfego sobre a rua plana
 * (o mesmo +0,75 de AmbientTraffic sobre o chão).
 */
export const FLAT_CAR_Y = 0.75;
/** Depois do `pause` do portfólio, a vitrine espera isto (ms) antes de desconectar do servidor. */
export const PAUSE_DISCONNECT_MS = 10_000;

/**
 * Servidor do multiplayer da vitrine: o `?mp=ws://localhost:8787` da URL (para testar) ou o padrão do
 * jogo. Só vale endereço de WebSocket; qualquer outra coisa é ignorada em silêncio.
 */
export function resolveMpUrl(search: string, fallback: string): string {
  const mp = new URLSearchParams(search).get('mp');
  if (!mp) return fallback;
  try {
    const url = new URL(mp);
    return url.protocol === 'ws:' || url.protocol === 'wss:' ? mp : fallback;
  } catch {
    return fallback;
  }
}

export interface RoomSize {
  w: number;
  d: number;
}

/**
 * O ponto (já em coordenadas da sala, via worldToRoom) está dentro da sala? A altura conta: quem está
 * na rua lá embaixo ou no telhado projeta dentro da planta, mas não está na sala. Os limites são os
 * mesmos do escritório no jogo (world/office/live.ts): planta da sala e até 1,5 m do piso.
 */
export function isInRoom(local: { x: number; y: number; z: number }, room: RoomSize): boolean {
  return Math.abs(local.x) <= room.w / 2 && Math.abs(local.z) <= room.d / 2 && Math.abs(local.y) <= 1.5;
}

/**
 * Quem aparece na sala quando tem gente demais: os `max` mais perto da cadeira do Josué (quem foi
 * falar com ele), nessa ordem. Devolve os ids.
 */
export function pickRoomAvatars(candidates: readonly { id: number; chairDist: number }[], max: number): number[] {
  return [...candidates]
    .sort((a, b) => a.chairDist - b.chairDist)
    .slice(0, max)
    .map((c) => c.id);
}

/** O visitante grudou na lente (a até LENS_EXCLUSION_M da câmera)? Ele fica semitransparente. */
export function inLensExclusion(distanceToCameraM: number): boolean {
  return distanceToCameraM <= LENS_EXCLUSION_M;
}

/** Sem pose nova há mais de `ttlS` segundos: o visitante não está mais na área. */
export function isStale(nowS: number, lastSeenS: number, ttlS: number): boolean {
  return nowS - lastSeenS > ttlS;
}

/**
 * Quanto adiantar os relógios de "visto pela última vez" quando o quadro demorou demais: durante um
 * travamento da página, nem o desenho nem a leitura das poses andam, então o tempo travado não pode
 * contar como ausência. Acima de 1 s entre quadros, perdoa tudo menos meio segundo.
 */
export function stallShift(elapsedS: number): number {
  return elapsedS > 1 ? elapsedS - 0.5 : 0;
}

/** Giro em torno de Y (0 = olhando para +Z, a convenção de PlayerState.yaw) de um quaternion. */
export function yawFromQuaternion(q: { qx: number; qy: number; qz: number; qw: number }): number {
  // Frente = (0,0,1) girado pelo quaternion (só x/z importam para o yaw).
  const fx = 2 * (q.qx * q.qz + q.qw * q.qy);
  const fz = 1 - 2 * (q.qx * q.qx + q.qy * q.qy);
  return Math.atan2(fx, fz);
}

/**
 * No máximo uma reação de cada tipo a cada `cooldownS` segundos por jogador. Olhar e aceno têm
 * contadores separados: a olhada de quem entra na sala não pode gastar o aceno de quem, segundos
 * depois, chega perto da cadeira — senão o aceno quase nunca aconteceria. `tryReact` já carimba
 * quando passa: quem chama só reage se voltar true.
 */
export class ReactionGate {
  private readonly last = new Map<string, number>();
  private readonly cooldownS: number;

  // Sem propriedades de parâmetro: o Node roda este arquivo direto e só apaga os tipos (como protocol.ts).
  constructor(cooldownS: number = REACTION_COOLDOWN_S) {
    this.cooldownS = cooldownS;
  }

  tryReact(kind: 'look' | 'wave', id: number, nowS: number): boolean {
    const key = `${kind}:${id}`;
    const prev = this.last.get(key);
    if (prev !== undefined && nowS - prev < this.cooldownS) return false;
    this.last.set(key, nowS);
    // Esquece quem já pode reagir de novo, para o mapa não crescer com a página aberta.
    if (this.last.size > 64) for (const [k, t] of this.last) if (nowS - t >= this.cooldownS) this.last.delete(k);
    return true;
  }

  forget(id: number): void {
    this.last.delete(`look:${id}`);
    this.last.delete(`wave:${id}`);
  }
}
