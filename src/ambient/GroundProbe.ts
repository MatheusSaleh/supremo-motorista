import RAPIER from '@dimforge/rapier3d-compat';
import { GROUP, groups } from '../core/collisionGroups';

/** Altura do chão (colisores fixos do cenário; ignora carros, jogador e postes) com o relevo de reserva. */
export class GroundProbe {
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private readonly filter = groups(0xffff, GROUP.WORLD);
  private readonly flags = RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;

  constructor(
    private readonly physics: RAPIER.World,
    private readonly heightAt: (x: number, z: number) => number,
  ) {}

  /** `from`: altura de onde o raio parte (acima de qualquer tabuleiro por onde se possa passar ali). */
  y(x: number, z: number, from = this.heightAt(x, z) + 30): number {
    this.ray.origin = { x, y: from, z };
    const hit = this.physics.castRay(this.ray, 80, true, this.flags, this.filter);
    return hit ? from - hit.timeOfImpact : this.heightAt(x, z);
  }
}
