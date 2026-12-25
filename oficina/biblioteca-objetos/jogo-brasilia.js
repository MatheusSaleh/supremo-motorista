// O JOGO COMO PALCO (24/12/2026) — a cidade, os prédios por dentro, os carros e o elenco do Supremo Motorista dentro das cenas da oficina.
// Tudo o que a oficina faz continua valendo em cima deste palco: o boneco e as reações, as peças, os bichos, a câmera enquadrar(), a luz, a
// legenda, os letreiros, os sons, a conferência e o MP4. O pacote do jogo é o jogo/jogo.js: mudou a cidade ou um carro no jogo? npm run oficina:jogo.
//
//   import { montarBrasilia, montarInterior, carroDoJogo, atorDoJogo, bonecoDoElenco, LUGARES } from "../../biblioteca-objetos/jogo-brasilia.js";
//   const S = {}; montarBrasilia(mundo, S, { lugar: "esplanada" });        // o lugar vira a origem da cena: a obra em [0, 0, -3], a frente em +Z
//     { piso: false }   sem o piso de concreto de 8 × 6 m        { postes: false }   sem os 2 postes de luz quente ao lado da obra
//     S.jogo.chao       a altura do chão em (x, z): chaoDaCena(S.jogo.chao)
//   montarInterior(mundo, S, { andar: "reparticao-2", sala: "protocolo" })  // por dentro dos prédios: INTERIORES diz os andares e as salas
//   const carro = carroDoJogo("fusao");  cena.add(carro);                   // FROTA: sw4, corolinha, fusao, equinocio, lexo
//     percorrer(carro, [[-14, 6], [0, 6], [9, 3]], t, { de: 2, ate: 5 })    // anda pelo caminho no tempo do vídeo: vira, gira a roda e segue o chão
//     carro.userData.luzes(freio, re) · .amassar(x, z, forca) · .consertar() · .sujar(0…1) · .pintar("#a02020") · .bancos.motorista
//   const J = await atorDoJogo("josue");  cena.add(J.raiz);                 // o personagem realista do jogo (6 ações: idle walk run wave sit jump)
//     J.atuar(t, [{ t: 0, action: "walk", at: [-3, 0, 1], to: [0, 0, 1] }, { t: 2, action: "wave", at: [0, 0, 1], yaw: 0 }], { falando: true })
//     J.noBanco(t, carro, "motorista" | "atras")
//   caberNoCarro(B, carro)   // boneco da oficina sentado no carro: logo depois do colocar(). Sem isto a cabeça fura o teto
//   const B = await bonecoDoElenco("caixeta");  cena.add(B.raiz);           // o mesmo personagem no boneco da oficina: 25 rostos e todas as ações
import * as THREE from "three";
import { criarPalco, criarInterior, criarCarro, criarAtor, LUGARES, INTERIORES, FROTA, ELENCO } from "../jogo/jogo.js";
import { solido, semSolido } from "../motor-3d/solidos.js";
import { MATERIAIS, postePublico } from "../motor-3d/materiais.js";
import { chaoDaCamera } from "../motor-3d/camera.js";
import { alturaDoChao, chaoDaCena } from "../motor-3d/movimento.js";
import { ambienteLivre } from "../motor-3d/ambiente.js";
import { criarBoneco2 } from "../motor-3d/boneco2.js";
import { paraConfig } from "../motor-3d/personagem.js";
import { grupo } from "../motor-3d/base.js";
export { LUGARES, INTERIORES, FROTA, ELENCO };

