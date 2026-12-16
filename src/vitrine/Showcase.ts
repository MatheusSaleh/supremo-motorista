// Vitrine do portfólio: Josué num escritório no alto, digitando, com a Esplanada dos Ministérios "ao vivo"
// pela janela (hora, sol e clima reais de Brasília). A cidade é gerada pelo mesmo código do jogo,
// com tráfego ambiente numa simulação plana. Câmera fixa com um balanço leve.
//
// Quem está jogando perto do escritório aparece ao vivo (LiveVisitors, como espectador do servidor):
// dentro da sala com o avatar animado, e dirigindo pela janela. A conexão só abre depois do primeiro
// quadro e com a cena à vista; sem servidor, a vitrine segue igual, sem aviso nenhum.
//
// Embutida num iframe (pointer-events: none) no topo de matheussaleh.com.br. Conversa com a página por
// postMessage: informa o progresso da montagem ({ type: 'supremo-vitrine:progress', stage, progress }, para a tela de
// carregamento do portfólio), avisa 'supremo-vitrine:ready' quando o primeiro quadro sai, aceita
// 'supremo-vitrine:pause' / 'supremo-vitrine:resume' (o portfólio pausa quando o topo sai da tela) e
// avisa { type: 'supremo-vitrine:players', count } quando muda quanta gente joga perto da sala.
//
// Parâmetros de teste: ?hora=0..24 força a hora; ?clima=rain|storm|fog|cloudy|clear força o tempo;
// ?mp=ws://localhost:8787 troca o servidor dos visitantes ao vivo; ?debug mede também o tráfego.
import * as THREE from 'three';
import { config } from '../config';
import { Assets } from '../core/Assets';
import { isMobile } from '../core/platform';
import { Environment, type WeatherOverride } from '../env/Environment';
import { Rain } from '../env/Rain';
import { loadCharacterAsset, type CharacterAsset } from '../player/CharacterAsset';
import { OfficeCharacter, deskGrips, type Reaction } from '../world/office/character';
import { createShowcaseCity } from './city';
import { LiveVisitors } from './LiveVisitors';
import { PAUSE_DISCONNECT_MS, ReactionGate, WAVE_RADIUS_M, resolveMpUrl } from './liveLogic';
import type { Rect } from '../world/city/builder';
import { buildOffice, CHAIR, CHAIR_SIDE, LANDSCAPE_CAMERA, OFFICE, officeFloorY, PORTRAIT_CAMERA, ROOM, type Office, type OfficeCamera } from '../world/office';
import { CodeScreen, CommitScreen, DeskClock, StatsPanel, type Commit, type GithubActivity } from '../world/office/screens';
import { ShowcaseSky } from './sky';
import { WindowTraffic } from './WindowTraffic';

/**
 * Piso da sala. O lugar, as medidas e as câmeras moram em src/world/office (o jogo lê as mesmas constantes); aqui a
 * cidade é plana (city.ts), com o chão em y = 0.
 */
const FLOOR_Y = officeFloorY(() => 0);
/**
 * Enquadramentos da câmera (locais à sala, ver LANDSCAPE_CAMERA e PORTRAIT_CAMERA), escolhidos pela proporção da
 * tela. O campo de visão horizontal é fixo em cada um e o vertical se ajusta, para a composição ficar igual em
 * qualquer tamanho.
 */
interface CameraPreset {
  camera: OfficeCamera;
  /** Proporção (largura/altura) usada para descartar a cidade fora do quadro, com folga. */
  probeAspect: number;
}
const LANDSCAPE: CameraPreset = { camera: LANDSCAPE_CAMERA, probeAspect: 2.8 };
const PORTRAIT: CameraPreset = { camera: PORTRAIT_CAMERA, probeAspect: 0.9 };
/** Abaixo desta proporção, o enquadramento retrato. */
const PORTRAIT_BELOW = 1.25;
const FPS = 30;

