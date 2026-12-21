import * as THREE from 'three';
import { enableShadows, loadModel } from './assets';
import type { Harbour, Piece } from './layout';
import { cornerToWorld, hexToWorld } from './layout';
import { SEAT_COLOUR } from './palette';
import { TILE_HEIGHT } from './TerrainRenderer';

/** Height of a pier deck above the tile underside; a little below the island's grass (see environment.py). */
const DECK_HEIGHT = 0.34;
const PIER_LENGTH = 1.5;
/** Camps and towns are modelled at a natural size and drawn a little larger so they read on a phone. */
const PIECE_SCALE = 1.4;

const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7 });

type ModelName = 'camp' | 'town' | 'road' | 'pier' | 'lantern';
const FILES: Record<ModelName, string> = {
  camp: 'pieces/camp.glb',
  town: 'pieces/town.glb',
  road: 'pieces/road.glb',
  pier: 'harbour/pier.glb',
  lantern: 'harbour/lantern.glb',
};

/** Deterministic value in [0, 1) from a few numbers, so pieces keep their small variations between reloads. */
function hash(...v: number[]): number {
  const x = Math.sin(v.reduce((a, n, i) => a + n * (12.9898 + i * 7.233), 0)) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Builds pieces and harbours from `assets/pieces` and `assets/harbour` models, falling back to greybox
 * shapes for any that are missing. Everything of one kind and seat is one InstancedMesh per model mesh, so a
 * board with dozens of pieces still costs only a handful of draw calls.
 *
 * Seat colour: the model's `Seat_Colour` material is swapped for the seat's, and only the `Finial_<seat>`
 * shape is kept, so seats differ by shape as well as colour.
 */
export class PieceFactory {
  private readonly models = new Map<ModelName, THREE.Group>();
  private readonly seatMaterials = new Map<number, THREE.MeshStandardMaterial>();
  private readonly scratch = new THREE.Matrix4();

  async load(baseUrl: string): Promise<ModelName[]> {
    const names = Object.keys(FILES) as ModelName[];
    await Promise.all(
      names.map(async (name) => {
        const scene = await loadModel(`${baseUrl}assets/${FILES[name]}`);
        if (scene) {
          enableShadows(scene);
          scene.updateMatrixWorld(true);
          this.models.set(name, scene);
        }
      }),
    );
    return [...this.models.keys()];
  }

  private seatMaterial(seat: number): THREE.MeshStandardMaterial {
    let m = this.seatMaterials.get(seat);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: SEAT_COLOUR[seat] ?? 0x888888,
        roughness: 0.6,
        vertexColors: true,
      });
      m.name = `Seat_${String(seat)}`;
      this.seatMaterials.set(seat, m);
    }
    return m;
  }

  /** One InstancedMesh per mesh of the model, one instance per matrix. Returns false if the model is missing. */
  private addInstanced(parent: THREE.Group, name: ModelName, matrices: THREE.Matrix4[], seat: number): boolean {
    const model = this.models.get(name);
    if (!model || matrices.length === 0) return model !== undefined;
    model.traverse((o) => {
      const source = o as THREE.Mesh;
      if (!source.isMesh) return;
      if (source.name.startsWith('Finial_') && source.name !== `Finial_${String(seat)}`) return;
      const material =
        !Array.isArray(source.material) && source.material.name === 'Seat_Colour'
          ? this.seatMaterial(seat)
          : source.material;
      const instanced = new THREE.InstancedMesh(source.geometry, material, matrices.length);
      instanced.name = `${name}-${String(seat)}/${source.name}`;
      matrices.forEach((m, i) => instanced.setMatrixAt(i, this.scratch.copy(m).multiply(source.matrixWorld)));
      instanced.instanceMatrix.needsUpdate = true;
      instanced.castShadow = instanced.receiveShadow = true;
      parent.add(instanced);
    });
    return true;
  }

  build(pieces: Piece[], harbours: Harbour[], size: number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'pieces';
    const up = new THREE.Vector3(0, 1, 0);

    // Group camps, towns and roads by kind and seat.
    const groups = new Map<string, { kind: Piece['kind']; seat: number; matrices: THREE.Matrix4[] }>();
    for (const piece of pieces) {
      const key = `${piece.kind}:${String(piece.seat)}`;
      let entry = groups.get(key);
      if (!entry) {
        entry = { kind: piece.kind, seat: piece.seat, matrices: [] };
        groups.set(key, entry);
      }
      const matrix = new THREE.Matrix4();
      if (piece.kind === 'road') {
        const a = cornerToWorld(piece.hex, piece.corner, size);
        const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
        const length = Math.hypot(b.x - a.x, b.z - a.z) * 0.62;
        matrix.compose(
          new THREE.Vector3((a.x + b.x) / 2, TILE_HEIGHT, (a.z + b.z) / 2),
          new THREE.Quaternion().setFromAxisAngle(up, -Math.atan2(b.z - a.z, b.x - a.x)),
          new THREE.Vector3(length, 1, 1.25),
        );
      } else {
        const at = cornerToWorld(piece.hex, piece.corner, size);
        const jitter = (hash(piece.hex.q, piece.hex.r, piece.corner, piece.seat) - 0.5) * 0.5;
        // The camp's door is on +X and the town's door on +Z: both are turned to roughly face the camera.
        const yaw = (piece.kind === 'camp' ? -Math.PI / 2 : 0) + jitter;
        matrix.compose(
          new THREE.Vector3(at.x, TILE_HEIGHT, at.z),
          new THREE.Quaternion().setFromAxisAngle(up, yaw),
          new THREE.Vector3(PIECE_SCALE, PIECE_SCALE, PIECE_SCALE),
        );
      }
      entry.matrices.push(matrix);
    }
    for (const { kind, seat, matrices } of groups.values()) {
      if (!this.addInstanced(group, kind, matrices, seat)) {
        // No model for this kind: draw the greybox shapes instead.
        for (const piece of pieces.filter((p) => p.kind === kind && p.seat === seat)) group.add(this.greybox(piece, size));
      }
    }
    this.buildHarbours(group, harbours, size);
    return group;
  }

  /** Piers running out to sea from the edge, with one lantern per trade step (2 or 3 lanterns). */
  private buildHarbours(group: THREE.Group, harbours: Harbour[], size: number): void {
    if (!this.models.has('pier') || !this.models.has('lantern')) {
      for (const harbour of harbours) group.add(this.greyHarbour(harbour, size));
      return;
    }
    const up = new THREE.Vector3(0, 1, 0);
    const piers: THREE.Matrix4[] = [];
    const lanterns: THREE.Matrix4[] = [];
    for (const harbour of harbours) {
      const c = hexToWorld(harbour.hex, size);
      // Edge e faces direction angle (-60 + 60 * e) degrees from +x (edge 0 = NE).
      const angle = ((-60 + 60 * harbour.edge) * Math.PI) / 180;
      const reach = size * Math.sqrt(3) * 0.5;
      const pier = new THREE.Matrix4().compose(
        new THREE.Vector3(c.x + Math.cos(angle) * (reach - 0.1), DECK_HEIGHT, c.z + Math.sin(angle) * (reach - 0.1)),
        new THREE.Quaternion().setFromAxisAngle(up, -angle),
        new THREE.Vector3(1, 1, 1),
      );
      piers.push(pier);
      // Lanterns on the seaward end: two at the corners, and a third further back for a 3:1 harbour.
      const spots: Array<[number, number]> = [
        [PIER_LENGTH - 0.12, -0.11],
        [PIER_LENGTH - 0.12, 0.11],
      ];
      if (harbour.ratio === 3) spots.push([PIER_LENGTH - 0.62, 0]);
      for (const [along, across] of spots) {
        lanterns.push(pier.clone().multiply(new THREE.Matrix4().makeTranslation(along, 0, across)));
      }
    }
    this.addInstanced(group, 'pier', piers, 0);
    this.addInstanced(group, 'lantern', lanterns, 0);
  }

  // -- greybox fallbacks ---------------------------------------------------------------------------------
  private greybox(piece: Piece, size: number): THREE.Group {
    const g = new THREE.Group();
    const colour = SEAT_COLOUR[piece.seat] ?? 0x888888;
    if (piece.kind === 'road') {
      const a = cornerToWorld(piece.hex, piece.corner, size);
      const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
      const len = Math.hypot(b.x - a.x, b.z - a.z) * 0.62;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.14), mat(colour));
      bar.position.set((a.x + b.x) / 2, TILE_HEIGHT + 0.05, (a.z + b.z) / 2);
      bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      bar.castShadow = true;
      g.add(bar);
      return g;
    }
    const at = cornerToWorld(piece.hex, piece.corner, size);
    const big = piece.kind === 'town';
    const w = big ? 0.34 : 0.24;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, w * 0.8, w), mat(colour));
    body.position.y = (w * 0.8) / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.85, w * 0.6, 4), mat(0x3a3a42));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = w * 0.8 + (w * 0.6) / 2;
    body.castShadow = roof.castShadow = true;
    g.add(body, roof);
    if (big) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, w * 1.4, w * 0.45), mat(colour));
      tower.position.set(w * 0.4, (w * 1.4) / 2, 0);
      tower.castShadow = true;
      g.add(tower);
    }
    g.position.set(at.x, TILE_HEIGHT, at.z);
    return g;
  }

  private greyHarbour(harbour: Harbour, size: number): THREE.Group {
    const g = new THREE.Group();
    const c = hexToWorld(harbour.hex, size);
    const angle = ((-60 + 60 * harbour.edge) * Math.PI) / 180;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const reach = size * Math.sqrt(3) * 0.5;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, 0.08, 0.26), mat(0x8a6a4b));
    pier.position.set(c.x + dx * (reach + size * 0.4), 0.38, c.z + dz * (reach + size * 0.4));
    pier.rotation.y = -angle;
    pier.castShadow = true;
    g.add(pier);
    for (let i = 0; i < harbour.ratio; i += 1) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), mat(0x5b4633));
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84a, emissiveIntensity: 0.6 }),
      );
      const along = (i - (harbour.ratio - 1) / 2) * 0.28;
      const px = c.x + dx * (reach + size * 0.4) - dz * along;
      const pz = c.z + dz * (reach + size * 0.4) + dx * along;
      post.position.set(px, 0.65, pz);
      lamp.position.set(px, 0.95, pz);
      g.add(post, lamp);
    }
    return g;
  }
}
