import type { Board, SeenBoard } from './board/generate';
import { topologyOf } from './board/topology';
import type { HexId } from './ids';
import type { GameState } from './types';
import { defined } from './util';

/**
 * Fog (D-129, docs/03-game-engine/fog.md): land and numbers that nobody has found yet. What has been found follows
 * from the pieces alone, so the state holds nothing extra and older saves need no change. Everybody finds together.
 */
type Found = Pick<GameState, 'board' | 'config' | 'pieces' | 'winner'>;

/** Where the robber begins: the first desert. In fog that tile is open from the start, as the robber stands on it. */
export function startHex(board: Board): HexId {
  return (
    topologyOf(board).hexes.find((h) => board.hexes[h]?.terrain === 'desert') ??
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
  if (state.config.board.fog === undefined || state.winner !== null) return [];
  const found = foundHexes(state);
  return topologyOf(state.board).hexes.filter((h) => !found.has(h));
}

/** The board as every player may see it. Without fog it is the board itself. */
export function seenBoard(state: Found): SeenBoard {
  const { fog } = state.config.board;
  const fogged = new Set(foggedHexes(state));
  if (fog === undefined || fogged.size === 0) return state.board;
  const hexes: SeenBoard['hexes'] = {};
  for (const [h, cell] of Object.entries(state.board.hexes)) {
    if (!fogged.has(h)) {
      hexes[h] = cell;
      continue;
    }
    const terrain = fog.tiles === true ? 'unknown' : cell.terrain;
    // Land that is seen to be desert has no number to hide. Hidden land says "hidden" either way, or it would tell.
    const hides = fog.numbers === true && terrain !== 'desert';
    hexes[h] = hides ? { terrain, token: null, tokenHidden: true } : { terrain, token: cell.token };
  }
  return { hexes, harbours: state.board.harbours };
}
