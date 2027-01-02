import type { EdgeId, HexId, VertexId } from '../ids';
import { defined } from '../util';

/**
 * Board topology (docs/03-game-engine/board-representation.md): how the corners and edges of a set of hexes hang
 * together. Computed from the hexes and cached; never stored in state or saves. All lists are sorted, so iteration
 * order is deterministic everywhere. The land may be in several pieces and have lakes. With the Seas rules the map has
 * sea hexes too (ADR-016): they are hexes like the others here, and `isLand` tells them apart. Without them every hex is land.
 */
/** The standard island: every hex within this distance of the middle. */
const RADIUS = 2;

export interface Topology {
  hexes: HexId[]; // sorted by (r, q); land and sea
  landHexes: HexId[]; // the same without the sea
  isLand: Record<HexId, boolean>;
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
  /** Every edge with land on one side only: the outer coast and the shores of lakes. */
  coast: EdgeId[];
  /** Every edge with land on at least one side: where a road can lie. */
  landEdges: ReadonlySet<EdgeId>;
  /** Every edge with water on at least one side, beyond the edge of the map too: where a ship can lie. */
  seaEdges: ReadonlySet<EdgeId>;
  /** The coastal edges connected to the smallest one, as a walk along the shore: on the standard island the 30 of its ring. */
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

function standardHexes(): HexId[] {
  const out: HexId[] = [];
  for (let r = -RADIUS; r <= RADIUS; r += 1) {
    for (let q = -RADIUS; q <= RADIUS; q += 1) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= RADIUS) out.push(hexId(q, r));
    }
  }
  return out;
}
export const STANDARD_HEXES: readonly HexId[] = standardHexes();

/** The last few shapes: a phone plays one map at a time, and an editor changes its map with every tap. */
const cache = new Map<string, Topology>();
const CACHED = 24;

const keyOf = (hexes: readonly HexId[]) => [...new Set(hexes)].sort().join(' ');

/** The topology of these land hexes, and of these hexes of sea; of the standard island without any. */
export function topology(
  hexes: readonly HexId[] = STANDARD_HEXES,
  sea: readonly HexId[] = [],
): Topology {
  const land = keyOf(hexes);
  const key = sea.length === 0 ? land : `${land} ~ ${keyOf(sea)}`;
  const known = cache.get(key);
  if (known !== undefined) return known;
  const made = build(land === '' ? [] : land.split(' '), sea);
  const oldest = cache.size >= CACHED ? cache.keys().next().value : undefined;
  if (oldest !== undefined) cache.delete(oldest);
  cache.set(key, made);
  return made;
}

const ofBoard = new WeakMap<object, Topology>();

/** What of a board its topology depends on. */
export interface Ground {
  hexes: Readonly<Record<HexId, unknown>>;
  sea?: readonly HexId[] | undefined;
}

/** The topology of a board that is being played. Where land and sea change, both are new objects. */
export function topologyOf(board: Ground): Topology {
  let t = ofBoard.get(board.hexes);
  if (t === undefined) {
    t = topology(Object.keys(board.hexes), board.sea);
    ofBoard.set(board.hexes, t);
  }
  return t;
}

function build(land: readonly HexId[], sea: readonly HexId[]): Topology {
  const coords = [...new Set([...land, ...sea])]
    .map((id) => {
      const [q = 0, r = 0] = id.slice(1).split(',').map(Number);
      return { q, r };
    })
    .sort((a, b) => a.r - b.r || a.q - b.q);
  const hexes = coords.map((c) => hexId(c.q, c.r));
  const hexCoord: Topology['hexCoord'] = {};
  const hexVertices: Topology['hexVertices'] = {};
  const hexEdges: Topology['hexEdges'] = {};
  const hexNeighbours: Topology['hexNeighbours'] = {};
  const vertexHexes: Record<VertexId, HexId[]> = {};
  const edgeHexes: Record<EdgeId, HexId[]> = {};
  const edgeVertices: Topology['edgeVertices'] = {};
  const hexSet = new Set(hexes);
  const isLand: Topology['isLand'] = {};
  for (const h of sea) isLand[h] = false;
  for (const h of land) isLand[h] = true;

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

  // On the standard island the coastal edges form one cycle: walk it from the smallest id, always taking the smaller unused neighbour.
  const landSides = (e: EdgeId) => (edgeHexes[e] ?? []).filter((h) => isLand[h] === true).length;
  const coast = new Set(edges.filter((e) => landSides(e) === 1));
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

  return {
    hexes,
    landHexes: hexes.filter((h) => isLand[h] === true),
    isLand,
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
    coast: sorted(coast),
    landEdges: new Set(edges.filter((e) => landSides(e) > 0)),
    seaEdges: new Set(edges.filter((e) => landSides(e) < 2)),
    coastRing: ring,
  };
}
