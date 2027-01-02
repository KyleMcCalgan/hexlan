import { topologyOf } from '../board/topology';
import type { HexId, SeatId, VertexId } from '../ids';
import { legalRoadEdges, legalSettlementVertices, type Facts } from '../placement';
import { neutralsOf } from './seats';

/** Where pieces of the neutral colours may go, and other questions of the rules for two that public facts answer. */
export type NeutralPiece = 'road' | 'settlement';

export interface NeutralPlace {
  owner: SeatId;
  /** A corner or a side. */
  at: string;
}

/** Every place for a neutral piece, by the ordinary rules for the colour it belongs to. */
export function neutralPlaces(f: Facts, piece: NeutralPiece): NeutralPlace[] {
  return neutralsOf(f).flatMap((owner) =>
    (piece === 'road' ? legalRoadEdges(f, owner) : legalSettlementVertices(f, owner, false)).map(
      (at) => ({ owner, at }),
    ),
  );
}

/** What has to be placed when this is asked for: a road where no settlement fits, nothing where neither does. */
export function neutralPieceNow(f: Facts, piece: NeutralPiece): NeutralPiece | null {
  if (neutralPlaces(f, piece).length > 0) return piece;
  return piece === 'settlement' ? neutralPieceNow(f, 'road') : null;
}

/** Trade tokens that a settlement here brings: 2 at a desert, 1 at the coast, and both count (XR-14). */
export function tokensAt(f: Pick<Facts, 'board'>, vertex: VertexId): number {
  const { vertexHexes, isLand } = topologyOf(f.board);
  const land = (vertexHexes[vertex] ?? []).filter((h) => isLand[h] === true);
  const desert = land.some((h) => f.board.hexes[h]?.terrain === 'desert');
  return (desert ? 2 : 0) + (land.length < 3 ? 1 : 0);
}

/** Tokens one of the two actions costs: 1, or 2 for who is ahead. Hidden points do not count. */
export function tokenCost(f: Facts, seat: SeatId): number {
  const other = f.seatOrder.find((id) => id !== seat);
  return other !== undefined && f.vp(seat) > f.vp(other) ? 2 : 1;
}

/** Where a token may send the robber: a desert, or off the board (null) where no desert lies open (XR-13). */
export function robberHomes(f: Facts): (HexId | null)[] {
  const deserts = topologyOf(f.board).landHexes.filter(
    (h) => f.board.hexes[h]?.terrain === 'desert',
  );
  const homes: (HexId | null)[] = deserts.length > 0 ? deserts : [null];
  return homes.filter((h) => h !== f.robberHex);
}
