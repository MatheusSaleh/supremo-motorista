// Geometria simples de um carro (caixas fundidas, tons por vértice): a mesma silhueta dos carros
// estacionados e do tráfego ambiente — carroceria clara, cabine e rodas escuras, faixa clara dos
// faróis. Uma só geometria para desenhar muitos carros com uma draw call (InstancedMesh), sem baixar
// modelo nenhum. Vive aqui, sem física, para a vitrine (src/vitrine) usar sem puxar o Rapier.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Origem no centro do carro; sobre o chão (y = 0) ela vai em y ≈ 0,75 (as "rodas" tocam o asfalto). */
export function simpleCarGeometry(): THREE.BufferGeometry {
  const part = (geo: THREE.BufferGeometry, shade: number) => {
    const g = geo.toNonIndexed();
    const n = (g.attributes.position as THREE.BufferAttribute).count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(shade), 3));
    g.deleteAttribute('uv');
    return g;
  };
  return mergeGeometries([
    part(new THREE.BoxGeometry(1.8, 0.8, 4.3), 1),
    part(new THREE.BoxGeometry(1.6, 0.6, 2.2).translate(0, 0.7, -0.2), 0.16),
    part(new THREE.BoxGeometry(1.9, 0.5, 0.6).translate(0, -0.45, 1.35), 0.06),
    part(new THREE.BoxGeometry(1.9, 0.5, 0.6).translate(0, -0.45, -1.35), 0.06),
    part(new THREE.BoxGeometry(1.5, 0.18, 0.05).translate(0, 0.1, 2.16), 1.4), // faróis (claros)
  ]);
}
