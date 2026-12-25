// Personagem do jogo: carrega uma única vez o esqueleto com os clips (.glb sem malha) e veste nele o corpo
// "cabeçudo" gerado em código (cabecudo.ts). O template sai em metros, com os pés em y=0 e olhando para +Z.
// Cada Avatar clona este template; dress() troca quem é a pessoa (mesmo esqueleto, outra malha).
import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { Config } from '../config';
import { ELENCO, type Persona } from '../data/elenco';
import { createWardrobe, personaMaterial, remodelSkeleton } from './cabecudo';

const BODY = 'corpo';

export interface CharacterAsset {
  /** Modelo pronto, vestido de Josué; não adicionar à cena diretamente (use SkeletonUtils.clone). */
  readonly template: THREE.Object3D;
  readonly clips: readonly THREE.AnimationClip[];
  /** Transforma um clone do template em outra pessoa (malha em cache: pode chamar a qualquer hora). */
  dress(body: THREE.Object3D, persona: Persona): void;
}

export async function loadCharacterAsset(
  assets: Assets,
  cfg: Config,
  onProgress?: (fraction: number) => void,
  url = cfg.character.url,
): Promise<CharacterAsset> {
  const gltf = await assets.loadGLTF(url, onProgress);
  const model = gltf.scene;
  model.rotation.y = cfg.character.yawOffset;
  const clips = remodelSkeleton(model, gltf.animations);

  const bones: THREE.Bone[] = [];
  model.traverse((o) => {
    if (o instanceof THREE.Bone) bones.push(o);
  });
  const wardrobe = createWardrobe(bones);

  // Wrapper: origem = pés; o mixer de cada clone usa este grupo como raiz.
  const template = new THREE.Group();
  template.name = 'character';
  template.add(model);
  template.updateMatrixWorld(true);

  const mesh = new THREE.SkinnedMesh(wardrobe(ELENCO.josue), personaMaterial);
  mesh.name = BODY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // A caixa de uma malha com esqueleto é a da pose de repouso; evita sumir em poses extremas.
  mesh.frustumCulled = false;
  template.add(mesh);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());

  console.info(`[character] ${url}: ${bones.length} ossos; clips: ${clips.map((a) => a.name).join(', ')}`);
  return {
    template,
    clips,
    dress(body, persona) {
      const target = body.getObjectByName(BODY);
      if (target instanceof THREE.SkinnedMesh) target.geometry = wardrobe(persona);
    },
  };
}
