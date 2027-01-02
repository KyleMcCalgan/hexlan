import * as THREE from 'three';
import { enableShadows, loadModel, type ModelUrl } from './assets';
import { fogTile } from './FogTile';
import { goldTile } from './GoldTile';
import { groundPattern } from './GroundPattern';
import { hexToWorld, type BoardTile, type Terrain } from './layout';
import { EARTH, TERRAIN_COLOUR } from './palette';

export const TILE_BASE_HEIGHT = 0.5;
export const TILE_TOP_HEIGHT = 0.16;
/** Height of a tile's flat centre; the number token sits on it. Matches PLATEAU in scripts/blender/lib.py. */
export const TILE_HEIGHT = TILE_BASE_HEIGHT + TILE_TOP_HEIGHT;
/** Height of the water: what of a tile lies below is cut off, which leaves slabs. Ships float here. */
export const WATER = TILE_HEIGHT - 0.27;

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

/** Greybox decoration for one terrain: the fallback when no GLB is available. */
function greyboxDecor(terrain: Terrain, seed: number): THREE.Group {
  const { accent, top } = TERRAIN_COLOUR[terrain];
  const g = new THREE.Group();
  // Decorations sit on a ring around the centre, where the number token goes, so they never overlap it.
  const ringRadius = 0.64;
  const spots = Array.from({ length: 5 }, (_, i) => {
    const angle = (i * 72 + 18 + rand(seed) * 20) * (Math.PI / 180);
    return [Math.cos(angle) * ringRadius, Math.sin(angle) * ringRadius] as const;
  });
  spots.forEach(([x, z], i) => {
    const r = rand(seed * 7 + i);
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
    g.add(mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), top, 0.4, 0.25, -0.3));
  }
  return g;
}

/** A turn of -60, 0 or +60 degrees, chosen from the tile's position. Models keep their tall side at the
 * back, so only small turns are used: it varies repeated terrains without bringing a tall form to the
 * camera side, where it would hide the number token. */
export function tileYaw(tile: { q: number; r: number }): number {
  const k = Math.floor(rand(tile.q * 31 + tile.r * 17 + 3) * 3) - 1;
  return (k * Math.PI) / 3;
}

/**
 * Builds the tiles. Terrains with a GLB are drawn as InstancedMeshes (one draw call per mesh of the model
 * per terrain, not per tile); terrains without one fall back to a greybox. The renderer only ever sees
 * BoardTile data, never game state.
 */
export class TerrainRenderer {
  private readonly models = new Map<Terrain, THREE.Object3D>();

  /** `patterns` paints the ground of the pilot tiles; the shipped tiles have a different ground height. */
  constructor(
    private readonly size: number,
    private readonly patterns = false,
  ) {}

  /** Tries to load `terrain/<terrain>.glb` for each terrain. Missing files are fine. */
  async loadModels(url: ModelUrl): Promise<Terrain[]> {
    const loaded: Terrain[] = [];
    const fog = fogTile(TILE_HEIGHT);
    enableShadows(fog);
    this.models.set('fog', fog);
    await Promise.all(
      TERRAINS.map(async (terrain) => {
        const scene = await loadModel(url(`terrain/${terrain}.glb`));
        if (scene) {
          enableShadows(scene);
          scene.updateMatrixWorld(true);
          this.models.set(terrain, scene);
          loaded.push(terrain);
        }
      }),
    );
    return loaded;
  }

  buildBoard(tiles: BoardTile[]): THREE.Group {
    const board = new THREE.Group();
    board.name = 'tiles';
    const byTerrain = new Map<Terrain, BoardTile[]>();
    for (const tile of tiles) {
      const list = byTerrain.get(tile.terrain) ?? [];
      list.push(tile);
      byTerrain.set(tile.terrain, list);
    }
    const place = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const at = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    for (const [terrain, list] of byTerrain) {
      const model = terrain === 'gold' ? goldTile() : this.models.get(terrain);
      if (!model) {
        for (const tile of list) {
          const p = hexToWorld(tile, this.size);
          const g = this.buildGreybox(tile);
          g.position.set(p.x, 0, p.z);
          board.add(g);
        }
        continue;
      }
      const pattern = this.patterns && terrain !== 'fog' ? groundPattern(terrain) : null;
      const add = (o: THREE.Object3D, cast: boolean) => {
        if (!(o instanceof THREE.Mesh)) return;
        const source = o as THREE.Mesh;
        const instanced = new THREE.InstancedMesh(source.geometry, source.material, list.length);
        instanced.name = `${terrain}/${source.name}`;
        list.forEach((tile, i) => {
          const p = hexToWorld(tile, this.size);
          turn.setFromAxisAngle(up, tileYaw(tile));
          place.compose(at.set(p.x, 0, p.z), turn, one).multiply(source.matrixWorld);
          instanced.setMatrixAt(i, place);
        });
        instanced.instanceMatrix.needsUpdate = true;
        instanced.castShadow = cast;
        instanced.receiveShadow = true;
        board.add(instanced);
      };
      model.traverse((o) => {
        add(o, true);
      });
      if (pattern) add(pattern, false);
    }
    return board;
  }

  private buildGreybox(tile: BoardTile): THREE.Group {
    const group = new THREE.Group();
    group.name = `tile-${tile.terrain}`;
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
