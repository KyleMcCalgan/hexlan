import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BoardTile, Terrain } from './layout';
import { EARTH, TERRAIN_COLOUR } from './palette';

export const TILE_BASE_HEIGHT = 0.5;
export const TILE_TOP_HEIGHT = 0.16;
export const TILE_HEIGHT = TILE_BASE_HEIGHT + TILE_TOP_HEIGHT;

const TERRAINS: Terrain[] = ['timber', 'fleece', 'grain', 'clay', 'stone', 'barren'];

// Hexagonal prism with a vertex pointing along +z (pointy-top when viewed from above).
const hexPrism = (radius: number, height: number) =>
  new THREE.CylinderGeometry(radius, radius * 0.97, height, 6, 1);

const earthMaterial = new THREE.MeshStandardMaterial({ color: EARTH, flatShading: true });
const materialCache = new Map<number, THREE.MeshStandardMaterial>();
function flat(colour: number): THREE.MeshStandardMaterial {
  let m = materialCache.get(colour);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: colour, flatShading: true, roughness: 0.85 });
    materialCache.set(colour, m);
  }
  return m;
}

/** Deterministic pseudo-random in [0, 1) so decorations do not move between reloads. */
function rand(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function mesh(geometry: THREE.BufferGeometry, colour: number, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geometry, flat(colour));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

/** Greybox decoration for one terrain. Replaced by Blender GLBs (see the README TODO list). */
function greyboxDecor(terrain: Terrain, seed: number): THREE.Group {
  const { accent, top } = TERRAIN_COLOUR[terrain];
  const g = new THREE.Group();
  // Decorations sit on a ring around the centre, where the number token goes, so they never overlap it.
  const ringRadius = 0.64;
  const spots = Array.from({ length: 5 }, (_, i) => {
    const angle = (i * 72 + 18 + rand(seed) * 20) * (Math.PI / 180);
    return [Math.cos(angle) * ringRadius, Math.sin(angle) * ringRadius] as const;
  });
  spots.forEach(([sx, sz], i) => {
    const r = rand(seed * 7 + i);
    const x = sx;
    const z = sz;
    switch (terrain) {
      case 'timber':
        g.add(mesh(new THREE.ConeGeometry(0.2 + r * 0.06, 0.5 + r * 0.25, 6), accent, x, 0.3, z));
        break;
      case 'fleece':
        g.add(mesh(new THREE.SphereGeometry(0.14 + r * 0.03, 8, 6), accent, x, 0.14, z));
        break;
      case 'grain':
        g.add(mesh(new THREE.BoxGeometry(0.1, 0.34 + r * 0.1, 0.1), accent, x, 0.17, z));
        break;
      case 'clay':
        g.add(mesh(new THREE.BoxGeometry(0.34, 0.16 + r * 0.08, 0.2), accent, x, 0.1, z));
        break;
      case 'stone':
        g.add(mesh(new THREE.DodecahedronGeometry(0.2 + r * 0.1, 0), accent, x, 0.2, z));
        break;
      case 'barren':
        if (i < 3) g.add(mesh(new THREE.ConeGeometry(0.28, 0.12, 6), accent, x, 0.06, z));
        break;
    }
  });
  if (terrain === 'barren') {
    // A single standing stone, so the empty tile still reads as a place and not a gap.
    g.add(mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), top, 0, 0.25, 0));
  }
  return g;
}

/**
 * Builds one tile from a terrain GLB when one exists, otherwise a greybox. The renderer only ever
 * sees BoardTile data, never game state.
 */
export class TerrainRenderer {
  private readonly models = new Map<Terrain, THREE.Object3D>();
  private readonly loader = new GLTFLoader();

  constructor(private readonly size: number) {}

  /** Tries to load `assets/terrain/<terrain>.glb` for each terrain. Missing files are fine. */
  async loadModels(baseUrl: string): Promise<Terrain[]> {
    const loaded: Terrain[] = [];
    await Promise.all(
      TERRAINS.map(async (terrain) => {
        try {
          const gltf = await this.loader.loadAsync(`${baseUrl}assets/terrain/${terrain}.glb`);
          gltf.scene.traverse((o) => {
            if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
          });
          this.models.set(terrain, gltf.scene);
          loaded.push(terrain);
        } catch {
          // No model yet: the greybox is used.
        }
      }),
    );
    return loaded;
  }

  build(tile: BoardTile): THREE.Group {
    const group = new THREE.Group();
    group.name = `tile-${tile.terrain}`;
    const model = this.models.get(tile.terrain);
    if (model) {
      group.add(model.clone(true));
      return group;
    }
    const base = new THREE.Mesh(hexPrism(this.size, TILE_BASE_HEIGHT), earthMaterial);
    base.position.y = TILE_BASE_HEIGHT / 2;
    base.castShadow = base.receiveShadow = true;
    const top = new THREE.Mesh(
      hexPrism(this.size * 0.96, TILE_TOP_HEIGHT),
      flat(TERRAIN_COLOUR[tile.terrain].top),
    );
    top.position.y = TILE_BASE_HEIGHT + TILE_TOP_HEIGHT / 2;
    top.receiveShadow = true;
    const decor = greyboxDecor(tile.terrain, tile.q * 31 + tile.r * 17);
    decor.position.y = TILE_HEIGHT;
    group.add(base, top, decor);
    return group;
  }
}
