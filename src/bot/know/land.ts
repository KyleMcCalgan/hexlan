// What a tile can be expected to give. In fog (D-129) that is a guess from what has not been found yet: everybody
// knows how many tiles of each kind an island has, and that is all the computer may use as well.
import {
  RESOURCES,
  SEEN_RESOURCE,
  TERRAIN_RESOURCE,
  terrainRange,
  topologyOf,
  type HexId,
  type Resource,
  type SeenBoard,
  type VertexId,
} from '../../engine';
import { pips } from '../shared';

export interface Yield {
  hex: HexId;
  resource: Resource;
  /** How likely the tile is this land: 1 when it lies open. */
  chance: number;
  /** Ways in 36 that it pays, when it is this land. */
  ways: number;
  /** Its number, when the land and the number are both known. */
  token: number | null;
}

/** Ways in 36 of an average number token: the eighteen of the standard island have 58 together. */
const MEAN_WAYS = 58 / 18;

const cache = new WeakMap<object, Map<HexId, Yield[]>>();

function guess(board: SeenBoard): Map<HexId, Yield[]> {
  const cells = Object.values(board.hexes);
  const range = terrainRange(cells.length);
  const left = Object.fromEntries(RESOURCES.map((r) => [r, 0])) as Record<Resource, number>;
  for (const [terrain, resource] of Object.entries(TERRAIN_RESOURCE)) {
    if (resource === null) continue;
    const { min, max } = range[terrain as keyof typeof range];
    const open = cells.filter((c) => c.terrain === terrain).length;
    left[resource] = Math.max(0, (min + max) / 2 - open);
  }
  const land = RESOURCES.reduce((n, r) => n + left[r], 0);
  const deserts = Math.max(
    0,
    range.desert.max - cells.filter((c) => c.terrain === 'desert').length,
  );
  const numbered = cells.length - range.desert.max;
  const openWays = cells.reduce((n, c) => n + pips(c.token), 0);
  const unseen = numbered - cells.filter((c) => c.token !== null).length;
  // Kept near the average: the shares of a drawn map are rounded.
  const ways =
    unseen <= 0
      ? MEAN_WAYS
      : Math.min(4.5, Math.max(1.5, (numbered * MEAN_WAYS - openWays) / unseen));

  const out = new Map<HexId, Yield[]>();
  for (const [hex, cell] of Object.entries(board.hexes)) {
    const open = SEEN_RESOURCE[cell.terrain];
    const hidden = cell.tokenHidden === true;
    if (cell.terrain !== 'unknown') {
      const at = hidden ? ways : pips(cell.token);
      out.set(
        hex,
        open === null ? [] : [{ hex, resource: open, chance: 1, ways: at, token: cell.token }],
      );
      continue;
    }
    // Land in fog that shows it has no number is desert.
    if (!hidden && cell.token === null) {
      out.set(hex, []);
      continue;
    }
    const all = land + (hidden ? deserts : 0);
    out.set(
      hex,
      RESOURCES.flatMap((resource) =>
        left[resource] <= 0 || all <= 0
          ? []
          : [
              {
                hex,
                resource,
                chance: left[resource] / all,
                ways: hidden ? ways : pips(cell.token),
                token: null,
              },
            ],
      ),
    );
  }
  return out;
}

/** What the tiles around a corner can be expected to give. */
export function yieldsAt(board: SeenBoard, vertex: VertexId): Yield[] {
  return (topologyOf(board).vertexHexes[vertex] ?? []).flatMap((h) => landOf(board).get(h) ?? []);
}

export function landOf(board: SeenBoard): Map<HexId, Yield[]> {
  let land = cache.get(board);
  if (land === undefined) cache.set(board, (land = guess(board)));
  return land;
}
