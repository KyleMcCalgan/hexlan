import type { GameView } from '@/engine';
import type { BoardData, Harbour, HexCoord, Piece, Terrain } from '@/board3d';
import { ownerLook } from '../board/owner-look';
import { seaOf, shipSide } from '../board/sea';
import { CLASSIC_PAINTS, type Paints } from '../board/seat-paints';
import { edgeHexIds, parseHex } from './board-geometry';
import { harbourRate } from './format';
import type { AnyTarget } from './targets';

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
  gold: 'gold',
  unknown: 'fog',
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
const PIECE = { road: 'road', settlement: 'camp', city: 'town', ship: 'ship' } as const;
/** `HIDDEN_NUMBER` in board3d/layout.ts; a value of board3d would load the 3D board with this file. */
const HIDDEN = 13;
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
    (piece.kind === 'road' || piece.kind === 'ship') === id.startsWith('e') &&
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

/** What a player's pieces look like. */
function player(view: GameView, paints: Paints, id: keyof GameView['seats']) {
  const { seat, paint, mark } = ownerLook(view, paints, id);
  return { seat: seat - 1, colour: paint, ...(mark === null ? {} : { mark }) };
}

/** A ship on its edge, or beside it where there is land. */
function shipOn(view: GameView, edge: string): Pick<Piece, 'hex' | 'corner' | 'off'> {
  const side = shipSide(view, edge);
  return { ...spotOf(edge), ...(side === 0 ? {} : { off: side }) };
}

/**
 * Everything that stands on the board but the robber and the pirate. `except` leaves out the settlement that a
 * previewed city stands on, and the ship that has been picked up.
 */
export function piecesOf(
  view: GameView,
  paints: Paints,
  ...except: readonly (string | null)[]
): Piece[] {
  const of = (id: keyof GameView['seats']) => player(view, paints, id);
  return [
    ...Object.entries(view.pieces.roads).map(([edge, owner]): Piece => ({
      kind: 'road',
      ...of(owner),
      ...spotOf(edge),
    })),
    ...Object.entries(view.pieces.ships ?? {})
      .filter(([edge]) => !except.includes(edge))
      .map(([edge, owner]): Piece => ({ kind: 'ship', ...of(owner), ...shipOn(view, edge) })),
    ...Object.entries(view.pieces.buildings)
      .filter(([vertex]) => !except.includes(vertex))
      .map(([vertex, b]): Piece => ({
        kind: b.kind === 'city' ? 'town' : 'camp',
        ...of(b.seat),
        ...spotOf(vertex),
      })),
  ];
}

/** The piece a player is about to place on a spot. */
export function previewPiece(view: GameView, paints: Paints, target: AnyTarget): Piece | null {
  const { piece, id, take, seat = view.forSeat } = target;
  if (piece === 'robber' || piece === 'pirate' || take === true || seat === 'public') return null;
  return {
    kind: PIECE[piece],
    ...player(view, paints, seat),
    ...(piece === 'ship' ? shipOn(view, id) : spotOf(id)),
  };
}

/** The ship on this edge, as a piece; null without one. */
export function shipAt(view: GameView, paints: Paints, edge: string | null): Piece | null {
  const owner = edge === null ? undefined : view.pieces.ships?.[edge];
  if (edge === null || owner === undefined) return null;
  return { kind: 'ship', ...player(view, paints, owner), ...shipOn(view, edge) };
}

export function boardData(view: GameView, paints: Paints = CLASSIC_PAINTS): BoardData {
  return {
    tiles: Object.entries(view.board.hexes).flatMap(([id, cell]) => {
      const at = parseHex(id);
      const token = cell.tokenHidden === true ? HIDDEN : cell.token;
      return at === null ? [] : [{ ...at, terrain: TERRAIN[cell.terrain], token }];
    }),
    pieces: piecesOf(view, paints),
    harbours: view.board.harbours.map((h) => harbourOf(view, h)),
    ...(view.board.sea === undefined
      ? {}
      : { sea: seaOf(view).flatMap((id) => parseHex(id) ?? []) }),
  };
}
