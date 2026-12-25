// Facts of a board that do not change during a game, worked out once per board.
import {
  COSTS,
  RESOURCES,
  TERRAIN_RESOURCE,
  topologyOf,
  type Board,
  type HexId,
  type VertexId,
} from '../../engine';
import { pips } from '../shared';

/** Amounts in the order of RESOURCES. */
export type Vec = number[];

export const zero = (): Vec => [0, 0, 0, 0, 0];
export const vecOf = (hand: Readonly<Partial<Record<string, number>>>): Vec =>
  RESOURCES.map((r) => hand[r] ?? 0);

export const PRICE = {
  road: vecOf(COSTS.road),
  settlement: vecOf(COSTS.settlement),
  city: vecOf(COSTS.city),
  devCard: vecOf(COSTS.devCard),
};

export interface Corner {
  /** Expected cards per roll of a house here. */
  income: Vec;
  total: number;
  hexes: { hex: HexId; resource: number; cards: number }[];
  harbour: 'generic' | number | null;
}

const cache = new WeakMap<Board, Map<VertexId, Corner>>();

export function cornersOf(board: Board): Map<VertexId, Corner> {
  let found = cache.get(board);
  if (found !== undefined) return found;
  const t = topologyOf(board);
  found = new Map();
  for (const v of t.vertices) {
    const corner: Corner = { income: zero(), total: 0, hexes: [], harbour: null };
    for (const hex of t.vertexHexes[v] ?? []) {
      const cell = board.hexes[hex];
      const resource = cell === undefined ? null : TERRAIN_RESOURCE[cell.terrain];
      if (cell === undefined || resource === null) continue;
      const i = RESOURCES.indexOf(resource);
      const cards = pips(cell.token) / 36;
      corner.income[i] = (corner.income[i] ?? 0) + cards;
      corner.total += cards;
      corner.hexes.push({ hex, resource: i, cards });
    }
    found.set(v, corner);
  }
  for (const hb of board.harbours) {
    for (const v of t.edgeVertices[hb.edge] ?? []) {
      const corner = found.get(v);
      if (corner !== undefined)
        corner.harbour = hb.kind === 'generic' ? 'generic' : RESOURCES.indexOf(hb.kind);
    }
  }
  cache.set(board, found);
  return found;
}