export class Showcase {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.05, 3200);
  private readonly env = new Environment(true);
  private readonly rain = new Rain();
  private readonly code = new CodeScreen();
  private readonly commits = new CommitScreen();
  private readonly stats = new StatsPanel();
  private readonly clock = new DeskClock();
  private sky!: ShowcaseSky;
  private office!: Office;
  private character: OfficeCharacter | null = null;
  /** Pedido feito com a cena pausada (fora da tela) ou no meio de outro: acontece assim que der. */
  private pending: Reaction | 'arrive' | null = null;
  /** Para onde olhar no pedido guardado, quando ele veio de um visitante (senão, a câmera). */
  private pendingFace: THREE.Vector3 | null = null;
  /** Visitantes ao vivo (jogadores perto da sala), criados com o personagem já carregado. */
  private live: LiveVisitors | null = null;
  private traffic!: WindowTraffic;
  /** No máximo uma reação do Josué a cada ~20 s por visitante. */
  private readonly reactionGate = new ReactionGate();
  private readonly faceTmp = new THREE.Vector3();
  /** Com a cena pausada, quanto falta para desligar a conexão dos visitantes. */
  private livePauseTimer: ReturnType<typeof setTimeout> | null = null;
  private playersPosted = -1;
  /** ?intro (o portfólio embute assim): Josué começa fora da sala e entra quando a página pede ('arrive'). */
  private readonly intro = new URLSearchParams(location.search).has('intro');
  /** Tempo com a cena à vista esperando a entrada; passou do limite, ele entra sozinho. */
  private awayTime = 0;
  private resumeDelay = 0;
  private readonly room = new THREE.Group();
  private readonly grips = deskGrips();
  private readonly rainCenter = new THREE.Vector3();
  private readonly camBase = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private paused = false;
  private running = false;
  private last = 0;
  private acc = 0;
  private time = 0;
  private envTimer = 0;
  private readyPosted = false;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    const q = new URLSearchParams(location.search);
    const hour = Number(q.get('hora'));
    if (q.has('hora') && hour >= 0 && hour <= 24) this.env.override.hour = hour;
    const weather = q.get('clima');
    if (weather && ['rain', 'storm', 'fog', 'cloudy', 'partly', 'clear', 'dry'].includes(weather)) this.env.override.weather = weather as WeatherOverride;

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('message', (e: MessageEvent) => {
      if (e.source !== window.parent) return;
      if (e.data === 'supremo-vitrine:pause' && !this.paused) {
        this.paused = true;
        // Aceno guardado para um visitante perde o sentido fora da tela: ele já foi embora.
        if (this.pendingFace) this.pending = this.pendingFace = null;
        this.scheduleLiveDisconnect();
      }
      if (e.data === 'supremo-vitrine:resume' && this.paused) {
        this.paused = false;
        this.resumeDelay = 0.5; // dá tempo de a pessoa ver a cena antes da reação guardada
        this.cancelLiveDisconnect();
        if (this.readyPosted) this.live?.connect();
      }
      this.onCommand(e.data);
    });
  }

  async init(): Promise<void> {
    const assets = new Assets();
    progress('character', 0);
    const characterPromise = loadCharacterAsset(assets, config, (f) => progress('character', f)).finally(() => progress('character', 1)).catch((err: unknown) => {
      console.warn('[vitrine] personagem não carregou; a sala fica vazia.', err);
      return null;
    });

    // A cidade é gerada em código, em etapas (ver city.ts): dá um quadro para a página respirar antes.
    await new Promise((r) => requestAnimationFrame(r));
    const t0 = performance.now();
    progress('city', 0);
    const city = await createShowcaseCity(...viewProbe());
    progress('city', 1);
    const debug = new URLSearchParams(location.search).has('debug');
    if (debug) console.info(`[vitrine] cidade em ${Math.round(performance.now() - t0)} ms`);
    this.traffic = new WindowTraffic(this.scene, city.roads, isMobile, debug);
    this.scene.add(city.root);
    city.root.traverse((o) => {
      o.matrixAutoUpdate = false;
    });

    this.room.position.set(OFFICE.x, FLOOR_Y, OFFICE.z);
    this.room.rotation.y = OFFICE.yaw;
    this.room.updateMatrixWorld(true);
    this.scene.add(this.room);
    this.office = buildOffice({ code: this.code, commits: this.commits, stats: { texture: this.stats.texture, width: StatsPanel.WIDTH, height: StatsPanel.HEIGHT }, clock: this.clock });
    this.room.add(this.office.root);

    const focus = new THREE.Vector3(OFFICE.x, FLOOR_Y + ROOM.h / 2, OFFICE.z);
    this.sky = new ShowcaseSky(this.scene, focus, this.camera.far * 0.9);
    this.sky.collect(city.root);
    this.scene.add(this.rain.mesh);
    // A chuva cai lá fora: a caixa dela (70 m, alinhada aos eixos do mundo, não gira com a sala) fica além do vidro.
    this.room.localToWorld(this.rainCenter.set(0, 0, -ROOM.d / 2 - 60));

    hideFarDetail(city.root, this.room.position);

    const character = await characterPromise;
    if (character) this.seat(character);
    // Os visitantes clonam o mesmo personagem (sem baixar mais nada). A conexão só abre depois do
    // primeiro quadro (ver frame), para nunca disputar banda com o carregamento da página.
    this.live = new LiveVisitors(this.scene, this.room, config, character, resolveMpUrl(location.search, config.multiplayer.url));

    this.resize();
    this.traffic.seed(this.camera);
    this.applyEnvironment(1);
    progress('shaders', 0);
    await new Promise((r) => setTimeout(r, 0));
    this.renderer.compile(this.scene, this.camera);
    progress('shaders', 1);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      if (this.paused) return;
      this.acc += dt;
      if (this.acc < 1 / FPS) return;
      this.frame(this.acc);
      this.acc = 0;
    };
    requestAnimationFrame(loop);
  }

  private seat(asset: CharacterAsset): void {
    // Para comemorar, fica de pé ao lado da cadeira (do lado da câmera), longe da mesa.
    // Entra pela esquerda da sala, junto à janela (fora do quadro nos dois enquadramentos), até o lado da cadeira.
    const character = new OfficeCharacter(asset, config, CHAIR, CHAIR_SIDE, { x: -3.9, z: -1.7 }, this.intro);
    this.character = character;
    this.room.add(character.root);
    this.room.add(this.grips.left, this.grips.right, this.grips.poleLeft, this.grips.poleRight);
  }

  /**
   * Comandos do portfólio (o conteúdo vem de outra página: só textos curtos, validados aqui).
   *  - { type: 'supremo-vitrine:react', action: 'arrive' }: (com ?intro) entra caminhando e senta;
   *  - { type: 'supremo-vitrine:react', action: 'wave' | 'cheer' }: acena sentado ou levanta para comemorar;
   *  - { type: 'supremo-vitrine:project', name, caption, techs, locale }: o monitor mostra o projeto aberto;
   *  - { type: 'supremo-vitrine:commits', commits: [{ repo, message, date }], locale }: o telão atrás da mesa mostra os
   *    commits públicos mais recentes ("o que estou codando agora"), com há quanto tempo cada um foi feito;
   *  - { type: 'supremo-vitrine:github', stats: { commits, pullRequests, issues, commitsByYear, languages }, locale }:
   *    o painel da parede mostra a atividade pública no GitHub.
   */
  private onCommand(data: unknown): void {
    if (typeof data !== 'object' || data === null) return;
    const msg = data as Record<string, unknown>;
    if (msg.type === 'supremo-vitrine:react' && (msg.action === 'arrive' || msg.action === 'wave' || msg.action === 'cheer')) {
      // Antes de entrar na sala, só a entrada conta (um aceno pedido nesse meio-tempo não fica para depois).
      const waitingEntry = this.pending === 'arrive' || (this.character?.away ?? this.intro);
      if (msg.action !== 'arrive' && waitingEntry) return;
      if (this.paused || !this.reactNow(msg.action)) {
        this.pending = msg.action;
        this.pendingFace = null; // pedido do portfólio olha para a câmera, não para um visitante
      } else if (msg.action === 'arrive') this.pending = null;
    } else if (msg.type === 'supremo-vitrine:project' && typeof msg.name === 'string') {
      const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
      const techs = Array.isArray(msg.techs) ? msg.techs.filter((t): t is string => typeof t === 'string').slice(0, 6).map((t) => t.slice(0, 24)) : [];
      this.code.showProject({ name: text(msg.name, 40), caption: text(msg.caption, 48), techs, english: msg.locale === 'en' });
    } else if (msg.type === 'supremo-vitrine:commits' && Array.isArray(msg.commits)) {
      const commits: Commit[] = [];
      for (const c of msg.commits.slice(0, CommitScreen.MAX) as unknown[]) {
        if (typeof c !== 'object' || c === null) continue;
        const { repo, message, date } = c as Record<string, unknown>;
        const when = new Date(typeof date === 'string' ? date : NaN);
        if (typeof repo !== 'string' || typeof message !== 'string' || Number.isNaN(when.getTime())) continue;
        commits.push({ repo: repo.slice(0, 40), message: message.slice(0, 120), date: when });
      }
      this.commits.showCommits(commits, msg.locale === 'en');
    } else if (msg.type === 'supremo-vitrine:github') {
      const stats = parseActivity(msg.stats);
      if (stats) this.stats.show(stats, msg.locale === 'en');
    }
  }

  /** Reage já (virado para `face`, ou para a câmera atual) ou entra; false se ainda está no meio de outra coisa. */
  private reactNow(kind: Reaction | 'arrive', face?: THREE.Vector3): boolean {
    if (!this.character) return false;
    if (kind === 'arrive') return this.character.arrive();
    return this.character.react(kind, face ?? this.room.worldToLocal(this.camBase.clone()));
  }

  /**
   * Visitantes na sala: quem acabou de entrar ganha uma olhada do Josué; quem chegou a ~2 m da
   * cadeira, um aceno. Uma reação por visitante a cada ~20 s, e aceno com o Josué ocupado espera na
   * mesma fila (`pending`) dos pedidos do portfólio.
   */
  private reactToVisitors(): void {
    if (!this.live) return;
    const entries = this.live.drainEntries();
    if (!this.character || this.character.away) return;
    for (const entry of entries) {
      if (this.character.busy) break;
      if (this.reactionGate.tryReact('look', entry.id, this.time)) this.character.look(this.faceTmp.set(entry.x, entry.y, entry.z));
    }
    let closest: (typeof this.live.guests)[number] | null = null;
    for (const guest of this.live.guests) {
      if (guest.chairDist <= WAVE_RADIUS_M && (!closest || guest.chairDist < closest.chairDist)) closest = guest;
    }
    if (!closest || !this.reactionGate.tryReact('wave', closest.id, this.time)) return;
    this.faceTmp.set(closest.x, closest.y, closest.z);
    if (!this.reactNow('wave', this.faceTmp) && !this.pending) {
      this.pending = 'wave';
      this.pendingFace = this.faceTmp.clone();
    }
  }

  /** Fora da tela por ~10 s: desliga os visitantes (ninguém está vendo; a vaga de espectador libera). */
  private scheduleLiveDisconnect(): void {
    this.cancelLiveDisconnect();
    this.livePauseTimer = setTimeout(() => {
      this.livePauseTimer = null;
      this.live?.disconnect();
      this.postPlayers(0);
    }, PAUSE_DISCONNECT_MS);
  }

  private cancelLiveDisconnect(): void {
    if (this.livePauseTimer !== null) clearTimeout(this.livePauseTimer);
    this.livePauseTimer = null;
  }

  /** Avisa o portfólio de quanta gente joga perto da sala (ele decide se mostra o selo). */
  private postPlayers(count: number): void {
    if (count === this.playersPosted) return;
    this.playersPosted = count;
    window.parent?.postMessage({ type: 'supremo-vitrine:players', count }, '*');
  }

  private frame(dt: number): void {
    this.time += dt;
    this.env.update(dt);
    this.envTimer -= dt;
    if (this.envTimer <= 0) {
      this.envTimer = 1;
      this.applyEnvironment(1);
    }
    this.code.update(dt);
    this.commits.update(dt);
    this.resumeDelay -= dt;
    if (this.pending && this.resumeDelay <= 0 && this.reactNow(this.pending, this.pendingFace ?? undefined)) {
      this.pending = null;
      this.pendingFace = null;
    }
    if (this.character?.away && (this.awayTime += dt) > 12) this.character.arrive(); // o pedido não veio
    if (this.character) {
      this.room.updateMatrixWorld(true);
      this.character.update(dt, this.code.typing, this.grips);
    }

    // Balanço leve da câmera (respiração), para a cena parecer viva.
    const t = this.time;
    this.camera.position.copy(this.camBase).add(new THREE.Vector3(Math.sin(t * 0.21) * 0.06, Math.sin(t * 0.33) * 0.025, Math.cos(t * 0.17) * 0.04));
    this.camera.lookAt(this.lookAt);
    this.rain.update(dt, this.rainCenter, this.sky.rain, this.sky.night);
    this.live?.update(dt, this.camera, this.sky.lightsOn);
    this.traffic.update(dt, this.camera, this.live?.trafficObstacles ?? [], this.sky.lightsOn);
    this.reactToVisitors();

    this.renderer.render(this.scene, this.camera);
    if (!this.readyPosted) {
      this.readyPosted = true;
      if (new URLSearchParams(location.search).has('debug')) {
        const r = this.renderer.info.render;
        console.info(`[vitrine] pronta em ${Math.round(performance.now())} ms; ${r.calls} draw calls, ${(r.triangles / 1e6).toFixed(2)} M triângulos`);
      }
      window.parent?.postMessage('supremo-vitrine:ready', '*');
      // Só agora, com a página já mostrando a cena (e à vista), os visitantes ao vivo conectam.
      if (!this.paused) this.live?.connect();
    }
    if (this.readyPosted) this.postPlayers(this.live?.playerCount ?? 0);
  }

  /** Hora/clima reais → céu, luzes internas, telas. */
  private applyEnvironment(dt: number): void {
    const s = this.env.snapshot();
    this.sky.update(dt, s);
    const n = this.sky.night;
    const dim = Math.max(n, 0.6 * this.sky.rain);
    // Escritório com as luzes acesas também de dia (mais fracas); à noite a luminária e as telas mandam.
    this.office.lamp.intensity = 1.5 + 3 * dim;
    this.office.screenGlow.intensity = 0.4 + 1.6 * dim;
    this.office.ceiling.intensity = 9 - 4 * dim;
    this.office.ceilingPanels.emissiveIntensity = 1.4 - 0.6 * dim;
    this.clock.set(s.clock, s.live ? s.weather.temperature : null, s.weather.rain > 0);
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    const preset = aspect < PORTRAIT_BELOW ? PORTRAIT : LANDSCAPE;
    this.room.localToWorld(this.camBase.copy(preset.camera.position));
    this.room.localToWorld(this.lookAt.copy(preset.camera.look));
    const vfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(preset.camera.hfov / 2)) / aspect);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vfov), 34, 80);
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.lookAt);
  }
}

