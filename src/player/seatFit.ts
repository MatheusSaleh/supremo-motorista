// Encaixe de quem senta num carro: a cabeça do elenco é grande e a cabine varia de um modelo para outro.
// O carro mede a folga entre o banco e o teto (measureHeadroom) e o corpo se ajusta a ela (fitToSeat):
// primeiro afunda um pouco no banco, depois a cabeça encolhe só o que faltar.
import * as THREE from 'three';

const HEADROOM = 'headroom';
/** Distância (m) mínima entre o cabelo e o forro do teto. */
const GAP = 0.03;
/** Quanto (m) o corpo pode afundar no estofado. */
const MAX_SINK = 0.08;
const MIN_HEAD = 0.6;

/** Mede e guarda na âncora a altura livre acima do banco. Âncora e lataria no mesmo pai, com matrizes em dia. */
export function measureHeadroom(seat: THREE.Object3D, shell: readonly THREE.Mesh[]): void {
  const parent = seat.parent;
  if (!parent) return;
  const ray = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0).transformDirection(parent.matrixWorld);
  const from = new THREE.Vector3();
  let roof = Infinity;
  // Vários pontos sob a cabeça: o teto cai para os lados e para o para-brisa.
  for (const dx of [-0.17, 0, 0.17]) {
    for (const dz of [-0.3, -0.11, 0.08]) {
      from.set(seat.position.x + dx, seat.position.y + 0.55, seat.position.z + dz);
      ray.set(parent.localToWorld(from), up);
      for (const hit of ray.intersectObjects(shell as THREE.Mesh[], false)) {
        roof = Math.min(roof, parent.worldToLocal(hit.point).y - seat.position.y);
      }
    }
  }
  if (Number.isFinite(roof)) seat.userData[HEADROOM] = roof;
}

/** Alturas do corpo já na pose sentada, em escala 1: do pé ao osso da cabeça, e deste ao topo do cabelo. */
export interface SeatedSize {
  neck: number;
  crown: number;
}

export function seatedSize(root: THREE.Object3D, mesh: THREE.SkinnedMesh, head: THREE.Object3D): SeatedSize {
  root.updateWorldMatrix(true, true);
  const neck = root.worldToLocal(head.getWorldPosition(new THREE.Vector3())).y;
  const i = mesh.skeleton.bones.indexOf(head as THREE.Bone);
  const rest = mesh.skeleton.boneInverses[i].clone().invert().elements[13];
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  return { neck, crown: mesh.geometry.boundingBox!.max.y - rest };
}

export interface SeatFit {
  /** Deslocamento vertical do corpo em relação à âncora do banco. */
  y: number;
  /** Escala do osso da cabeça. */
  head: number;
}

export function fitToSeat(size: SeatedSize, seat: THREE.Object3D, scale: number): SeatFit {
  const room = seat.userData[HEADROOM] as number | undefined;
  if (room === undefined) return { y: 0, head: 1 };
  const neck = size.neck * scale;
  const crown = size.crown * scale;
  const sink = THREE.MathUtils.clamp(neck + crown - (room - GAP), 0, MAX_SINK);
  return { y: -sink, head: THREE.MathUtils.clamp((room - GAP + sink - neck) / crown, MIN_HEAD, 1) };
}
