import type { GameView, Resource, SeatId } from '@/engine';
import { waysToRoll } from '@/session';
import { edgeHexIds, vertexHexIds } from './board-geometry';
import { CARD_OF } from './show';

/** What a tap on a tile tells: what it gives, how often its number comes, and who stands at it. */
export interface TileInfo {
  resource: Resource | null;
  /** Whoever settles here chooses the cards. */
  gold: boolean;
  /** The land, or the number, has not been found yet (D-129). */
  landHidden: boolean;
  tokenHidden: boolean;
  token: number | null;
  /** Out of 36 rolls. */
  ways: number;
  percent: number;
  robber: boolean;
  /** Pieces around it, for the players that have any. */
  owners: { seat: SeatId; settlements: number; cities: number; roads: number; ships: number }[];
}

export function tileInfo(view: GameView, hex: string): TileInfo | null {
  const cell = view.board.hexes[hex];
  if (cell === undefined) return null;
  const buildings = Object.entries(view.pieces.buildings).filter(([v]) =>
    vertexHexIds(v).includes(hex),
  );
  const roads = Object.entries(view.pieces.roads).filter(([e]) => edgeHexIds(e).includes(hex));
  const ships = Object.entries(view.pieces.ships ?? {}).filter(([e]) =>
    edgeHexIds(e).includes(hex),
  );
  const ways = cell.token === null ? 0 : waysToRoll(cell.token);
  return {
    resource: CARD_OF[cell.terrain],
    gold: cell.terrain === 'gold',
    landHidden: cell.terrain === 'unknown',
    tokenHidden: cell.tokenHidden === true,
    token: cell.token,
    ways,
    percent: Math.round((ways / 36) * 100),
    robber: view.robberHex === hex,
    owners: view.seatOrder
      .map((seat) => {
        const mine = buildings.filter(([, b]) => b.seat === seat);
        return {
          seat,
          settlements: mine.filter(([, b]) => b.kind === 'settlement').length,
          cities: mine.filter(([, b]) => b.kind === 'city').length,
          roads: roads.filter(([, s]) => s === seat).length,
          ships: ships.filter(([, s]) => s === seat).length,
        };
      })
      .filter((o) => o.settlements + o.cities + o.roads + o.ships > 0),
  };
}
