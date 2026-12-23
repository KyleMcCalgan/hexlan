import type { HexId, MapShape } from '@/engine';
import { STANDARD_HEXES, topology } from '@/session';
import { EMPTY, addPorts } from './shape';

/** The places of the harbours on the standard island, counted along its coast (D-080). */
const STANDARD_PORTS = [2, 6, 9, 12, 16, 19, 22, 26, 29];

/** A row of `n` tiles around a column counted in half tiles; row and column must fit (both even or both odd ends). */
const row = (r: number, middle: number, n: number): HexId[] =>
  Array.from({ length: n }, (_, i) => `h${(middle - n + 1 + 2 * i - r) / 2},${r}`);

/** Rows below each other, the first with the number `top`. */
const land = (top: number, middle: number, lengths: readonly number[]): HexId[] =>
  lengths.flatMap((n, i) => row(top + i, middle, n));

const withHarbours = (tiles: HexId[]): MapShape => addPorts({ tiles, ports: [] });
const LAKE = land(-1, 0, [2, 3, 2]);

export const START_IDS = ['empty', 'standard', 'big', 'lake', 'islands', 'long'] as const;
export type StartId = (typeof START_IDS)[number];

const MAKE: Record<StartId, () => MapShape> = {
  empty: () => EMPTY,
  standard: () => {
    const ring = topology(STANDARD_HEXES).coastRing;
    return { tiles: [...STANDARD_HEXES], ports: STANDARD_PORTS.flatMap((at) => ring[at] ?? []) };
  },
  big: () => withHarbours(land(-3, 0, [4, 5, 6, 7, 6, 5, 4])),
  lake: () => withHarbours(land(-3, 0, [4, 5, 6, 7, 6, 5, 4]).filter((h) => !LAKE.includes(h))),
  islands: () => withHarbours([...land(-2, -5, [2, 3, 4, 3, 2]), ...land(-2, 7, [2, 3, 4, 3, 2])]),
  long: () => withHarbours(land(-1, 0, [8, 9, 8])),
};

const made = new Map<StartId, MapShape>();
/** A shape to go on from instead of an empty sea. */
export function startShape(id: StartId): MapShape {
  const known = made.get(id) ?? MAKE[id]();
  made.set(id, known);
  return known;
}
