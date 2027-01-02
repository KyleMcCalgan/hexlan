// The shortest way over sea and land to every corner: what still has to be built to get there.
import {
  settlementIssue,
  topologyOf,
  type EdgeId,
  type Facts,
  type SeatId,
  type VertexId,
} from '../../engine';

/** One thing still to be built on a way. A settlement on the way is where a road ends and a ship begins. */
export type Step =
  { kind: 'road'; at: EdgeId } | { kind: 'ship'; at: EdgeId } | { kind: 'settle'; at: VertexId };

export interface Way {
  /** Roads and ships still to be built, and two for each settlement on the way. */
  cost: number;
  roads: number;
  ships: number;
  steps: Step[];
}

/** What arrives at a corner: a building takes both, a road only goes on as a road, a ship as a ship. */
type Mode = 'building' | 'road' | 'ship';

interface Node {
  vertex: VertexId;
  mode: Mode;
  way: Way;
}

const SETTLE_COST = 2;

/** Whether a settlement could ever stand here, connected or not. */
export function isFree(f: Facts, seat: SeatId, vertex: VertexId): boolean {
  const issue = settlementIssue(f, seat, vertex, false);
  return issue === null || issue === 'NOT_CONNECTED' || issue === 'NO_PIECES_LEFT';
}

/** The corners a way of this seat can go on from as things stand. */
function sources(f: Facts, seat: SeatId): Omit<Node, 'way'>[] {
  const t = topologyOf(f.board);
  const out: Omit<Node, 'way'>[] = [];
  for (const [vertex, b] of Object.entries(f.pieces.buildings))
    if (b.seat === seat) out.push({ vertex, mode: 'building' });
  const ends = (ways: Readonly<Record<EdgeId, SeatId>>, mode: Mode) => {
    for (const [edge, owner] of Object.entries(ways))
      if (owner === seat)
        for (const vertex of t.edgeVertices[edge] ?? [])
          if (f.pieces.buildings[vertex] === undefined) out.push({ vertex, mode });
  };
  ends(f.pieces.roads, 'road');
  ends(f.pieces.ships ?? {}, 'ship');
  return out;
}

/**
 * The cheapest way to each corner that can be reached with the pieces that are left. With `from`, only ways that begin
 * at that building.
 */
export function waysFrom(f: Facts, seat: SeatId, from?: VertexId): Map<VertexId, Way> {
  const t = topologyOf(f.board);
  const left = f.remaining(seat);
  const ships = f.pieces.ships ?? {};
  const pirate = f.pirateHex;
  const seen = new Set<string>();
  const out = new Map<VertexId, Way>();
  const queue: Node[][] = [];
  const push = (node: Node) => (queue[node.way.cost] ??= []).push(node);
  const none: Way = { cost: 0, roads: 0, ships: 0, steps: [] };
  const first =
    from === undefined ? sources(f, seat) : [{ vertex: from, mode: 'building' as const }];
  for (const s of first) push({ ...s, way: none });

  // The queue has holes and grows while it is read, so it is read by its places.
  let at = 0;
  while (at < queue.length) {
    const bucket = queue[at] ?? [];
    at += 1;
    for (const { vertex, mode, way } of bucket) {
      const key = `${vertex} ${mode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!out.has(vertex)) out.set(vertex, way);
      const building = f.pieces.buildings[vertex];
      // Nobody goes past somebody else's building.
      if (building !== undefined && building.seat !== seat) continue;
      for (const edge of t.vertexEdges[vertex] ?? []) {
        const other = t.edgeVertices[edge]?.find((v) => v !== vertex);
        if (other === undefined) continue;
        const arrive = (next: Mode, w: Way) => {
          const own = f.pieces.buildings[other]?.seat === seat;
          push({ vertex: other, mode: own ? 'building' : next, way: w });
        };
        for (const kind of ['road', 'ship'] as const) {
          if (mode !== 'building' && mode !== kind) continue;
          const owner = kind === 'road' ? f.pieces.roads[edge] : ships[edge];
          if (owner === seat) {
            arrive(kind, way);
            continue;
          }
          if (f.pieces.roads[edge] !== undefined || ships[edge] !== undefined) continue;
          if (kind === 'road') {
            if (!t.landEdges.has(edge) || way.roads >= left.roads) continue;
          } else {
            if (!t.seaEdges.has(edge) || way.ships >= (left.ships ?? 0)) continue;
            if (pirate != null && t.edgeHexes[edge]?.includes(pirate) === true) continue;
          }
          arrive(kind, {
            cost: way.cost + 1,
            roads: way.roads + (kind === 'road' ? 1 : 0),
            ships: way.ships + (kind === 'ship' ? 1 : 0),
            steps: [...way.steps, { kind, at: edge }],
          });
        }
      }
      // A settlement here would let a road go on as a ship, and the other way round.
      if (mode !== 'building' && left.settlements >= 2 && isFree(f, seat, vertex)) {
        const edges = t.vertexEdges[vertex] ?? [];
        const otherKind = mode === 'road' ? t.seaEdges : t.landEdges;
        if (edges.some((e) => otherKind.has(e)))
          push({
            vertex,
            mode: 'building',
            way: {
              ...way,
              cost: way.cost + SETTLE_COST,
              steps: [...way.steps, { kind: 'settle', at: vertex }],
            },
          });
      }
    }
  }
  return out;
}
