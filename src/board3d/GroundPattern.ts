// Painted ground for the pilot tiles: moss, meadow, straw, cracked clay and rock plates. Painted at runtime on a
// canvas (offline, no image files), so a pattern costs one small texture and 12 triangles per tile. The desert
// has modelled ripples and needs none.
import * as THREE from 'three';
import type { Terrain } from './layout';
import { paintCanvas } from './paintCanvas';

const PIXELS = 1024;
/** Half the width, in tile units, that the texture covers. */
const EXTENT = 0.93;
const HOLE = 0.4; // the sand pad (radius 0.405) covers the edge
const APOTHEM = 0.79; // just inside the rim

type Rng = () => number;
type Point = [number, number];
interface Pattern {
  /** The model's own ground colour (scripts/blender/*_pilot.py, after muting). */
  base: string;
  paint: (ctx: CanvasRenderingContext2D, rng: Rng) => void;
}

function random(seed: number): Rng {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const inside = (x: number, y: number, margin: number): boolean =>
  Math.max(Math.abs(x), Math.abs(x) / 2 + (Math.abs(y) * Math.sqrt(3)) / 2) < APOTHEM - margin &&
  Math.hypot(x, y) > 0.405 + margin;

/** Evenly scattered points, at least `gap` apart. */
function scatter(
  rng: Rng,
  gap: number,
  wanted: number,
  accept: (x: number, y: number) => boolean,
): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < wanted * 40 && out.length < wanted; i += 1) {
    const x = (rng() * 2 - 1) * EXTENT;
    const y = (rng() * 2 - 1) * EXTENT;
    if (accept(x, y) && out.every(([a, b]) => Math.hypot(a - x, b - y) > gap)) out.push([x, y]);
  }
  return out;
}

/** The cells nearest to each point (Voronoi), found by cutting a square with the line between each pair. */
function cells(points: Point[]): Point[][] {
  return points.map(([px, py]) => {
    let poly: Point[] = [
      [-1.2, -1.2],
      [1.2, -1.2],
      [1.2, 1.2],
      [-1.2, 1.2],
    ];
    for (const [qx, qy] of points) {
      if (qx === px && qy === py) continue;
      const side = ([x, y]: Point) =>
        (x - (px + qx) / 2) * (qx - px) + (y - (py + qy) / 2) * (qy - py);
      const next: Point[] = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length] ?? a;
        const da = side(a);
        const db = side(b);
        if (da <= 0) next.push(a);
        if (da * db < 0)
          next.push([
            a[0] + ((b[0] - a[0]) * da) / (da - db),
            a[1] + ((b[1] - a[1]) * da) / (da - db),
          ]);
      });
      poly = next;
    }
    return poly;
  });
}

/** Traces a cell pulled in towards its centre, with corners rounded by `round` (0 to 1). */
function traceCell(
  ctx: CanvasRenderingContext2D,
  [cx, cy]: Point,
  poly: Point[],
  shrink: number,
  round: number,
  dy = 0,
): void {
  const p = poly.map(([x, y]): Point => {
    const d = Math.hypot(x - cx, y - cy);
    const k = Math.max(0, 1 - shrink / d);
    return [cx + (x - cx) * k, cy + (y - cy) * k + dy];
  });
  ctx.beginPath();
  p.forEach((b, i) => {
    const a = p[(i + p.length - 1) % p.length] ?? b;
    const c = p[(i + 1) % p.length] ?? b;
    const t = round / 2;
    ctx.lineTo(b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t);
    ctx.quadraticCurveTo(b[0], b[1], b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t);
  });
  ctx.closePath();
}

/** Soft-edged round patches of another tone, made of overlapping circles. */
function patches(
  ctx: CanvasRenderingContext2D,
  rng: Rng,
  colour: string,
  count: number,
  r: number,
): void {
  ctx.fillStyle = colour;
  for (const [x, y] of scatter(rng, r * 2.3, count, () => true)) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const rr = r * (0.5 + rng() * 0.25);
      ctx.moveTo(x + Math.cos(a) * r * 0.55 + rr, y + Math.sin(a) * r * 0.4);
      ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.4, rr, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/** A fan of curved blades growing from one point. */
function tuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  blades: number,
): void {
  for (let i = 0; i < blades; i += 1) {
    const lean = (i / (blades - 1) - 0.5) * 2;
    ctx.beginPath();
    ctx.moveTo(x + lean * h * 0.12, y);
    ctx.quadraticCurveTo(
      x + lean * h * 0.2,
      y - h * 0.6,
      x + lean * h * 0.75,
      y - h * (1 - Math.abs(lean) * 0.35),
    );
    ctx.stroke();
  }
}

