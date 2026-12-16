// Estado e direção compartilhados pelo jogo e pela vitrine, em coordenadas do grafo.
import type { RoadNode } from '../world/RoadGraph';
import { advanceWalker, startWalker, type Walker } from './graphWalk';

/** Carro móvel que o tráfego respeita (jogadores e perseguidores). */
export interface TrafficObstacle {
  x: number;
  z: number;
}

export interface TrafficCar {
  walker: Walker;
  speed: number;
  cruise: number;
  color: number;
}

const COLORS = [0xf2f2f2, 0xf2f2f2, 0xd9d9d9, 0xc9ccd0, 0x9da3a8, 0x2b2d31, 0x1f1f22, 0x9e1c1c, 0x23446e, 0x5b6b4a, 0xd8cfb8, 0x7a2e2e];

export function startTrafficWalker(from: RoadNode, to: RoadNode, s: number): Walker {
  return startWalker(from, to, laneOffset, s);
}

export function createTrafficCar(walker: Walker, rng: () => number): TrafficCar {
  const wide = Math.min(walker.from.width, walker.to.width) >= 20;
  const cruise = (wide ? 15 : 9.5) * (0.85 + rng() * 0.3);
  return { walker, cruise, speed: cruise * 0.6, color: COLORS[Math.floor(rng() * COLORS.length)] };
}

export function advanceTrafficCar(
  cars: readonly TrafficCar[], i: number, dt: number, obstacles: readonly TrafficObstacle[], nodes: readonly RoadNode[], rng: () => number,
): void {
  const c = cars[i];
  const w = c.walker;
  // Freia atrás do que estiver à frente na mesma faixa (cone estreito até 26 m).
  const fx = Math.sin(w.yaw);
  const fz = Math.cos(w.yaw);
  let gap = Infinity;
  const look = (ox: number, oz: number) => {
    const rx = ox - w.x;
    const rz = oz - w.z;
    const ahead = rx * fx + rz * fz;
    if (ahead <= 0 || ahead > 26) return;
    if (Math.abs(rx * fz - rz * fx) > 2.4) return;
    gap = Math.min(gap, ahead);
  };
  for (let j = 0; j < cars.length; j++) if (j !== i) look(cars[j].walker.x, cars[j].walker.z);
  for (const o of obstacles) look(o.x, o.z);
  // Curva fechada adiante: reduz.
  let limit = c.cruise;
  if (w.len - w.s < 14) {
    const here = w.to;
    const turn = here.edges.length > 2 ? 7 : here.edges.length === 1 ? 4 : c.cruise;
    limit = Math.min(limit, turn);
  }
  const want = Number.isFinite(gap) ? Math.max(0, Math.min(limit, (gap - 7) * 0.9)) : limit;
  c.speed += Math.max(-9 * dt, Math.min(3 * dt, want - c.speed));
  advanceWalker(w, c.speed * dt, rng, laneOffset, nodes);
}

/** Faixa da direita: nas vias principais (24 m) a 5 m do eixo; nas locais (12 m), a 3 m. */
function laneOffset(from: RoadNode, to: RoadNode): number {
  return Math.min(from.width, to.width) >= 20 ? 5 : 3;
}
