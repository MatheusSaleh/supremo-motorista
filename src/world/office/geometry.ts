// Geometria do escritório do Josué, compartilhada pelo jogo e pela vitrine (src/vitrine): onde a sala fica na
// cidade, as medidas dos móveis, as câmeras da vitrine e a conversão entre coordenadas do mundo e da sala.
//
// Coordenadas da sala: chão em y = 0, centro da sala na origem, parede de vidro em −Z (a janela olha para a
// Esplanada). A sala é girada de OFFICE.yaw em torno de Y, como um Object3D com rotation.y = yaw.
//
// Altura: na vitrine a cidade é plana (chão em y = 0); no jogo há relevo. Por isso a sala guarda só a altura do
// piso acima do chão; cada lado calcula o piso com o seu relevo (officeFloorY) e passa esse valor às conversões.
// O resultado local fica idêntico nos dois, mesmo com a diferença de relevo.
//
// Sem three.js em tempo de execução: o módulo também serve a código sem cena (servidor, testes).

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Onde fica a sala: sobre o gramado do Eixo, a oeste dos ministérios, com a janela para o leste (−Z). O giro (yaw)
 * compensa a câmera de lado da vitrine: assim o Congresso cai perto do meio do quadro, entre o texto do portfólio e
 * a mesa. floorAboveGround é a altura do piso acima do chão sob o centro da sala.
 */
export const OFFICE = { x: 0, z: 260, yaw: 0.55, floorAboveGround: 34 } as const;

export const ROOM = { w: 9, d: 6.4, h: 3.2 } as const;
/** Plano da parede de vidro (z local). */
export const WINDOW_Z = -ROOM.d / 2;

/**
 * Porta da sala no jogo, na parede do fundo (+Z), atrás das duas câmeras da vitrine (que olham para −Z): leva à
 * escada do prédio. `x` é o centro do vão. A vitrine monta a sala sem ela (buildOffice sem `door`).
 */
export const BACK_DOOR = { x: -3.4, width: 1.1, height: 2.25 } as const;

/** Onde ficam a mesa, o teclado e a cadeira (o personagem senta de frente para a janela). */
export const DESK = { x: 1.5, z: -1.95, top: 0.76, w: 1.7, d: 0.8 } as const;
export const RUG_TOP = 0.01;
export const CHAIR = { x: DESK.x, z: -1.05, seat: 0.5, width: 0.6, depth: 0.55 } as const;
export const KEYBOARD = { x: DESK.x, y: DESK.top + 0.02, z: DESK.z + 0.24 } as const;
export type Chair = typeof CHAIR;
/** Onde o personagem fica de pé ao lado da cadeira (para levantar e comemorar, e onde a entrada termina). */
export const CHAIR_SIDE = { x: CHAIR.x - 0.72, z: CHAIR.z - 0.1 } as const;

/** Altura do chão em (x, z) do mundo. */
export type HeightAt = (x: number, z: number) => number;

/**
 * Altura (y do mundo) do piso da sala. Na vitrine, cidade plana: `officeFloorY(() => 0)`; no jogo, o relevo.
 */
export function officeFloorY(heightAt: HeightAt): number {
  return heightAt(OFFICE.x, OFFICE.z) + OFFICE.floorAboveGround;
}

/**
 * Câmera da vitrine, em coordenadas da sala: posição, ponto para onde olha e campo de visão horizontal (graus,
 * fixo; o vertical se ajusta à proporção da tela).
 */
export interface OfficeCamera {
  readonly position: Readonly<Vec3Like>;
  readonly look: Readonly<Vec3Like>;
  readonly hfov: number;
}

/**
 * Paisagem (desktop, fundo do topo do portfólio): atrás e à esquerda do personagem; texto do portfólio à esquerda,
 * Congresso a ~60% da largura, mesa e personagem a ~80%. É a câmera "ao vivo": o jogo desenha um tripé aqui.
 */
export const LANDSCAPE_CAMERA: OfficeCamera = { position: { x: -2.2, y: 1.66, z: 2.2 }, look: { x: 0.18, y: 1.3, z: -3.2 }, hfov: 80 };
/** Retrato (celular): mais perto, por cima do ombro, com o Congresso no alto da janela e o telão à direita. */
export const PORTRAIT_CAMERA: OfficeCamera = { position: { x: 0.2, y: 1.72, z: 0.4 }, look: { x: 2.9, y: 1.42, z: -3.2 }, hfov: 56 };

/** Posição e giro (em torno de Y, mesma convenção de Object3D.rotation.y). */
export interface Placement {
  position: Vec3Like;
  yaw: number;
}

/**
 * Mundo → sala. `floorY` é o piso desse lado (officeFloorY); `yaw` é o giro no mundo e volta relativo à sala.
 * `out` recebe a posição local (por padrão, um objeto novo).
 */
export function worldToRoom<T extends Vec3Like = Vec3Like>(pos: Readonly<Vec3Like>, yaw: number, floorY: number, out?: T): { position: T; yaw: number } {
  const dx = pos.x - OFFICE.x;
  const dz = pos.z - OFFICE.z;
  const c = Math.cos(OFFICE.yaw);
  const s = Math.sin(OFFICE.yaw);
  const position = out ?? ({} as T);
  // Inverso de rotation.y = yaw: gira de −yaw.
  position.x = dx * c - dz * s;
  position.y = pos.y - floorY;
  position.z = dx * s + dz * c;
  return { position, yaw: wrapAngle(yaw - OFFICE.yaw) };
}

/** Sala → mundo: o inverso de worldToRoom, com o piso do lado que chama. */
export function roomToWorld<T extends Vec3Like = Vec3Like>(pos: Readonly<Vec3Like>, yaw: number, floorY: number, out?: T): { position: T; yaw: number } {
  const c = Math.cos(OFFICE.yaw);
  const s = Math.sin(OFFICE.yaw);
  const { x, y, z } = pos;
  const position = out ?? ({} as T);
  // rotation.y = yaw: x' = x·cos + z·sin; z' = −x·sin + z·cos.
  position.x = OFFICE.x + x * c + z * s;
  position.y = floorY + y;
  position.z = OFFICE.z - x * s + z * c;
  return { position, yaw: wrapAngle(yaw + OFFICE.yaw) };
}

/** Ângulo em (−π, π]. */
function wrapAngle(a: number): number {
  const t = Math.PI * 2;
  a = ((a % t) + t) % t;
  return a > Math.PI ? a - t : a;
}