const acharCena = (o) => { while (o && o.parent) o = o.parent; return o && o.isScene ? o : null; };
// a cidade passa de 1 km: o Estúdio lê cena.userData.alcance e estica a vista da câmera; o céu do kit (nuvens a 150 m) vai pra trás dos prédios
export const ALCANCE = 1600, NEBLINA = { perto: 90, longe: 1500 };
function abrirOHorizonte(mundo) { const cena = acharCena(mundo); if (!cena) return;
  cena.userData.alcance = ALCANCE; globalThis.__neblinaDoAmbiente = NEBLINA;
  if (cena.fog && cena.fog.isFog) { cena.fog.near = NEBLINA.perto; cena.fog.far = NEBLINA.longe; }
  const ceuLonge = () => { const c = cena.getObjectByName("ceu-do-kit"); if (c && c.scale.x === 1) c.scale.setScalar(7); };   // o domo segue a câmera e não usa profundidade: crescer não muda ele
  const sinal = new THREE.Object3D(); sinal.name = "horizonte-do-jogo"; cena.add(sinal);
  const antes = cena.onBeforeRender; cena.onBeforeRender = function (...a) { ceuLonge(); antes.apply(this, a); }; }

function nomesDoKit(S) { S.vizinhos ||= []; S.janelas = []; S.postes = []; S.nuvens ||= grupo(); }

/** A cidade do jogo em volta da obra. Entrega em S os mesmos nomes do bairro (S.postes, S.janelas, S.focoNoturno), pra luz da cena funcionar igual. */
export function montarBrasilia(mundo, S = {}, { lugar = "esplanada", piso = true, postes = true, longe, perto } = {}) {
  const P = criarPalco(lugar, { longe, perto }); mundo.add(P.raiz); nomesDoKit(S);
  if (piso) { const p = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 6), MATERIAIS.concreto(8, 6)); p.position.set(0, -0.15, -3); p.receiveShadow = true; p.name = "piso-da-obra"; mundo.add(p); }
  // o chão que o boneco pisa: o piso da obra é plano (0); fora dele, o chão do jogo (gramado, calçada, pista)
  const chao = (x, z) => (piso && Math.abs(x) <= 4 && z <= 0 && z >= -6 ? 0 : P.alturaEm(x, z));
  if (postes) for (const [x, z, giro] of [[-5.2, 1.4, 0], [5.4, -6.8, Math.PI]]) { const p = postePublico(4.4); p.position.set(x, chao(x, z), z); p.rotation.y = giro; semSolido(p); mundo.add(p); S.postes.push(p); }
  chaoDaCena(chao); chaoDaCamera(chao);
  S.focoNoturno = (liga) => P.noite(!!liga);
  S.jogo = { ...P, chao, nome: P.lugar.nome };
  mundo.userData.ambienteProfundidade = { preset: "jogo", planos: 4 };   // a cidade inteira é o fundo: a conferência não cobra morro nem árvore
  abrirOHorizonte(mundo); return S; }

/** Um andar dos prédios do jogo, com a sala pedida na origem e a porta em +Z. Parede e forro entram no corte de cômodo da câmera do kit. */
export function montarInterior(mundo, S = {}, { andar = "reparticao-2", sala = "corredor" } = {}) {
  const I = criarInterior(andar, sala); mundo.add(I.raiz); nomesDoKit(S);
  for (const p of I.paredes) solido(p, "a parede", { parede: true });
  for (const p of I.tetos) solido(p, "o forro", { teto: true });
  for (const p of I.moveis) solido(p, "o móvel");
  const chao = () => 0; chaoDaCena(chao); chaoDaCamera(chao);
  S.focoNoturno = (liga) => I.noite(!!liga);
  S.jogo = { ...I, chao, nome: `${andar} · ${sala}`, alturaEm: chao };
  ambienteLivre(mundo, "dentro de um prédio do jogo"); return S; }

/** Carro da frota do jogo, sólido, com o chão em y = 0 e a frente em +Z. */
export function carroDoJogo(id = "fusao", { cor } = {}) { const C = criarCarro(id, cor), g = C.raiz; Object.assign(g.userData, C, { veiculo: true }); delete g.userData.raiz; return solido(g, "o carro"); }

