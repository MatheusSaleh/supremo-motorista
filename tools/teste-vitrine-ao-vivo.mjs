// Teste da lógica dos visitantes ao vivo da vitrine (issue #11): decisões puras de src/vitrine/liveLogic.ts.
//
//   node tools/teste-vitrine-ao-vivo.mjs        (Node 24+ roda o TypeScript direto)
//
// Cobre: URL do servidor (?mp=), quem está dentro da sala, teto de avatares na sala, zona de exclusão da
// lente, espera mínima entre reações do Josué por jogador, expiração de quem saiu da área e o giro a pé.
import { FLAT_CAR_Y, ReactionGate, inLensExclusion, isInRoom, isStale, pickRoomAvatars, resolveMpUrl, stallShift, yawFromQuaternion } from '../src/vitrine/liveLogic.ts';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// --- URL do multiplayer ----------------------------------------------------
check('sem ?mp= usa o servidor padrão', resolveMpUrl('', 'wss://padrao') === 'wss://padrao');
check('?mp=ws://localhost:8787 vale para testar', resolveMpUrl('?mp=ws://localhost:8787', 'wss://padrao') === 'ws://localhost:8787');
check('?mp=wss:// vale', resolveMpUrl('?mp=wss://mp.exemplo.br', 'wss://padrao') === 'wss://mp.exemplo.br');
check('?mp=http:// é ignorado (não é WebSocket)', resolveMpUrl('?mp=http://exemplo.br', 'wss://padrao') === 'wss://padrao');
check('?mp vazio é ignorado', resolveMpUrl('?mp=', 'wss://padrao') === 'wss://padrao');
check('?mp com lixo é ignorado', resolveMpUrl('?mp=javascript:alert(1)', 'wss://padrao') === 'wss://padrao');

// --- Dentro da sala ---------------------------------------------------------
const ROOM = { w: 9, d: 6.4 };
check('centro da sala, no piso: dentro', isInRoom({ x: 0, y: 0, z: 0 }, ROOM));
check('perto da mesa: dentro', isInRoom({ x: 1.5, y: 0.2, z: -1 }, ROOM));
check('fora pela lateral: fora', !isInRoom({ x: 6, y: 0, z: 0 }, ROOM));
check('fora pela janela: fora', !isInRoom({ x: 0, y: 0, z: -5 }, ROOM));
check('rua lá embaixo (y muito abaixo do piso): fora', !isInRoom({ x: 0, y: -34, z: 0 }, ROOM));
check('telhado (y muito acima): fora', !isInRoom({ x: 0, y: 4, z: 0 }, ROOM));

// --- Teto de avatares na sala ------------------------------------------------
const crowd = [
  { id: 1, chairDist: 5 },
  { id: 2, chairDist: 1 },
  { id: 3, chairDist: 3 },
  { id: 4, chairDist: 2 },
  { id: 5, chairDist: 4 },
  { id: 6, chairDist: 6 },
];
const picked = pickRoomAvatars(crowd, 4);
check('no máximo 4 avatares na sala', picked.length === 4, `${picked.length}`);
check('ficam os mais perto da cadeira', JSON.stringify(picked) === JSON.stringify([2, 4, 3, 5]), picked.join(','));
check('menos gente que o teto: ficam todos', pickRoomAvatars(crowd.slice(0, 2), 4).length === 2);
check('sala vazia: nenhum', pickRoomAvatars([], 4).length === 0);

// --- Zona de exclusão da lente ------------------------------------------------
check('grudado na lente (0,4 m): semitransparente', inLensExclusion(0.4));
check('a 1 m da lente: ainda na zona', inLensExclusion(1));
check('a 1,5 m da lente: normal', !inLensExclusion(1.5));

// --- Reações do Josué: no máximo uma de cada tipo a cada ~20 s por jogador -------
const gate = new ReactionGate(20);
check('olhada para o jogador 7 passa', gate.tryReact('look', 7, 100));
check('outra olhada 5 s depois não passa', !gate.tryReact('look', 7, 105));
check('a olhada não gasta o aceno da mesma visita', gate.tryReact('wave', 7, 105));
check('segundo aceno 5 s depois não passa', !gate.tryReact('wave', 7, 110));
check('outro jogador não é bloqueado', gate.tryReact('wave', 8, 110));
check('jogador 7 acena de novo aos 20 s do aceno', gate.tryReact('wave', 7, 125));
check('e volta a bloquear em seguida', !gate.tryReact('wave', 7, 126));

// --- Quem saiu da área expira ---------------------------------------------------
check('visto há 2 s: ainda vale', !isStale(102, 100, 3));
check('visto há 3 s: no limite, ainda vale', !isStale(103, 100, 3));
check('visto há 4 s: expirou', isStale(104, 100, 3));

// --- Travamento da página não conta como ausência --------------------------------
check('quadro normal (0,03 s): nada perdoado', stallShift(0.03) === 0);
check('quadro de 1 s: nada perdoado', stallShift(1) === 0);
check('travamento de 5 s: perdoa 4,5 s', near(stallShift(5), 4.5));

// --- Giro de quem está a pé -------------------------------------------------------
check('identidade olha para +Z (yaw 0)', near(yawFromQuaternion({ qx: 0, qy: 0, qz: 0, qw: 1 }), 0));
const s = Math.SQRT1_2;
check('giro de 90° em Y (yaw π/2)', near(yawFromQuaternion({ qx: 0, qy: s, qz: 0, qw: s }), Math.PI / 2, 1e-5));
check('giro de 180° em Y (yaw π ou −π)', near(Math.abs(yawFromQuaternion({ qx: 0, qy: 1, qz: 0, qw: 0 })), Math.PI, 1e-5));

// --- Altura plana dos carros pela janela ---------------------------------------------
check('carro na cidade plana fica sobre o chão (y fixo positivo)', FLAT_CAR_Y > 0 && FLAT_CAR_Y < 1.5, `${FLAT_CAR_Y}`);

console.log(failures ? `\n${failures} falha(s)` : '\nTodos os casos passaram.');
process.exit(failures ? 1 : 0);
