import type { EdgeId, HexId, VertexId } from '../ids';
import { defined } from '../util';

/**
 * Board topology for the radius-2 island (docs/03-game-engine/board-representation.md). Computed
 * once from the radius and cached; never stored in state or saves. All lists are sorted by id string
 * so iteration order is deterministic everywhere.
 */
export const RADIUS = 2;

export interface Topology {
  hexes: HexId[]; // sorted by (r, q)
  hexCoord: Record<HexId, { q: number; r: number }>;
  vertices: VertexId[];
  edges: EdgeId[];
  hexVertices: Record<HexId, VertexId[]>; // 6, clockwise from N
  hexEdges: Record<HexId, EdgeId[]>; // 6
  hexNeighbours: Record<HexId, HexId[]>;
  vertexHexes: Record<VertexId, HexId[]>;
  vertexEdges: Record<VertexId, EdgeId[]>;
  vertexNeighbours: Record<VertexId, VertexId[]>;
  edgeVertices: Record<EdgeId, [VertexId, VertexId]>;
  edgeHexes: Record<EdgeId, HexId[]>;
  /** The 30 coastal edges as one closed ring (a fixed direction, starting at the smallest id). */
  coastRing: EdgeId[];
}

export const hexId = (q: number, r: number): HexId => `h${q},${r}`;
const vId = (q: number, r: number, s: 'N' | 'S'): VertexId => `v${q},${r}${s}`;
const eId = (q: number, r: number, d: 'NE' | 'E' | 'SE'): EdgeId => `e${q},${r}${d}`;

function corners(q: number, r: number): VertexId[] {
  // N, NE, SE, S, SW, NW
  return [
    vId(q, r, 'N'),
    vId(q + 1, r - 1, 'S'),
    vId(q, r + 1, 'N'),
    vId(q, r, 'S'),
    vId(q - 1, r + 1, 'N'),
    vId(q, r - 1, 'S'),
  ];
}

function edgesOf(q: number, r: number): EdgeId[] {
  // Between corners N-NE, NE-SE, SE-S, S-SW, SW-NW, NW-N.
  return [
    eId(q, r, 'NE'),
    eId(q, r, 'E'),
    eId(q, r, 'SE'),
    eId(q - 1, r + 1, 'NE'),
    eId(q - 1, r, 'E'),
    eId(q, r - 1, 'SE'),
  ];
}

const sorted = <T extends string>(items: Iterable<T>): T[] => [...items].sort();
const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [1, -1],
  [0, -1],
  [0, 1],
  [-1, 1],
];

let cached: Topology | null = null;

export function topology(): Topology {
  if (cached !== null) return cached;
  const coords: { q: number; r: number }[] = [];
  for (let r = -RADIUS; r <= RADIUS; r += 1) {
    for (let q = -RADIUS; q <= RADIUS; q += 1) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= RADIUS) coords.push({ q, r });
    }
  }
  const hexes = coords.map((c) => hexId(c.q, c.r));
  const hexCoord: Topology['hexCoord'] = {};
  const hexVertices: Topology['hexVertices'] = {};
  const hexEdges: Topology['hexEdges'] = {};
  const hexNeighbours: Topology['hexNeighbours'] = {};
  const vertexHexes: Record<VertexId, HexId[]> = {};
  const edgeHexes: Record<EdgeId, HexId[]> = {};
  const edgeVertices: Topology['edgeVertices'] = {};
  const hexSet = new Set(hexes);

  for (const { q, r } of coords) {
    const h = hexId(q, r);
    hexCoord[h] = { q, r };
    hexVertices[h] = corners(q, r);
    hexEdges[h] = edgesOf(q, r);
    hexNeighbours[h] = DIRS.map(([dq, dr]) => hexId(q + dq, r + dr)).filter((n) => hexSet.has(n));
    const cs = hexVertices[h];
    const es = hexEdges[h];
    for (const v of cs) (vertexHexes[v] ??= []).push(h);
    for (const e of es) (edgeHexes[e] ??= []).push(h);
    es.forEach((e, i) => {
      edgeVertices[e] = [defined(cs[i]), defined(cs[(i + 1) % 6])];
    });
  }

  const vertices = sorted(Object.keys(vertexHexes));
  const edges = sorted(Object.keys(edgeHexes));
  const vertexEdgeSets: Record<VertexId, Set<EdgeId>> = {};
  const vertexNeighbourSets: Record<VertexId, Set<VertexId>> = {};
  for (const v of vertices) {
    vertexEdgeSets[v] = new Set();
    vertexNeighbourSets[v] = new Set();
  }
  for (const e of edges) {
    const [a, b] = defined(edgeVertices[e]);
    vertexEdgeSets[a]?.add(e);
    vertexEdgeSets[b]?.add(e);
    vertexNeighbourSets[a]?.add(b);
    vertexNeighbourSets[b]?.add(a);
  }
  const vertexEdges: Topology['vertexEdges'] = {};
  const vertexNeighbours: Topology['vertexNeighbours'] = {};
  for (const v of vertices) {
    vertexEdges[v] = sorted(vertexEdgeSets[v] ?? []);
    vertexNeighbours[v] = sorted(vertexNeighbourSets[v] ?? []);
    vertexHexes[v] = sorted(vertexHexes[v] ?? []);
  }
  for (const e of edges) edgeHexes[e] = sorted(edgeHexes[e] ?? []);

  // Coastal edges form one cycle: walk it from the smallest id, always taking the smaller unused neighbour.
  const coast = new Set(edges.filter((e) => (edgeHexes[e]?.length ?? 0) === 1));
  const ring: EdgeId[] = [];
  const first = sorted(coast)[0];
  if (first !== undefined) {
    let current: EdgeId = first;
    const seen = new Set<EdgeId>();
    for (;;) {
      ring.push(current);
      seen.add(current);
      const [a, b] = defined(edgeVertices[current]);
      const next = sorted(
        [...(vertexEdges[a] ?? []), ...(vertexEdges[b] ?? [])].filter(
          (e) => coast.has(e) && !seen.has(e),
        ),
      )[0];
      if (next === undefined) break;
      current = next;
    }
  }

  cached = {
    hexes,
    hexCoord,
    vertices,
    edges,
    hexVertices,
    hexEdges,
    hexNeighbours,
    vertexHexes,
    vertexEdges,
    vertexNeighbours,
    edgeVertices,
    edgeHexes,
    coastRing: ring,
  };
  return cached;
}