/** Leva o carro pelo caminho no tempo do vídeo (mesmo t = mesmo quadro). `re: true` = de ré. Devolve quantos metros já andou. */
export function percorrer(carro, pontos, t, { de = 0, ate = de + 3, chao = null, suave = true, re = false } = {}) {
  let c = carro.userData._caminho; const chave = JSON.stringify(pontos);
  if (!c || c.chave !== chave) { const V = pontos.map(([x, z]) => new THREE.Vector3(x, 0, z)), curva = V.length > 2 ? new THREE.CatmullRomCurve3(V, false, "centripetal") : new THREE.LineCurve3(V[0], V[1]); c = carro.userData._caminho = { chave, curva, comp: curva.getLength() }; }
  let u = Math.min(1, Math.max(0, (t - de) / Math.max(1e-6, ate - de))); if (suave) u = u * u * (3 - 2 * u);
  const p = c.curva.getPointAt(u), d = c.curva.getTangentAt(u), f = c.curva.getTangentAt(Math.min(1, u + 1.5 / c.comp)), h = chao || alturaDoChao, sg = re ? -1 : 1;
  const rumo = Math.atan2(d.x * sg, d.z * sg), e = carro.userData.comprimento * 0.29, dx = Math.sin(rumo) * e, dz = Math.cos(rumo) * e;
  const yF = h(p.x + dx, p.z + dz), yT = h(p.x - dx, p.z - dz);
  let vira = Math.atan2(f.x * sg, f.z * sg) - rumo; vira = Math.atan2(Math.sin(vira), Math.cos(vira));
  carro.position.set(p.x, (yF + yT) / 2, p.z); carro.rotation.set(-Math.atan2(yF - yT, 2 * e), rumo, 0, "YXZ");
  carro.userData.rodas(c.comp * u * sg, Math.max(-0.55, Math.min(0.55, vira * 1.4))); return c.comp * u; }

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** O personagem do jogo (modelo realista). Marcas no contrato do Supremo Studio, em coordenadas da cena. */
export async function atorDoJogo(id = "josue") { const A = await criarAtor(id);
  A.atuar = (t, marcas, { falando = false, chao = null } = {}) => { A.avaliar(marcas, t, falando); const r = A.raiz; r.position.y += (chao || alturaDoChao)(r.position.x, r.position.z); return A; };
  A.noBanco = (t, carro, lugar = "motorista", { falando = false } = {}) => { A.avaliar([{ t: -9, action: "sit", at: [0, 0, 0] }], t, falando); carro.updateWorldMatrix(true, true);
    const b = carro.userData.bancos[lugar]; b.getWorldPosition(_p); b.getWorldQuaternion(_q); _e.setFromQuaternion(_q, "YXZ"); A.raiz.position.copy(_p); A.raiz.position.y += lugar === "motorista" ? 0.16 : 0.28; A.raiz.rotation.y = _e.y; return A; };   // as mesmas alturas do Supremo Studio
  return A; }

/** O elenco no boneco da oficina (config/elenco/<id>.json): rosto, gesto, IK de mão e todas as ações do motor. */
export async function bonecoDoElenco(id = "josue", extra = {}) { const url = new URL(`../config/elenco/${id}.json`, import.meta.url).href;
  const r = await fetch(url + "?v=" + Date.now()); if (!r.ok) throw new Error(`Não achei config/elenco/${id}.json. Tem: ${ELENCO.join(", ")}`);
  return bonecoDaCena(paraConfig({ ...(await r.json()), ...extra })); }
/** BONECO DENTRO DO CARRO: chame logo depois de sentar o boneco. A cabeça do elenco é grande: se ela passa do teto, o boneco inteiro encolhe em volta do quadril até caber
 *  (lá dentro ninguém nota). Mede o teto de verdade, uma vez por carro. Saiu do carro? b.raiz.scale.setScalar(1). */
