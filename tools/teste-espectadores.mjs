// Teste do modo espectador (issue #10): sobe o servidor de verdade e simula jogadores e espectadores.
//
//   node tools/teste-espectadores.mjs        (exige `npm ci` em server/ e Node 24+)
//
// Fase 1: 2 jogadores + 50 espectadores com SIM_LATENCY_MS=150 — filtro de área (~800 m do escritório),
// taxa de 10 Hz para espectadores, perseguidores filtrados, nenhum apelido, "leave" sem nome,
// espectador que manda pose cai e sala cheia continua aceitando espectadores.
// Fase 2: limites separados — jogadores cheios não bloqueiam espectadores, e vice-versa.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { FLAG, PROTOCOL_VERSION, WATCH_SITE, decodePursuers, decodeServerState, encodeClientState, encodePursuers } from '../src/net/protocol.ts';

const WebSocket = createRequire(new URL('../server/package.json', import.meta.url))('ws');
const ORIGIN = 'http://localhost:5173';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

function startServer(port, env) {
  return new Promise((resolve, reject) => {
    const proc = spawn('node', ['server/index.ts'], { env: { ...process.env, PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    const timer = setTimeout(() => reject(new Error(`servidor não subiu:\n${out}`)), 15_000);
    proc.stdout.on('data', (d) => {
      out += d;
      if (out.includes('ouvindo')) {
        clearTimeout(timer);
        resolve(proc);
      }
    });
    proc.stderr.on('data', (d) => (out += d));
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`servidor saiu (${code}):\n${out}`));
    });
  });
}

class Client {
  constructor(port) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin: ORIGIN });
    this.json = [];
    this.states = [];
    this.pursuerPackets = [];
    this.closed = false;
    this.ws.on('message', (data, isBinary) => {
      if (isBinary) {
        const ab = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
        const s = decodeServerState(ab);
        if (s) this.states.push(s);
        else {
          const p = decodePursuers(ab);
          if (p) this.pursuerPackets.push(p);
        }
      } else {
        try {
          this.json.push(JSON.parse(data.toString()));
        } catch {
          /* ignora */
        }
      }
    });
    this.ws.on('close', () => (this.closed = true));
    this.opened = new Promise((res, rej) => {
      this.ws.once('open', res);
      this.ws.once('error', rej);
    });
  }
  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }
  async waitJson(pred, ms = 5000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const hit = this.json.find(pred);
      if (hit) return hit;
      if (this.closed) return null;
      await sleep(25);
    }
    return null;
  }
  async waitClosed(ms = 5000) {
    const t0 = Date.now();
    while (!this.closed && Date.now() - t0 < ms) await sleep(25);
    return this.closed;
  }
  close() {
    try {
      this.ws.terminate();
    } catch {
      /* já fechou */
    }
  }
}

const pose = (x, z) => ({ space: '', flags: 0, vehicle: 0, x, y: 0, z, qx: 0, qy: 0, qz: 0, qw: 1, speed: 5, steer: 0 });

async function joinPlayer(port, name) {
  const c = new Client(port);
  await c.opened;
  c.send({ type: 'hello', version: PROTOCOL_VERSION, name });
  c.welcome = await c.waitJson((m) => m.type === 'welcome' && !m.watch);
  return c;
}

async function joinWatcher(port) {
  const c = new Client(port);
  await c.opened;
  c.send({ type: 'watch', version: PROTOCOL_VERSION });
  c.welcome = await c.waitJson((m) => m.type === 'welcome' && m.watch === true);
  return c;
}