/** Valida os números do painel do GitHub (vêm de outra página): contagens inteiras, nomes curtos. */
function parseActivity(data: unknown): GithubActivity | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e7 ? v : null);
  const commits = count(d.commits);
  const pullRequests = count(d.pullRequests);
  const issues = count(d.issues);
  if (commits === null || pullRequests === null || issues === null) return null;
  const commitsByYear: GithubActivity['commitsByYear'] = [];
  for (const y of (Array.isArray(d.commitsByYear) ? d.commitsByYear : []).slice(0, 6) as unknown[]) {
    const { year, count: n } = (typeof y === 'object' && y !== null ? y : {}) as Record<string, unknown>;
    const yy = count(year);
    const nn = count(n);
    if (yy !== null && yy > 1990 && yy < 3000 && nn !== null) commitsByYear.push({ year: yy, count: nn });
  }
  const languages: GithubActivity['languages'] = [];
  for (const l of (Array.isArray(d.languages) ? d.languages : []).slice(0, 4) as unknown[]) {
    const { name, share } = (typeof l === 'object' && l !== null ? l : {}) as Record<string, unknown>;
    const pct = count(share);
    if (typeof name === 'string' && name && pct !== null && pct <= 100) languages.push({ name: name.slice(0, 20), share: pct });
  }
  return { commits, pullRequests, issues, commitsByYear, languages };
}

