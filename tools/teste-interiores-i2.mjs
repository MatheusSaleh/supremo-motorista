// Teste da planta modular dos andares de bolso (interiores I2, #28): lógica pura de
// src/world/interiors/floorPlan.ts. Node 24+ roda o TypeScript direto.
//
//   node tools/teste-interiores-i2.mjs
//
// Cobre: determinismo por seed, seeds diferentes geram andares diferentes, grade de 4 m,
// salas dos dois lados do corredor sem sobreposição, portas no corredor, sala principal
// no fundo e plaquetas únicas por andar.
import { MODULE, planFloor, planSignature } from '../src/world/interiors/floorPlan.ts';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

for (const kind of ['reparticao', 'gabinete', 'banco']) {
  const a = planFloor(2801, kind, 2);
  const again = planFloor(2801, kind, 2);
  const other = planFloor(2802, kind, 2);
  check(`${kind}: mesma seed, mesmo andar`, planSignature(a) === planSignature(again));
  check(`${kind}: seed vizinha muda o andar`, planSignature(a) !== planSignature(other));
  check(`${kind}: 6 a 8 salas`, a.rooms.length >= 6 && a.rooms.length <= 8, `${a.rooms.length}`);
  check(
    `${kind}: tudo alinhado à grade de ${MODULE} m`,
    [a.hall, a.corridor, ...a.rooms.map((r) => r.rect)].every((r) =>
      [r.minX, r.maxX, r.minZ, r.maxZ].every((v) => Number.isInteger(v / (MODULE / 2))),
    ),
  );
  check(
    `${kind}: corredor tem um módulo de largura`,
    a.corridor.maxX - a.corridor.minX === MODULE,
  );
  check(
    `${kind}: salas não se sobrepõem nem invadem o corredor`,
    a.rooms.every(
      (r, i) =>
        (r.side < 0 ? r.rect.maxX <= a.corridor.minX : r.rect.minX >= a.corridor.maxX) &&
        a.rooms.every((o, j) => i === j || r.rect.minZ >= o.rect.maxZ || r.rect.maxZ <= o.rect.minZ || r.rect.minX >= o.rect.maxX || r.rect.maxX <= o.rect.minX),
    ),
  );
  check(
    `${kind}: portas caem dentro da parede de cada sala`,
    a.rooms.every((r) => r.doorAt > r.rect.minZ && r.doorAt < r.rect.maxZ),
  );
  const mains = a.rooms.filter((r) => r.main);
  check(`${kind}: uma sala principal, gabinete no fundo`, mains.length === 1 && mains[0].type === 'gabinete' && mains[0].rect.minZ === a.corridor.minZ);
  const plates = new Set(a.rooms.map((r) => r.plate));
  check(`${kind}: plaquetas únicas do andar`, plates.size === a.rooms.length && a.rooms.every((r) => r.plate >= 200 && r.plate < 300));
  check(`${kind}: elevador no saguão do fundo`, a.elevator.z === a.hall.maxZ && a.spawn.z < a.elevator.z);
}

const third = planFloor(2801, 'reparticao', 3);
check('3º andar: plaquetas na casa dos 300', third.rooms.every((r) => r.plate >= 300 && r.plate < 400));

console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