async function phase1() {
  console.log('\n— Fase 1: 2 jogadores + 50 espectadores, SIM_LATENCY_MS=150');
  const port = 18787;
  const server = await startServer(port, { SIM_LATENCY_MS: '150', MAX_WATCHERS: '80' });
  const all = [];
  try {
    const near = await joinPlayer(port, 'Perto');
    const far = await joinPlayer(port, 'Longe');
    all.push(near, far);
    check('jogadores entram na sala', !!near.welcome && !!far.welcome, `ids ${near.welcome?.id}/${far.welcome?.id}`);
    check('welcome do jogador tem garagem e host', Number.isInteger(near.welcome?.garage) && Number.isInteger(near.welcome?.host));

    const watchers = await Promise.all(Array.from({ length: 50 }, () => joinWatcher(port)));
    all.push(...watchers);
    check('50 espectadores recebem o welcome de espectador', watchers.every((w) => w.welcome?.watch === true));
    check('welcome de espectador não tem garagem nem host', watchers.every((w) => !('garage' in w.welcome) && !('host' in w.welcome) && !('peers' in w.welcome)));

    // Jogadores (e os perseguidores do anfitrião) a 20 Hz por ~3,5 s.
    const host = near.welcome.host === near.welcome.id ? near : far;
    const senders = [
      setInterval(() => near.ws.send(encodeClientState(pose(WATCH_SITE.x + 20, WATCH_SITE.z))), 50),
      setInterval(() => far.ws.send(encodeClientState(pose(5000, 5000))), 50),
      setInterval(
        () =>
          host.ws.send(
            encodePursuers([
              { ...pose(WATCH_SITE.x + 30, WATCH_SITE.z), slot: 0, side: 'vermelhos', target: near.welcome.id },
              { ...pose(4000, 4000), slot: 1, side: 'amarelos', target: far.welcome.id },
            ]),
          ),
        50,
      ),
    ];
    await sleep(3500);
    senders.forEach(clearInterval);
    await sleep(400); // deixa o atraso simulado entregar o resto

    const w0 = watchers[0];
    const wNear = w0.states.filter((s) => s.id === near.welcome.id).length;
    const wFar = w0.states.filter((s) => s.id === far.welcome.id).length;
    const pNear = far.states.filter((s) => s.id === near.welcome.id).length;
    check('espectador recebe poses do jogador perto do escritório', wNear >= 15, `${wNear} poses em ~3,5 s`);
    check('espectador não recebe poses de longe (filtro de ~800 m)', wFar === 0, `${wFar} poses`);
    check('jogador continua recebendo a 20 Hz', pNear >= 40, `${pNear} poses`);
    check('espectador recebe a ~10 Hz (menos que o jogador)', wNear < pNear * 0.8, `${wNear} contra ${pNear}`);
    check(
      'espectador recebe perseguidores, só os da área',
      w0.pursuerPackets.length >= 5 && w0.pursuerPackets.every((p) => p.length === 1 && p[0].slot === 0),
      `${w0.pursuerPackets.length} pacotes`,
    );
    const leaked = watchers.flatMap((w) => w.json).some((m) => JSON.stringify(m).includes('Perto') || JSON.stringify(m).includes('Longe') || m.type === 'join' || m.type === 'rename');
    check('nenhum apelido (join/rename) chega aos espectadores', !leaked);

    const guest = host === near ? far : near;
    const pocket = { ...pose(WATCH_SITE.x, WATCH_SITE.z), space: 'reparticao-3', flags: FLAG.ON_FOOT };
    guest.ws.send(encodeClientState(pocket));
    guest.ws.send(encodeClientState({ ...pocket, space: 'desconhecido' }));
    guest.ws.send(encodeClientState({ ...pocket, flags: 0 }));
    await sleep(250);
    const relayed = host.states.filter((s) => s.state.x === pocket.x && s.state.z === pocket.z);
    check('a sala recebe a pose no andar e rejeita espaço desconhecido ou carro no bolso', relayed.length === 1 && relayed[0].state.space === pocket.space);
    check('o espectador não recebe poses dos bolsos', watchers.every((w) => w.states.every((s) => s.state.space === '')));
    const event = { type: 'pev', to: guest.welcome.id, kind: 'photo', side: 'imprensa' };
    host.send(event);
    await sleep(250);
    check('o jogador no bolso não recebe eventos de perseguição', guest.json.every((m) => m.type !== 'pev'));
    guest.ws.send(encodeClientState(pose(WATCH_SITE.x, WATCH_SITE.z)));
    await sleep(250);
    host.send(event);
    check('o jogador recebe eventos novamente ao voltar para a cidade', !!(await guest.waitJson((m) => m.type === 'pev')));

    // Versão errada no watch cai com erro de versão.
    const old = new Client(port);
    all.push(old);
    await old.opened;
    old.send({ type: 'watch', version: 1 });
    const versionError = await old.waitJson((m) => m.type === 'error' && m.reason === 'version');
    check('watch com versão velha recebe erro de versão', !!versionError && (await old.waitClosed()));

    // Espectador que manda pose é desconectado.
    const bad = await joinWatcher(port);
    all.push(bad);
    bad.ws.send(encodeClientState(pose(WATCH_SITE.x, WATCH_SITE.z)));
    check('espectador que manda pose é desconectado', await bad.waitClosed());

    // Espectador que insiste em JSON também cai.
    const chatty = await joinWatcher(port);
    all.push(chatty);
    for (let i = 0; i < 5; i++) chatty.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'X' });
    check('espectador que insiste em mandar mensagens é desconectado', await chatty.waitClosed());

    // Saída de jogador chega ao espectador só com o id.
    near.close();
    const leave = await w0.waitJson((m) => m.type === 'leave' && m.id === near.welcome.id);
    check('espectador recebe leave (só id) quando o jogador sai', !!leave && !('name' in leave));

    // Sala cheia (8 jogadores) continua aceitando espectadores.
    const extra = await Promise.all(Array.from({ length: 7 }, (_, i) => joinPlayer(port, `Extra${i}`)));
    all.push(...extra);
    const lateWatcher = await joinWatcher(port);
    all.push(lateWatcher);
    check('sala cheia de jogadores continua aceitando espectadores', extra.every((p) => p.welcome) && !!lateWatcher.welcome);
  } finally {
    all.forEach((c) => c.close());
    server.kill();
  }
}