/** Etapas da montagem, na ordem: personagem (download, 0..1), cidade e shaders (0 no início, 1 no fim). */
export type ShowcaseStage = 'character' | 'city' | 'shaders';

function progress(stage: ShowcaseStage, value: number): void {
  window.parent?.postMessage({ type: 'supremo-vitrine:progress', stage, progress: value }, '*');
}

/**
 * O que os enquadramentos podem ver, com folga: um frustum por enquadramento (para descartar o resto da cidade;
 * girar o celular troca de um para o outro) e o retângulo em planta que eles cobrem.
 */
function viewProbe(): [THREE.Frustum[], Rect] {
  const site = new THREE.Object3D();
  site.position.set(OFFICE.x, FLOOR_Y, OFFICE.z);
  site.rotation.y = OFFICE.yaw;
  site.updateMatrixWorld(true);
  const frustums: THREE.Frustum[] = [];
  const area: Rect = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  const grow = (p: THREE.Vector3) => {
    area.minX = Math.min(area.minX, p.x);
    area.maxX = Math.max(area.maxX, p.x);
    area.minZ = Math.min(area.minZ, p.z);
    area.maxZ = Math.max(area.maxZ, p.z);
  };
  for (const preset of [LANDSCAPE, PORTRAIT]) {
    const hfov = THREE.MathUtils.degToRad(preset.camera.hfov + 14);
    const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / preset.probeAspect));
    const probe = new THREE.PerspectiveCamera(Math.min(vfov, 100), preset.probeAspect, 0.5, 3000);
    probe.position.copy(site.localToWorld(new THREE.Vector3().copy(preset.camera.position)));
    probe.lookAt(site.localToWorld(new THREE.Vector3().copy(preset.camera.look)));
    probe.updateMatrixWorld(true);
    frustums.push(new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(probe.projectionMatrix, probe.matrixWorldInverse)));
    grow(probe.position);
    const p = new THREE.Vector3();
    for (const x of [-1, 1]) for (const y of [-1, 1]) grow(p.set(x, y, 1).unproject(probe));
  }
  return [frustums, area];
}

/** Câmera fixa: some de vez com os detalhes (árvores, postes, placas) além da distância de desenho. */
function hideFarDetail(root: THREE.Object3D, cam: THREE.Vector3): void {
  const sphere = new THREE.Sphere();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || typeof o.userData.cullDistance !== 'number') return;
    if (o instanceof THREE.InstancedMesh) {
      o.computeBoundingSphere();
      sphere.copy(o.boundingSphere!);
    } else {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      sphere.copy(o.geometry.boundingSphere!);
    }
    sphere.applyMatrix4(o.matrixWorld);
    const max = (o.userData.cullDistance as number) * 1.5 + sphere.radius;
    o.visible = sphere.center.distanceToSquared(cam) < max * max;
  });
}
