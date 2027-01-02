import type { Board, SeenBoard } from './board/generate';
import { topologyOf } from './board/topology';
import type { GameConfig } from './config';
import type { HexId } from './ids';
import type { GameState } from './types';
import { defined } from './util';

/**
 * Fog (D-129, docs/03-game-engine/fog.md): land and numbers that nobody has found yet. What has been found follows
 * from the pieces alone, so the state holds nothing extra and older saves need no change. Everybody finds together.
 */
type Found = Pick<GameState, 'board' | 'config' | 'pieces' | 'winner'>;

/** True when a game with these rules has fog: on the whole board, or on the tiles its map names (D-131). */
export const hasFog = ({ fog, map }: GameConfig['board']): boolean =>
  fog !== undefined || map?.fogged !== undefined;

/**
 * Where the robber begins: the first desert, or without one the tile with the 12 (Seas). In fog that tile is open from
 * the start, as the robber stands on it.
 */
export function startHex(board: Board): HexId {
  const { landHexes } = topologyOf(board);
  return (
    landHexes.find((h) => board.hexes[h]?.terrain === 'desert') ??
    landHexes.find((h) => board.hexes[h]?.token === 12) ??
    defined(Object.keys(board.hexes)[0])
  );
}

/** The tiles that lie open: where the robber began, and every tile a road, house or city stands beside. */
function foundHexes(state: Found): Set<HexId> {
  const t = topologyOf(state.board);
  const found = new Set<HexId>([startHex(state.board)]);
  for (const v of Object.keys(state.pieces.buildings))
    for (const h of t.vertexHexes[v] ?? []) found.add(h);
  for (const e of Object.keys(state.pieces.roads))
    for (const h of t.edgeHexes[e] ?? []) found.add(h);
  return found;
}

/** The tiles that lie in fog now; none without that rule, and none once somebody has won. */
export function foggedHexes(state: Found): HexId[] {
  const { fog, map } = state.config.board;
  if (!hasFog(state.config.board) || state.winner !== null) return [];
  const found = foundHexes(state);
  const own = new Set(map?.fogged);
  return topologyOf(state.board).landHexes.filter(
    (h) => !found.has(h) && (fog !== undefined || own.has(h)),
  );
}

/** The board as every player may see it. Without fog it is the board itself. */
export function seenBoard(state: Found): SeenBoard {
  const { fog, map } = state.config.board;
  const fogged = new Set(foggedHexes(state));
  if (fogged.size === 0) return state.board;
  const own = new Set(map?.fogged);
  const hexes: SeenBoard['hexes'] = {};
  for (const [h, cell] of Object.entries(state.board.hexes)) {
    if (!fogged.has(h)) {
      hexes[h] = cell;
      continue;
    }
    // The rules hide the same on every tile; the map may hide more on its own.
    const of = own.has(h) ? map?.fog : undefined;
    const terrain = fog?.tiles === true || of?.tiles === true ? 'unknown' : cell.terrain;
    // Land that is seen to be desert has no number to hide. Hidden land says "hidden" either way, or it would tell.
    const hides = (fog?.numbers === true || of?.numbers === true) && terrain !== 'desert';
    hexes[h] = hides ? { terrain, token: null, tokenHidden: true } : { terrain, token: cell.token };
  }
  return { ...state.board, hexes };
}