async function expectFull(port, msg) {
  const c = new Client(port);
  await c.opened;
  c.send(msg);
  const err = await c.waitJson((m) => m.type === 'error' && m.reason === 'full');
  const closed = await c.waitClosed();
  c.close();
  return !!err && closed;
}

async function phase2() {
  console.log('\n— Fase 2: limites separados (MAX_CLIENTS=2, MAX_WATCHERS=3)');
  const port = 18788;
  const server = await startServer(port, { MAX_CLIENTS: '2', MAX_WATCHERS: '3' });
  const all = [];
  try {
    const w1 = await joinWatcher(port);
    const w2 = await joinWatcher(port);
    const p1 = await joinPlayer(port, 'Um');
    const p2 = await joinPlayer(port, 'Dois');
    all.push(w1, w2, p1, p2);
    check('2 espectadores e 2 jogadores entram', !!w1.welcome && !!w2.welcome && !!p1.welcome && !!p2.welcome);

    check('jogadores cheios: 3º jogador recebe "full"', await expectFull(port, { type: 'hello', version: PROTOCOL_VERSION, name: 'Tres' }));
    const w3 = await joinWatcher(port);
    all.push(w3);
    check('jogadores cheios: espectador ainda entra', !!w3.welcome);

    check('espectadores cheios: 4º espectador recebe "full"', await expectFull(port, { type: 'watch', version: PROTOCOL_VERSION }));
    p1.close();
    await sleep(200);
    const p3 = await joinPlayer(port, 'Tres');
    all.push(p3);
    check('espectadores cheios: jogador ainda entra (vaga liberada)', !!p3.welcome);
  } finally {
    all.forEach((c) => c.close());
    server.kill();
  }
}

try {
  await phase1();
  await phase2();
} catch (err) {
  console.error(err);
  failures++;
}
console.log(failures ? `\n${failures} falha(s)` : '\nTodos os casos passaram.');
process.exit(failures ? 1 : 0);
