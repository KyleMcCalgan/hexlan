// A tile nobody has found yet: misty ground under a bank of low clouds, made here because it needs no model file.
// The middle stays clear for a number. When the tile is found its clouds lift and thin away (`FogLift`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FALL_MS } from './drop';
import { MIST } from './palette';

/** Middle, height above the ground and radius of every cloud, in tile sizes. */
const CLOUDS: readonly (readonly [x: number, z: number, y: number, r: number])[] = [
  // A full, low bank along the rim, a lower one around the number, and a few heaps on top.
  ...ring(13, 0.72, 0.02, 0.215, 0.12),
  ...ring(10, 0.54, 0, 0.18, 0.5),
  ...ring(6, 0.68, 0.13, 0.19, 0.9),
];

function ring(n: number, out: number, y: number, r: number, turn: number) {
  return Array.from({ length: n }, (_, i) => {
    // Uneven, or it would look like a string of beads.
    const own = (i * 0.618 + turn) % 1;
    const angle = ((i + 0.35 * own) / n) * Math.PI * 2 + turn;
    const far = out * (0.94 + 0.12 * own);
    return [
      Math.cos(angle) * far,
      Math.sin(angle) * far,
      y * (0.7 + 0.6 * own),
      r * (0.82 + 0.36 * own),
    ] as const;
  });
}

function cloudShape(): THREE.BufferGeometry {
  const parts = CLOUDS.map(([x, z, y, r]) => {
    const ball = new THREE.SphereGeometry(r, 14, 10);
    ball.scale(1, 0.55, 1);
    ball.translate(x, y, z);
    return ball;
  });
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

let shape: THREE.BufferGeometry | null = null;
const clouds = () => (shape ??= cloudShape());
const look = () =>
  new THREE.MeshStandardMaterial({
    color: MIST.cloud,
    emissive: MIST.glow,
    emissiveIntensity: 0.55,
    roughness: 1,
  });

let tile: THREE.Group | null = null;

/** The tile as a model, around the origin like the others. Made once and shared by every board. */
export function fogTile(ground: number): THREE.Group {
  if (tile !== null) return tile;
  tile = new THREE.Group();
  const slab = new THREE.Mesh(
    new THREE.CylinderGeometry(0.985, 0.97, ground, 6, 1),
    new THREE.MeshStandardMaterial({ color: MIST.ground, roughness: 1, flatShading: true }),
  );
  slab.name = 'mist';
  slab.position.y = ground / 2;
  const middle = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 40),
    new THREE.MeshStandardMaterial({ color: MIST.middle, roughness: 1 }),
  );
  middle.name = 'middle';
  middle.rotation.x = -Math.PI / 2;
  middle.position.y = ground + 0.004;
  const bank = new THREE.Mesh(clouds(), look());
  bank.name = 'clouds';
  bank.position.y = ground;
  tile.add(slab, middle, bank);
  tile.updateMatrixWorld(true);
  return tile;
}

/** How long the clouds take to go, once the piece that found the tile has landed. */
export const LIFT_MS = 900;
/** The most one frame counts for. The first one after a find can take long, and would swallow the whole lift. */
const FRAME_MS = 50;

/** The clouds of tiles that have just been found, on their way up. It takes itself away, as the dust does. */
export class FogLift {
  readonly group = new THREE.Group();
  private readonly material = look();
  private passed = 0;

  constructor(
    places: readonly { x: number; z: number; yaw: number }[],
    ground: number,
    private last: number,
  ) {
    this.group.name = 'fog-lift';
    this.material.transparent = true;
    this.material.depthWrite = false;
    for (const { x, z, yaw } of places) {
      const bank = new THREE.Mesh(clouds(), this.material);
      bank.position.set(x, ground, z);
      bank.rotation.y = yaw;
      bank.userData = { ground, yaw };
      this.group.add(bank);
    }
    this.update(last);
  }

  /** Moves the clouds to where they are now; false when they are gone. */
  update(now: number): boolean {
    this.passed += Math.min(FRAME_MS, now - this.last);
    this.last = now;
    const k = Math.min(1, Math.max(0, this.passed - FALL_MS) / LIFT_MS);
    const eased = 1 - (1 - k) ** 2;
    this.material.opacity = (1 - k) ** 1.3;
    for (const bank of this.group.children) {
      const { ground, yaw } = bank.userData as { ground: number; yaw: number };
      bank.position.y = ground + 0.55 * eased;
      bank.rotation.y = yaw + 0.35 * eased;
      bank.scale.set(1 + 0.4 * eased, 1 + 0.7 * eased, 1 + 0.4 * eased);
    }
    return k < 1;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.material.dispose();
  }
}