export function caberNoCarro(b, carro, { folga = 0.05, minimo = 0.6 } = {}) { const hip = b.juntas.quadril, cab = b.rosto?.cab || b.juntas.cabeca, guarda = (b._noCarro ||= new Map()), v = new THREE.Vector3(), h = new THREE.Vector3();
  b.raiz.scale.setScalar(1); b.raiz.updateMatrixWorld(true); carro.updateMatrixWorld(true); hip.getWorldPosition(h);
  let k = guarda.get(carro); if (k === undefined) { const alto = new THREE.Box3(); cab.traverse((o) => { for (let p = o; p && p !== cab; p = p.parent) if (!p.visible) return; if (o.isMesh && o.geometry && !o.userData.semAO) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); alto.union(new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } });
    const c = alto.getCenter(new THREE.Vector3()), raio = new THREE.Raycaster(); let teto = Infinity; for (const [dx, dz] of [[0, 0], [0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]]) { raio.set(v.set(c.x + dx, h.y + 3, c.z + dz), new THREE.Vector3(0, -1, 0)); const q = raio.intersectObject(carro, true)[0]; if (q) teto = Math.min(teto, q.point.y); }
    k = isFinite(teto) && teto > h.y ? Math.min(1, Math.max(minimo, (teto - folga - h.y) / (alto.max.y - h.y))) : 1; guarda.set(carro, k); }
  if (k < 1) { b.raiz.scale.setScalar(k); b.raiz.updateMatrixWorld(true); hip.getWorldPosition(v); b.raiz.position.add(h.sub(v)); b.raiz.updateMatrixWorld(true); } return k; }

/** O boneco do config/personagem.json, de terno quando o personagem pede ("terno": true). */
export const bonecoDaCena = (cfg) => { const b = criarBoneco2(cfg); return cfg.terno ? vestirTerno(b) : b; };

/** Camisa branca, lapela e gravata pintadas numa película que segue a curva do peito (dobra e respira junto com o corpo). */
export function vestirTerno(b, { gravata = b.config.gravata || "#7a2030", camisa = "#f1efe8" } = {}) {
  const J = b.juntas, casca = J.peito.userData.casca || J.peito, fem = b.config.corpo === "feminino"; b.raiz.updateMatrixWorld(true);
  // a frente do tronco: a jaqueta é uma malha solta do corpo, então mede contra tudo que não é braço nem cabeça
  const fora = new Set(); for (const k of ["ombroE", "ombroD", "cabeca"]) J[k].traverse((o) => fora.add(o)); const malhas = []; b.raiz.traverse((o) => { if (o.isMesh && o.visible && !fora.has(o)) malhas.push(o); });
  const alto = 0.208, baixo = 0.02, meia = 0.062, NX = 16, NY = 22, raio = new THREE.Raycaster(), inv = casca.matrixWorld.clone().invert(), pos = [], uv = [], idx = [], o = new THREE.Vector3(), d = new THREE.Vector3(0, 0, -1).transformDirection(casca.matrixWorld);
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY, x = (u - 0.5) * 2 * meia, y = baixo + (alto - baixo) * v; raio.set(casca.localToWorld(o.set(x, y, 0.5)), d);
    const h = raio.intersectObjects(malhas, false)[0], z = h ? h.point.clone().applyMatrix4(inv).z : NaN; pos.push(x, y, z + 0.005); uv.push(u, v); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, q = [a, a + 1, a + NX + 1, a + NX + 2]; if (q.some((k) => Number.isNaN(pos[k * 3 + 2]))) continue; idx.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
  for (let k = 2; k < pos.length; k += 3) if (Number.isNaN(pos[k])) pos[k] = 0;
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 384; const c = cv.getContext("2d"), tri = (cor, ...p) => { c.fillStyle = cor; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const lapela = "#" + new THREE.Color(b.config.camisa).lerp(new THREE.Color("#ffffff"), 0.16).getHexString();
  tri(lapela, [14, 0], [242, 0], [214, 120], [128, 384], [42, 120]); tri(camisa, [52, 0], [204, 0], [128, 330]);
  if (!fem) { tri(gravata, [108, 34], [148, 34], [140, 66], [116, 66]); tri(gravata, [117, 66], [139, 66], [154, 236], [128, 300], [102, 236]); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, alphaTest: 0.5, roughness: 0.8 })); m.name = "terno"; m.userData.semAO = true; m.raycast = () => {}; casca.add(m); return b; }
