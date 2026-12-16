// Escritório no jogo (issue #8): o Josué do escritório sentado programando, na pose e no lugar da vitrine, as telas
// vivas (as mesmas da vitrine) e a luz do tripé "AO VIVO" na posição da câmera paisagem.
//
// O NPC é só visual: não tem corpo físico (carro e jogador não colidem com ele; a cadeira já tem a caixa dela),
// não entra em diálogo nem em corrida e nunca levanta. A única interação é a reação da vitrine: quem chega a ~2 m
// faz ele virar por cima do ombro e acenar.
//
// A sala (cenário estático do nível) não recalcula matrizes. O NPC e os alvos da IK ficam num grupo próprio na cena,
// com a mesma posição e giro da sala no mundo.
import * as THREE from 'three';
import type { Config } from '../../config';
import type { CharacterAsset } from '../../player/CharacterAsset';
import { OfficeCharacter, deskGrips, type Grips } from './character';
import { CHAIR, CHAIR_SIDE } from './geometry';
import { parseGithubActivity, parseGithubCommits } from './github';
import type { CodeScreen, CommitScreen, DeskClock, StatsPanel } from './screens';

/** O que a torre (src/world/city/escritorio.ts) entrega ao jogo: a sala montada, as telas e a luz do tripé. */
export interface OfficeSite {
  /** Raiz da sala (chão em y = 0, coordenadas da sala), já no lugar no mundo. */
  room: THREE.Object3D;
  code: CodeScreen;
  commits: CommitScreen;
  stats: StatsPanel;
  clock: DeskClock;
  /** Material da luz vermelha do tripé (pisca). */
  tally: THREE.MeshStandardMaterial;
}

export interface ClockReading {
  clock: string;
  temperature: number | null;
  raining: boolean;
}

/** Câmera a mais que isso da sala: telas, NPC e luz param (ninguém vê de fora a esta distância). */
const ACTIVE_RANGE = 90;
/** Chegou a menos de WAVE_IN m da cadeira: acena. Só acena de novo depois que todos se afastam além de WAVE_OUT. */
const WAVE_IN = 2;
const WAVE_OUT = 3.2;
/** Diferença de altura (m) entre o pé de quem chega e o piso da sala para contar como "na sala". */
const SAME_FLOOR = 1.5;
const GITHUB_ACTIVITY_URL = import.meta.env.VITE_GITHUB_ACTIVITY_URL || 'https://www.matheussaleh.com.br/api/github/activity';
const GITHUB_REFRESH_MS = 5 * 60_000;
const GITHUB_RETRY_MS = 60_000;

export class OfficeLive {
  private readonly room = new THREE.Group();
  private readonly npc: OfficeCharacter | null;
  private readonly grips: Grips = deskGrips();
  private readonly center = new THREE.Vector3();
  private readonly local = new THREE.Vector3();
  private readonly face = new THREE.Vector3();
  private active = false;
  /** Pode acenar (ninguém por perto desde o último aceno). */
  private armed = true;
  private time = 0;
  private clockTimer = 0;
  private githubRequest: AbortController | null = null;
  private githubRefreshAt = 0;

  constructor(private readonly site: OfficeSite, asset: CharacterAsset | null, cfg: Config, scene: THREE.Scene) {
    site.room.updateWorldMatrix(true, false);
    site.room.matrixWorld.decompose(this.room.position, this.room.quaternion, this.room.scale);
    this.room.name = 'escritorio-npc';
    scene.add(this.room);
    this.room.updateMatrixWorld(true);
    this.room.localToWorld(this.center.set(0, 1.5, 0));

    this.npc = asset ? new OfficeCharacter(asset, cfg, CHAIR, CHAIR_SIDE, CHAIR_SIDE, false) : null;
    if (this.npc) this.room.add(this.npc.root, this.grips.left, this.grips.right, this.grips.poleLeft, this.grips.poleRight);
    this.room.visible = false;
  }

  /**
   * Por quadro. `camera`: posição da câmera (liga e desliga tudo pela distância); `walkers`: pés de quem está a pé
   * (o jogador local e os remotos), para o aceno; `clock`: hora e tempo de Brasília para o relógio de mesa (lido
   * uma vez por segundo, só com a sala ativa).
   */
  update(dt: number, camera: THREE.Vector3Like, walkers: readonly THREE.Vector3Like[], clock: () => ClockReading): void {
    const dx = camera.x - this.center.x;
    const dy = camera.y - this.center.y;
    const dz = camera.z - this.center.z;
    const active = dx * dx + dy * dy + dz * dz < ACTIVE_RANGE * ACTIVE_RANGE;
    if (active !== this.active) {
      this.active = active;
      this.room.visible = active;
      if (!active) this.site.tally.emissiveIntensity = 0.6;
      this.clockTimer = 0;
    }
    if (!active) return;

    if (!this.githubRequest && performance.now() >= this.githubRefreshAt) void this.refreshGithub();
    this.time += dt;
    const { code, commits } = this.site;
    code.update(dt);
    commits.update(dt);
    if ((this.clockTimer -= dt) <= 0) {
      this.clockTimer = 1;
      const c = clock();
      this.site.clock.set(c.clock, c.temperature, c.raining);
    }
    // Luz de gravação: acesa, com uma pulsação lenta (dá para notar de relance que está no ar).
    this.site.tally.emissiveIntensity = 1.8 + 1.2 * Math.max(0, Math.sin(this.time * 3.2));

    if (!this.npc) return;
    this.react(walkers);
    this.npc.update(dt, code.typing, this.grips);
  }

  private async refreshGithub(): Promise<void> {
    const request = new AbortController();
    this.githubRequest = request;
    const timeout = setTimeout(() => request.abort(), 10_000);
    let interval = GITHUB_RETRY_MS;
    try {
      const response = await fetch(GITHUB_ACTIVITY_URL, { signal: request.signal, credentials: 'omit' });
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (request.signal.aborted || typeof data !== 'object' || data === null) return;
      const { activity, recentCommits } = data as Record<string, unknown>;
      const stats = parseGithubActivity(activity);
      const commits = parseGithubCommits(recentCommits);
      if (stats) this.site.stats.show(stats, false);
      if (commits.length > 0) this.site.commits.showCommits(commits, false);
      if (stats) interval = GITHUB_REFRESH_MS;
    } catch {
      // As telas mantêm os dados anteriores (ou o conteúdo inicial) até a próxima tentativa.
    } finally {
      clearTimeout(timeout);
      this.githubRefreshAt = performance.now() + interval;
      this.githubRequest = null;
    }
  }

  /** Aceno uma vez por chegada, virado para quem está mais perto. */
  private react(walkers: readonly THREE.Vector3Like[]): void {
    let best = Infinity;
    let anyNear = false;
    for (const p of walkers) {
      this.room.worldToLocal(this.local.set(p.x, p.y, p.z));
      if (Math.abs(this.local.y) > SAME_FLOOR) continue;
      const d = Math.hypot(this.local.x - CHAIR.x, this.local.z - CHAIR.z);
      if (d < WAVE_OUT) anyNear = true;
      if (d < WAVE_IN && d < best) {
        best = d;
        this.face.copy(this.local);
      }
    }
    if (!anyNear) this.armed = true;
    // Ocupado (ainda no aceno anterior): tenta de novo no próximo quadro, sem desarmar.
    if (this.armed && best < Infinity && this.npc!.react('wave', this.face)) this.armed = false;
  }

  dispose(): void {
    this.githubRequest?.abort();
    this.room.removeFromParent();
  }
}
