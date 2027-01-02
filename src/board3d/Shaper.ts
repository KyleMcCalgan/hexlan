// A small modelling kit for what is made in code and not in a model file: the ships, the pirate and the gold tile.
// Flat faces with a colour of their own, like the models. All of it ends as one geometry without an index.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

export type P = readonly [x: number, y: number, z: number];

/** Deterministic value in [0, 1), so that a shape is the same every time. */
export const own = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Points of a circle in the ground plane. */
export const ringOf = (n: number, r: number, y: number, cx = 0, cz = 0, turn = 0): P[] =>
  Array.from({ length: n }, (_, i): P => {
    const a = (i / n) * Math.PI * 2 + turn;
    return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  });

export class Shaper {
  private readonly position: number[] = [];
  private readonly colour: number[] = [];

  /** One face, seen from the side where its corners run against the clock. `shade` darkens it. */
  face(corners: readonly P[], colour: number, shade: number | readonly number[] = 1): this {
    const c = new THREE.Color(colour);
    const at = (i: number) => {
      const p = corners[i] ?? corners[0];
      if (p === undefined) return;
      const s = typeof shade === 'number' ? shade : (shade[i] ?? 1);
      this.position.push(...p);
      this.colour.push(c.r * s, c.g * s, c.b * s);
    };
    for (let i = 1; i < corners.length - 1; i += 1) [0, i, i + 1].forEach(at);
    return this;
  }

  /** The same face from both sides. */
  sheet(corners: readonly P[], colour: number, front = 1, back = front): this {
    return this.face(corners, colour, front).face([...corners].reverse(), colour, back);
  }

  /** Joins closed rings with the same number of points, from the bottom up. Seen from above they run with the clock. */
  loft(rings: readonly (readonly P[])[], colour: number, shades: readonly number[] = []): this {
    rings.slice(1).forEach((upper, k) => {
      const lower = rings[k] ?? upper;
      const [s0, s1] = [shades[k] ?? 1, shades[k + 1] ?? 1];
      lower.forEach((a, i) => {
        const j = (i + 1) % lower.length;
        const [b, c, d] = [lower[j] ?? a, upper[j] ?? a, upper[i] ?? a];
        this.face([a, d, c, b], colour, [s0, s1, s1, s0]);
      });
    });
    return this;
  }

  /** The smallest solid around these points: a rock. Every face gets its own shade. */
  rock(points: readonly P[], colour: number, seed: number, spread = 0.14): this {
    const hull = new ConvexGeometry(points.map((p) => new THREE.Vector3(...p)));
    const at = hull.getAttribute('position');
    for (let i = 0; i < at.count; i += 3) {
      const corner = (k: number): P => [at.getX(i + k), at.getY(i + k), at.getZ(i + k)];
      const middle = corner(0)[0] * 3.1 + corner(1)[1] * 5.3 + corner(2)[2] * 7.7;
      this.face([corner(0), corner(1), corner(2)], colour, 1 - spread * own(seed + middle));
    }
    hull.dispose();
    return this;
  }

  /** A beam between two points. */
  beam(from: P, to: P, wide: number, colour: number, shade = 1): this {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const way = b.clone().sub(a).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(way);
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    side.normalize().multiplyScalar(wide / 2);
    const other = way.clone().cross(side);
    const ring = (p: THREE.Vector3): P[] =>
      [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([s = 0, o = 0]): P => {
        const q = p.clone().addScaledVector(side, s).addScaledVector(other, o);
        return [q.x, q.y, q.z];
      });
    const [low, high] = [ring(a), ring(b)];
    this.loft([low, high], colour, [shade, shade]);
    return this.face([...high].reverse(), colour, shade).face(low, colour, shade);
  }

  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3));
    g.computeVertexNormals(); // no index: every triangle is flat
    return g;
  }
}

/** A mesh of a shape, named as the renderer expects it. */
export function part(
  name: string,
  shape: Shaper,
  look: THREE.MeshStandardMaterialParameters = {},
): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.75, ...look, vertexColors: true });
  const mesh = new THREE.Mesh(shape.done(), material);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
