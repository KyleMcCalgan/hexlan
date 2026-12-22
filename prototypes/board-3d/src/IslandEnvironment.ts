import * as THREE from 'three';
import { enableShadows, loadModel } from '../../../src/board3d/assets';
import { EARTH, GREYBOX_SEA_LEVEL, ROCK, SAND, SEA, SEA_LEVEL } from '../../../src/board3d/palette';

export interface Environment {
  group: THREE.Group;
  /** Advances the water animation. `t` is seconds. */
  update(t: number): void;
  /** Which parts came from models: 'island', 'rocks'. Empty when the greybox is used. */
  models: string[];
}

const SEA_SEGMENTS = 64;

/** Sea: a flat-shaded plane whose waves run on the GPU (no per-frame JavaScript over vertices). Waves are
 * calm near the island so the foam ring stays clean, and the colour deepens with distance. */
function createSea(
  level: number,
  calmFrom: number,
): { mesh: THREE.Mesh; update: (t: number) => void } {
  const geometry = new THREE.PlaneGeometry(140, 140, SEA_SEGMENTS, SEA_SEGMENTS);
  geometry.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uShallow: { value: new THREE.Color(SEA.shallow) },
    uDeep: { value: new THREE.Color(SEA.deep) },
    uCalm: { value: calmFrom },
  };
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    flatShading: true,
    roughness: 0.32,
    metalness: 0.0,
    // Opaque on purpose: a translucent sea made the island's underside ghost through the water.
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;\nuniform float uCalm;\nvarying vec2 vSeaXZ;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSeaXZ = transformed.xz;
        float calm = smoothstep(uCalm, uCalm + 4.0, length(transformed.xz));
        transformed.y += (sin(transformed.x * 0.45 + uTime * 0.9) * 0.07 + cos(transformed.z * 0.38 + uTime * 0.7) * 0.06) * calm;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uShallow;\nuniform vec3 uDeep;\nuniform float uCalm;\nvarying vec2 vSeaXZ;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float depthMix = smoothstep(uCalm - 0.5, uCalm + 12.0, length(vSeaXZ));
        diffuseColor.rgb = mix(uShallow, uDeep, depthMix);`,
      );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = level;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return {
    mesh,
    update(t: number) {
      uniforms.uTime.value = t;
    },
  };
}

/** Rock placement around the island: model name, polar position (radius, angle in degrees), scale. */
const ROCK_SPOTS: Array<['rock_a' | 'rock_b' | 'rock_c', number, number, number]> = [
  ['rock_a', 8.6, 205, 1.0],
  ['rock_a', 9.4, 38, 0.8],
  ['rock_b', 7.9, 128, 1.0],
  ['rock_b', 8.8, 300, 0.85],
  ['rock_c', 7.6, 75, 1.0],
  ['rock_c', 8.2, 250, 1.1],
  ['rock_c', 9.8, 165, 0.9],
];

function greyboxIsland(boardRadius: number, group: THREE.Group): void {
  const layers: Array<[number, number, number, number]> = [
    // radius multiplier, height, y centre, colour
    [1.16, 0.55, 0.28, SAND],
    [1.12, 0.9, -0.2, EARTH],
    [0.98, 1.1, -1.1, ROCK],
    [0.82, 0.9, -1.95, ROCK],
  ];
  for (const [mul, height, y, colour] of layers) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(boardRadius * mul, boardRadius * (mul - 0.06), height, 6, 1),
      new THREE.MeshStandardMaterial({ color: colour, flatShading: true, roughness: 0.95 }),
    );
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  const rockMaterial = new THREE.MeshStandardMaterial({ color: ROCK, flatShading: true });
  const spots: Array<[number, number, number]> = [
    [boardRadius * 1.5, boardRadius * 0.4, 0.5],
    [-boardRadius * 1.45, -boardRadius * 0.55, 0.7],
    [boardRadius * 0.2, boardRadius * 1.6, 0.4],
    [-boardRadius * 0.6, -boardRadius * 1.55, 0.6],
  ];
  for (const [x, z, s] of spots) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMaterial);
    rock.position.set(x, -0.1, z);
    rock.castShadow = true;
    group.add(rock);
  }
}

/** The island and its ocean. Uses `assets/environment/island.glb` (and rock_a/b/c.glb) when present, otherwise
 * stacked hexagon slabs. Resolves once loading is done. */
export async function createIslandEnvironment(
  boardRadius: number,
  baseUrl: string,
): Promise<Environment> {
  const group = new THREE.Group();
  group.name = 'island-environment';
  const models: string[] = [];
  const foamMaterials: THREE.Material[] = [];

  const island = await loadModel(`${baseUrl}assets/environment/island.glb`);
  let level = GREYBOX_SEA_LEVEL;
  if (island) {
    level = SEA_LEVEL;
    models.push('island');
    island.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const material = m.material as THREE.Material;
      if (m.name === 'Island_Foam') {
        // Foam is a translucent band on the water; its opacity breathes a little (see update).
        material.transparent = true;
        material.depthWrite = false;
        m.renderOrder = 2;
        m.castShadow = m.receiveShadow = false;
        foamMaterials.push(material);
      } else {
        m.castShadow = m.receiveShadow = true;
      }
    });
    group.add(island);

    const rocks = await Promise.all(
      (['rock_a', 'rock_b', 'rock_c'] as const).map(
        async (name) =>
          [name, await loadModel(`${baseUrl}assets/environment/${name}.glb`)] as const,
      ),
    );
    const available = new Map(rocks);
    for (const [name, radius, degrees, scale] of ROCK_SPOTS) {
      const source = available.get(name);
      if (!source) continue;
      const rock = source.clone(true);
      enableShadows(rock);
      const a = (degrees * Math.PI) / 180;
      rock.position.set(Math.cos(a) * radius, level, Math.sin(a) * radius);
      rock.rotation.y = a * 3;
      rock.scale.setScalar(scale);
      group.add(rock);
      if (!models.includes('rocks')) models.push('rocks');
    }
  } else {
    greyboxIsland(boardRadius, group);
  }

  const sea = createSea(level, island ? 5.2 : 3);
  group.add(sea.mesh);

  return {
    group,
    models,
    update(t: number) {
      sea.update(t);
      for (const m of foamMaterials) m.opacity = 0.5 + 0.1 * Math.sin(t * 1.3);
    },
  };
}
