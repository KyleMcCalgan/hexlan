import * as THREE from 'three';
import { EARTH, ROCK, SAND, SEA } from './palette';

export interface Environment {
  group: THREE.Group;
  /** Advances the water animation. `t` is seconds. */
  update(t: number): void;
}

const WAVE_SEGMENTS = 48;

/** Island base (rock skirt, earth, sand rim) plus an animated ocean. */
export function createIslandEnvironment(boardRadius: number): Environment {
  const group = new THREE.Group();
  group.name = 'island-environment';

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

  const seaGeometry = new THREE.PlaneGeometry(90, 90, WAVE_SEGMENTS, WAVE_SEGMENTS);
  seaGeometry.rotateX(-Math.PI / 2);
  const base = seaGeometry.attributes.position?.array.slice() as Float32Array | undefined;
  const sea = new THREE.Mesh(
    seaGeometry,
    new THREE.MeshStandardMaterial({
      color: SEA.shallow,
      flatShading: true,
      roughness: 0.35,
      metalness: 0.05,
      transparent: true,
      opacity: 0.94,
    }),
  );
  sea.position.y = -0.25;
  sea.receiveShadow = true;
  group.add(sea);

  // A few rocks and a sandbank so the sea around the island is not empty.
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

  return {
    group,
    update(t: number) {
      const attribute = seaGeometry.attributes.position;
      if (!attribute || !base) return;
      const pos = attribute.array as Float32Array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = base[i] ?? 0;
        const z = base[i + 2] ?? 0;
        pos[i + 1] = Math.sin(x * 0.35 + t * 0.9) * 0.07 + Math.cos(z * 0.3 + t * 0.7) * 0.06;
      }
      attribute.needsUpdate = true;
      seaGeometry.computeVertexNormals();
    },
  };
}
