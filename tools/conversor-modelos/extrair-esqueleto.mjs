// Gera public/models/characters/esqueleto.glb: só os ossos e os clips de um personagem montado (sem malha, sem
// textura). É a base dos cabeçudos (src/player/cabecudo.ts), que têm a malha gerada em código.
// Uso: node tools/conversor-modelos/extrair-esqueleto.mjs <personagem.glb> <saida.glb>
import { readFileSync, writeFileSync } from 'node:fs';

const [entrada, saida] = process.argv.slice(2);
if (!entrada || !saida) throw new Error('uso: extrair-esqueleto.mjs <personagem.glb> <saida.glb>');
const buf = readFileSync(entrada);
const jsonLen = buf.readUInt32LE(12);
const src = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const bin = buf.subarray(20 + jsonLen + 8);
const TAM = { SCALAR: 1, VEC3: 3, VEC4: 4 };

// Só os ossos do padrão Mixamo e quem está acima deles (malhas e ossos auxiliares do original ficam de fora).
const pai = new Map();
src.nodes.forEach((n, i) => n.children?.forEach((c) => pai.set(c, i)));
const manter = new Set();
src.nodes.forEach((n, i) => {
  if (!/^mixamorig/.test(n.name ?? '')) return;
  for (let k = i; k !== undefined; k = pai.get(k)) manter.add(k);
});
const novo = new Map([...manter].sort((a, b) => a - b).map((velho, i) => [velho, i]));

const partes = [];
let bytes = 0;
const bufferViews = [];
const accessors = [];
const copiados = new Map();
function copiar(i) {
  if (copiados.has(i)) return copiados.get(i);
  const a = src.accessors[i];
  const v = src.bufferViews[a.bufferView];
  if (a.componentType !== 5126 || v.byteStride) throw new Error('trilha em formato inesperado');
  const de = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const parte = bin.subarray(de, de + a.count * TAM[a.type] * 4);
  bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: parte.length });
  partes.push(parte);
  bytes += parte.length;
  accessors.push({ bufferView: bufferViews.length - 1, componentType: 5126, count: a.count, type: a.type, ...(a.min ? { min: a.min, max: a.max } : {}) });
  copiados.set(i, accessors.length - 1);
  return accessors.length - 1;
}

const nodes = [...novo.keys()].map((i) => {
  const { name, translation, rotation, scale, matrix, children } = src.nodes[i];
  const filhos = children?.filter((c) => novo.has(c)).map((c) => novo.get(c));
  return { name, translation, rotation, scale, matrix, ...(filhos?.length ? { children: filhos } : {}) };
});
const animations = src.animations.map((a) => {
  const samplers = [];
  const channels = [];
  for (const c of a.channels) {
    if (!novo.has(c.target.node)) continue;
    const s = a.samplers[c.sampler];
    samplers.push({ input: copiar(s.input), output: copiar(s.output), interpolation: s.interpolation });
    channels.push({ sampler: samplers.length - 1, target: { node: novo.get(c.target.node), path: c.target.path } });
  }
  return { name: a.name, samplers, channels };
});
const ossos = [...novo].filter(([velho]) => /^mixamorig(?!.*rootJoint)/.test(src.nodes[velho].name)).map(([, i]) => i);
const doc = {
  asset: { version: '2.0', generator: 'supremo-motorista/extrair-esqueleto' },
  scene: 0,
  scenes: [{ nodes: src.scenes[src.scene ?? 0].nodes.filter((n) => novo.has(n)).map((n) => novo.get(n)) }],
  nodes,
  skins: [{ joints: ossos }],
  animations,
  accessors,
  bufferViews,
  buffers: [{ byteLength: bytes }],
};
const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
const json = pad(Buffer.from(JSON.stringify(doc)), 0x20);
const dados = pad(Buffer.concat(partes), 0);
const cab = Buffer.alloc(20);
cab.write('glTF', 0);
cab.writeUInt32LE(2, 4);
cab.writeUInt32LE(28 + json.length + dados.length, 8);
cab.writeUInt32LE(json.length, 12);
cab.write('JSON', 16);
const cabBin = Buffer.alloc(8);
cabBin.writeUInt32LE(dados.length, 0);
cabBin.writeUInt32LE(0x004e4942, 4);
writeFileSync(saida, Buffer.concat([cab, json, cabBin, dados]));
console.log(`${saida}: ${ossos.length} ossos, ${animations.map((a) => a.name).join(', ')}, ${Math.round((28 + json.length + dados.length) / 1024)} KB`);
