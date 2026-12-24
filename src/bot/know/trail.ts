// The fewest further roads that give a seat a road of a wanted length.
import {
  longestRoadLength,
  topologyOf,
  type EdgeId,
  type SeatId,
  type VertexId,
} from '../../engine';
import type { BotView } from '../types';

/** More new roads than this are not looked for: too far off to be a goal. */
export const MOST_NEW = 6;
/** The bound on the search: long roads on big maps have very many ways. */
const MOST_STEPS = 40_000;

/** The roads to build, in order, so that the longest road is at least `target`; null when none are found. */
export function roadsForLength(view: BotView, seat: SeatId, target: number): EdgeId[] | null {
  const t = topologyOf(view.board);
  const { roads, buildings } = view.pieces;
  const limit = Math.min(MOST_NEW, view.seats[seat]?.remaining.roads ?? 0);
  const blocked = (v: VertexId) => buildings[v] !== undefined && buildings[v].seat !== seat;
  const inNetwork = (v: VertexId) =>
    buildings[v]?.seat === seat ||
    (!blocked(v) && (t.vertexEdges[v] ?? []).some((e) => roads[e] === seat));
  const network = new Set(t.vertices.filter(inNetwork));
  if (limit <= 0 || network.size === 0) return null;

  let bound = limit + 1;
  let found = null as EdgeId[] | null;
  let steps = 0;
  const used = new Set<EdgeId>();
  const fresh: EdgeId[] = [];
  // A road of the wanted length is a walk that uses no edge twice; take the one with the fewest unbuilt edges.
  const walk = (v: VertexId, length: number, touches: boolean): void => {
    if (length >= target) {
      if (touches && fresh.length < bound) {
        bound = fresh.length;
        found = [...fresh];
      }
      return;
    }
    if (length > 0 && blocked(v)) return;
    for (const e of t.vertexEdges[v] ?? []) {
      if (steps >= MOST_STEPS) return;
      const mine = roads[e] === seat;
      if (used.has(e) || (!mine && (roads[e] !== undefined || fresh.length + 1 >= bound))) continue;
      const ends = t.edgeVertices[e];
      const other = ends?.[0] === v ? ends[1] : ends?.[0];
      if (other === undefined) continue;
      steps += 1;
      used.add(e);
      if (!mine) fresh.push(e);
      walk(other, length + 1, touches || network.has(other));
      if (!mine) fresh.pop();
      used.delete(e);
    }
  };
  // From the seat's own roads first: that finds a tight bound early.
  for (const v of network) walk(v, 0, true);
  for (const v of t.vertices) if (!network.has(v)) walk(v, 0, false);
  return found === null ? null : inBuildingOrder(view, seat, found, network, target);
}

function inBuildingOrder(
  view: BotView,
  seat: SeatId,
  edges: readonly EdgeId[],
  network: ReadonlySet<VertexId>,
  target: number,
): EdgeId[] | null {
  const t = topologyOf(view.board);
  const reached = new Set(network);
  const left = [...edges];
  const out: EdgeId[] = [];
  const blocked = (v: VertexId) => {
    const b = view.pieces.buildings[v];
    return b !== undefined && b.seat !== seat;
  };
  while (left.length > 0) {
    const at = left.findIndex((e) => t.edgeVertices[e]?.some((v) => reached.has(v)) === true);
    const [e] = at < 0 ? [] : left.splice(at, 1);
    if (e === undefined) return null;
    out.push(e);
    for (const v of t.edgeVertices[e] ?? []) if (!blocked(v)) reached.add(v);
  }
  const roads = { ...view.pieces.roads };
  for (const e of out) roads[e] = seat;
  const pieces = { roads, buildings: view.pieces.buildings };
  return longestRoadLength({ board: view.board, pieces }, seat) >= target ? out : null;
}
