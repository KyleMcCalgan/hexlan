import type { GameView } from '@/engine';
import type { BoardData, Harbour, HexCoord, Piece, Terrain } from '@/board3d';
import { edgeHexIds, parseHex } from './board-geometry';
import { colourIndex, harbourRate } from './format';
import type { Target } from './targets';

// Translates the game's view into the plain data the 3D renderer draws. Ids are read as text (the UI imports no
// engine code); `tests/ui/board-data.test.ts` checks the positions against the engine's own topology.

type HexView = GameView['board']['hexes'][string];
const TERRAIN: Record<HexView['terrain'], Terrain> = {
  forest: 'timber',
  pasture: 'fleece',
  fields: 'grain',
  hills: 'clay',
  mountains: 'stone',
  desert: 'barren',
};
const TRADES: Record<
  Exclude<GameView['board']['harbours'][number]['kind'], 'generic'>,
  NonNullable<Harbour['resource']>
> = {
  lumber: 'timber',
  wool: 'fleece',
  grain: 'grain',
  brick: 'clay',
  ore: 'stone',
};
const PIECE = { road: 'road', settlement: 'camp', city: 'town' } as const;
const SPOT = /^[ve](-?\d+),(-?\d+)(NE|SE|E|N|S)$/;
/** N and S are corners of the named hex; the road directions start at that corner and run clockwise. */
const CORNER: Record<string, number> = { N: 0, S: 3, NE: 0, E: 1, SE: 2 };

/** The hex and corner behind a vertex or edge id. The hex may be sea; only the position counts. */
export function spotOf(id: string): { hex: HexCoord; corner: number } {
  const m = SPOT.exec(id);
  return {
    hex: { q: Number(m?.[1] ?? 0), r: Number(m?.[2] ?? 0) },
    corner: CORNER[m?.[3] ?? 'N'] ?? 0,
  };
}

/** Whether this piece stands on the vertex or edge. A road and a house can share the same hex and corner. */
export function standsOn(piece: Piece, id: string): boolean {
  const { hex, corner } = spotOf(id);
  return (
    (piece.kind === 'road') === id.startsWith('e') &&
    piece.corner === corner &&
    piece.hex.q === hex.q &&
    piece.hex.r === hex.r
  );
}

function harbourOf(view: GameView, harbour: GameView['board']['harbours'][number]): Harbour {
  const spot = spotOf(harbour.edge);
  const [own, other] = edgeHexIds(harbour.edge);
  // Seen from the land tile: the same edge is number k on one side and k + 3 on the other.
  const ownIsLand = own !== undefined && view.board.hexes[own] !== undefined;
  const place = ownIsLand
    ? { hex: spot.hex, edge: spot.corner }
    : { hex: parseHex(other ?? '') ?? spot.hex, edge: spot.corner + 3 };
  const ratio = harbourRate(view, harbour.kind);
  return harbour.kind === 'generic'
    ? { ...place, ratio }
    : { ...place, ratio, resource: TRADES[harbour.kind] };
}

/** Everything that stands on the board. `except` leaves out the settlement that a previewed city stands on. */
export function piecesOf(view: GameView, except: string | null = null): Piece[] {
  const seat = (id: keyof GameView['seats']) => colourIndex(view.seats[id]?.colour ?? 'c1') - 1;
  return [
    ...Object.entries(view.pieces.roads).map(([edge, owner]): Piece => ({
      kind: 'road',
      seat: seat(owner),
      ...spotOf(edge),
    })),
    ...Object.entries(view.pieces.buildings)
      .filter(([vertex]) => vertex !== except)
      .map(([vertex, b]): Piece => ({
        kind: b.kind === 'city' ? 'town' : 'camp',
        seat: seat(b.seat),
        ...spotOf(vertex),
      })),
  ];
}

/** The piece a player is about to place on a spot. */
export function previewPiece(view: GameView, target: Target): Piece | null {
  if (target.piece === 'robber' || view.forSeat === 'public') return null;
  return {
    kind: PIECE[target.piece],
    seat: colourIndex(view.seats[view.forSeat]?.colour ?? 'c1') - 1,
    ...spotOf(target.id),
  };
}

export function boardData(view: GameView): BoardData {
  return {
    tiles: Object.entries(view.board.hexes).flatMap(([id, cell]) => {
      const at = parseHex(id);
      return at === null ? [] : [{ ...at, terrain: TERRAIN[cell.terrain], token: cell.token }];
    }),
    pieces: piecesOf(view),
    harbours: view.board.harbours.map((h) => harbourOf(view, h)),
  };
}