/** Large flat plates with thin gaps between them, in tones close to the ground. */
function plates(
  ctx: CanvasRenderingContext2D,
  rng: Rng,
  tones: string[],
  size: number,
  gap: number,
  round: number,
): void {
  const points = scatter(rng, size, 60, () => true);
  cells(points).forEach((cell, i) => {
    const at = points[i];
    if (!at) return;
    ctx.fillStyle = tones[i % tones.length] ?? '#000000';
    traceCell(ctx, at, cell, gap, round);
    ctx.fill();
  });
}

// Kept quiet on purpose (owner request): a few large shapes, close to the ground colour, and no small details.
export const PATTERNS: Partial<Record<Terrain, Pattern>> = {
  // forest floor: soft patches of moss
  timber: {
    base: '#186d58',
    paint: (ctx, rng) => {
      patches(ctx, rng, '#1f7762', 9, 0.17);
    },
  },
  // meadow: soft patches and a few tufts
  fleece: {
    base: '#89b038',
    paint: (ctx, rng) => {
      patches(ctx, rng, '#92b944', 8, 0.17);
      ctx.strokeStyle = '#749a2a';
      ctx.lineWidth = 0.016;
      for (const [x, y] of scatter(rng, 0.27, 14, (a, b) => inside(a, b, 0.07)))
        tuft(ctx, x, y + 0.03, 0.062, 3);
    },
  },
  // golden field: soft patches and a few ears of the crop
  grain: {
    base: '#f0d17b',
    paint: (ctx, rng) => {
      patches(ctx, rng, '#f5da8c', 8, 0.17);
      ctx.strokeStyle = ctx.fillStyle = '#dcb757';
      ctx.lineWidth = 0.012;
      for (const [x, y] of scatter(rng, 0.27, 14, (a, b) => inside(a, b, 0.075))) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((rng() - 0.5) * 1.2);
        ctx.beginPath();
        ctx.moveTo(0, 0.07);
        ctx.lineTo(0, -0.02);
        ctx.stroke();
        for (const [gx, gy, turn] of [
          [-0.016, 0.005, -0.5],
          [0.016, 0.005, 0.5],
          [-0.016, -0.028, -0.5],
          [0.016, -0.028, 0.5],
          [0, -0.056, 0],
        ] as const) {
          ctx.beginPath();
          ctx.ellipse(gx, gy, 0.011, 0.02, turn, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },
  },
  // sun-baked clay: large rounded plates with soft cracks between them
  clay: {
    base: '#a04e2e',
    paint: (ctx, rng) => {
      plates(ctx, rng, ['#b55d3b'], 0.3, 0.011, 0.4);
    },
  },
  // bedrock: large angular plates in two close greys
  stone: {
    base: '#4d5057',
    paint: (ctx, rng) => {
      plates(ctx, rng, ['#565960', '#5b5e66'], 0.34, 0.008, 0.05);
    },
  },
  // plum rock: large plates, with a little gold in the cracks between some of them
  gold: {
    base: '#3f3149',
    paint: (ctx, rng) => {
      patches(ctx, rng, '#a9782a', 7, 0.1);
      plates(ctx, rng, ['#4f3f5b', '#554563', '#4a3a56'], 0.32, 0.009, 0.12);
    },
  },
};

/** The flat hexagon between the pad and the rim. */
function groundGeometry(y: number): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = ((30 + 60 * i) * Math.PI) / 180;
    for (const r of [
      HOLE / Math.cos(Math.PI / 6) - 0.06,
      APOTHEM / Math.cos(Math.PI / 6) - 0.006,
    ]) {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      position.push(x, y, z);
      uv.push(x / EXTENT / 2 + 0.5, z / EXTENT / 2 + 0.5);
    }
    const [a0, b0, a1, b1] = [i * 2, i * 2 + 1, ((i + 1) % 6) * 2, ((i + 1) % 6) * 2 + 1];
    index.push(a0, a1, b0, b0, a1, b1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Height of the pilot tiles' ground, sunk below the rim (GROUND in timber_pilot.py). */
const GROUND = 0.64;
const cache = new Map<Terrain, THREE.Mesh>();

/** The painted ground of a terrain, or null when its model carries its own relief. Shared: do not modify it. */
export function groundPattern(terrain: Terrain): THREE.Mesh | null {
  const known = cache.get(terrain);
  if (known) return known;
  const pattern = PATTERNS[terrain];
  if (!pattern) return null;
  const { canvas, ctx } = paintCanvas(PIXELS, PIXELS);
  ctx.fillStyle = pattern.base;
  ctx.fillRect(0, 0, PIXELS, PIXELS);
  ctx.setTransform(PIXELS / 2 / EXTENT, 0, 0, PIXELS / 2 / EXTENT, PIXELS / 2, PIXELS / 2); // draw in tile units
  ctx.lineCap = ctx.lineJoin = 'round';
  pattern.paint(ctx, random(4711));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(
    groundGeometry(GROUND + 0.0015),
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.name = 'ground-pattern';
  mesh.receiveShadow = true;
  cache.set(terrain, mesh);
  return mesh;
}
