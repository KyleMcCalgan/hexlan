// Pure layout maths. No three.js and no game rules, so it is trivially testable and reusable.
// Pointy-top hexes in axial (q, r) coordinates, matching docs/03-game-engine/board-representation.md.

export interface HexCoord {
  q: number;
  r: number;
}

export type Terrain = 'timber' | 'fleece' | 'grain' | 'clay' | 'stone' | 'barren' | 'gold' | 'fog';

/** In place of a number that nobody has found yet: a question mark without dots. */
export const HIDDEN_NUMBER = 13;

/** What the renderer needs to draw one tile. The real game would map engine state to this. */
export interface BoardTile extends HexCoord {
  terrain: Terrain;
  /** Dice number, `HIDDEN_NUMBER`, or null for the barren tile. */
  token: number | null;
}

export interface Piece {
  kind: 'camp' | 'town' | 'road';
  /** 0..3 */
  seat: number;
  /** `#rrggbb`. Without one the piece has the classic colour of its seat. */
  colour?: string;
  hex: HexCoord;
  /** Corner 0 is N and runs clockwise; a road lies between `corner` and `corner + 1`. */
  corner: number;
}

export interface Harbour {
  hex: HexCoord;
  /** Edge facing the sea: 0 is the NE edge (corners 0-1) and runs clockwise. */
  edge: number;
  /** Cards given for one: the number on the sign. */
  ratio: number;
  /** What the harbour trades. Leave it out for one that takes any resource. */
  resource?: Exclude<Terrain, 'barren' | 'gold' | 'fog'>;
}

export interface BoardData {
  tiles: BoardTile[];
  pieces: Piece[];
  harbours: Harbour[];
}

/** World position (x, z) of a hex centre. Y is up. */
export function hexToWorld({ q, r }: HexCoord, size: number): { x: number; z: number } {
  return { x: size * Math.sqrt(3) * (q + r / 2), z: size * 1.5 * r };
}

/** World position of corner `k` (0 = N, clockwise) of a hex. */
export function cornerToWorld(hex: HexCoord, k: number, size: number): { x: number; z: number } {
  const c = hexToWorld(hex, size);
  const angle = ((-90 + 60 * k) * Math.PI) / 180;
  return { x: c.x + size * Math.cos(angle), z: c.z + size * Math.sin(angle) };
}

/** Where a piece stands: a road in the middle of its edge, a house or city on its corner. */
export function pieceToWorld(piece: Piece, size: number): { x: number; z: number } {
  const a = cornerToWorld(piece.hex, piece.corner, size);
  if (piece.kind !== 'road') return a;
  const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}

/** Number of probability dots for a dice number (2 and 12 have 1, 6 and 8 have 5). */
export function pipCount(value: number): number {
  return 6 - Math.abs(7 - value);
}

/** All hexes within `radius` of the origin (19 for radius 2). */
export function hexesWithin(radius: number): HexCoord[] {
  const out: HexCoord[] = [];
  for (let r = -radius; r <= radius; r += 1) {
    for (let q = -radius; q <= radius; q += 1) {
      if (Math.abs(q + r) <= radius) out.push({ q, r });
    }
  }
  return out;
}
