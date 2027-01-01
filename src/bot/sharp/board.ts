// Facts of a board that do not change during a game, worked out once per board.
import {
  COSTS,
  RESOURCES,
  topologyOf,
  type HexId,
  type SeenBoard,
  type VertexId,
} from '../../engine';
import { yieldsAt } from '../know/land';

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
  /** What each tile here gives, with how likely it is that land: 1 unless it lies in fog. */
  hexes: { hex: HexId; resource: number; cards: number; chance: number }[];
  harbour: 'generic' | number | null;
}

const cache = new WeakMap<SeenBoard, Map<VertexId, Corner>>();

export function cornersOf(board: SeenBoard): Map<VertexId, Corner> {
  let found = cache.get(board);
  if (found !== undefined) return found;
  const t = topologyOf(board);
  found = new Map();
  for (const v of t.vertices) {
    const corner: Corner = { income: zero(), total: 0, hexes: [], harbour: null };
    for (const { hex, resource, chance, ways } of yieldsAt(board, v)) {
      const i = RESOURCES.indexOf(resource);
      const cards = (chance * ways) / 36;
      corner.income[i] = (corner.income[i] ?? 0) + cards;
      corner.total += cards;
      corner.hexes.push({ hex, resource: i, cards, chance });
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
