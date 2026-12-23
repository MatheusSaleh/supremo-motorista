// Planta de um andar de bolso em módulos de 4 m (interiores I2, #28): lógica pura, sem three.js.
// A mesma seed gera o mesmo andar para todos os jogadores; o `spaces.ts` traduz a planta para malhas
// com o RoomKit. Testado em tools/teste-interiores-i2.mjs.
/** mulberry32 (o mesmo de core/random, repetido para este arquivo não importar nada e rodar no Node). */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MODULE = 4;

export type BuildingKind = 'reparticao' | 'gabinete' | 'banco' | 'jornal' | 'hotel';
export type ModuleType = 'recepcao' | 'protocolo' | 'espera' | 'gabinete' | 'copa' | 'cartorio' | 'redacao' | 'salaHotel';

export interface PlanRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PlanRoom {
  type: ModuleType;
  /** -1 = lado oeste do corredor, +1 = leste. */
  side: -1 | 1;
  rect: PlanRect;
  /** Z do centro da porta (na parede do corredor). */
  doorAt: number;
  /** Número da sala (plaqueta): andar × 100 + sequência. */
  plate: number;
  /** Variação determinística de mobília (0..1), sorteada da mesma seed. */
  variant: number;
  /** Sala principal do andar (a de despacho/diretoria, no fundo do corredor). */
  main?: boolean;
}

export interface FloorPlan {
  seed: number;
  kind: BuildingKind;
  /** Número do andar (2, 3…) para as plaquetas. */
  level: number;
  /** Saguão do elevador (módulo inteiro na extremidade +Z, largura toda). */
  hall: PlanRect;
  corridor: PlanRect;
  rooms: PlanRoom[];
  /** Ponto do elevador (parede +Z do saguão) e de chegada do Josué. */
  elevator: { x: number; z: number };
  spawn: { x: number; z: number; yaw: number };
}

/** Salas candidatas por tipo de prédio (a seed embaralha; excesso é descartado, falta repete do início). */
const POOLS: Record<BuildingKind, ModuleType[]> = {
  reparticao: ['protocolo', 'espera', 'cartorio', 'protocolo', 'gabinete', 'cartorio', 'copa', 'espera'],
  gabinete: ['gabinete', 'cartorio', 'gabinete', 'copa', 'gabinete', 'espera', 'protocolo', 'gabinete'],
  banco: ['recepcao', 'gabinete', 'gabinete', 'copa', 'cartorio', 'gabinete', 'recepcao', 'espera'],
  jornal: ['redacao', 'redacao', 'redacao', 'gabinete', 'copa', 'recepcao', 'redacao', 'cartorio'],
  hotel: ['salaHotel', 'salaHotel', 'salaHotel', 'gabinete', 'recepcao', 'copa', 'salaHotel', 'espera'],
};

/**
 * Gera a planta: corredor central de um módulo de largura, salas de um módulo (4 × 8 m) dos dois lados
 * e o saguão do elevador no fundo (+Z). A sala principal fica na ponta oposta ao elevador.
 */
export function planFloor(seed: number, kind: BuildingKind, level = 2): FloorPlan {
  const rng = createRng(seed);
  const rows = 3 + Math.floor(rng() * 2); // 3–4 fileiras de salas
  const halfW = 10; // corredor 4 m + salas de 8 m de cada lado
  const depth = (rows + 1) * MODULE; // +1 = saguão do elevador
  const minZ = -depth / 2;
  const hall: PlanRect = { minX: -halfW, maxX: halfW, minZ: minZ + rows * MODULE, maxZ: minZ + depth };
  const corridor: PlanRect = { minX: -MODULE / 2, maxX: MODULE / 2, minZ, maxZ: hall.maxZ };

  const pool = [...POOLS[kind]];
  // Fisher–Yates com a seed do andar.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const rooms: PlanRoom[] = [];
  let plateSeq = 0;
  for (let row = 0; row < rows; row++) {
    for (const side of [-1, 1] as const) {
      const z0 = minZ + row * MODULE;
      const rect: PlanRect =
        side < 0
          ? { minX: -halfW, maxX: -MODULE / 2, minZ: z0, maxZ: z0 + MODULE }
          : { minX: MODULE / 2, maxX: halfW, minZ: z0, maxZ: z0 + MODULE };
      const type = pool[rooms.length % pool.length];
      plateSeq += 1;
      rooms.push({
        type,
        side,
        rect,
        doorAt: z0 + MODULE / 2,
        plate: level * 100 + plateSeq,
        variant: rng(),
      });
    }
  }
  // Sala principal: a da ponta leste oposta ao elevador, sempre um gabinete.
  const main = rooms.find((r) => r.side === 1 && r.rect.minZ === minZ)!;
  main.type = 'gabinete';
  main.main = true;

  return {
    seed,
    kind,
    level,
    hall,
    corridor,
    rooms,
    elevator: { x: 0, z: hall.maxZ },
    spawn: { x: 0, z: hall.maxZ - 1.6, yaw: Math.PI }, // olhando para o corredor (−Z)
  };
}

/** Assinatura textual da planta (testes de determinismo e depuração). */
export function planSignature(p: FloorPlan): string {
  const r = (x: PlanRect) => `${x.minX},${x.maxX},${x.minZ},${x.maxZ}`;
  return [
    `${p.kind}/${p.level}/${p.seed}`,
    `hall=${r(p.hall)}`,
    `corr=${r(p.corridor)}`,
    ...p.rooms.map((x) => `${x.plate}:${x.type}${x.main ? '*' : ''}@${r(x.rect)}d${x.doorAt}v${x.variant.toFixed(4)}`),
  ].join('|');
}
