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

/** A space of the board without land (ADR-016). An object, so that it can carry more one day: fog, or a marker. */
export type SeaSpace = HexCoord;

export interface Piece {
  /** A ship lies on an edge, as a road does, but in the water. */
  kind: 'camp' | 'town' | 'road' | 'ship';
  /** 0..3 */
  seat: number;
  /** `#rrggbb`. Without one the piece has the classic colour of its seat. */
  colour?: string;
  hex: HexCoord;
  /** Corner 0 is N and runs clockwise; a road lies between `corner` and `corner + 1`. */
  corner: number;
  /** For a ship beside land: it lies off the edge, 1 away from the middle of `hex` and -1 towards it. */
  off?: 1 | -1;
  /** Pieces of a neutral colour have one light band across them, or two. */
  mark?: 1 | 2;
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
  /** Sea that belongs to the board. Without it the board is land only, and looks as it always has. */
  sea?: SeaSpace[];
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

/** How far a ship beside land lies from its edge, in tile sizes. `SHIP_OFF` of ui/board/sea.ts is the same. */
export const SHIP_OFF = 0.2;

/** Whether a piece lies along an edge. */
export const onEdge = ({ kind }: Piece): boolean => kind === 'road' || kind === 'ship';

/** Where a piece stands: a road or a ship in the middle of its edge, a house or city on its corner. */
export function pieceToWorld(piece: Piece, size: number): { x: number; z: number } {
  const a = cornerToWorld(piece.hex, piece.corner, size);
  if (!onEdge(piece)) return a;
  const b = cornerToWorld(piece.hex, (piece.corner + 1) % 6, size);
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  if (piece.off === undefined) return mid;
  const centre = hexToWorld(piece.hex, size);
  const k = (piece.off * SHIP_OFF * size) / Math.hypot(mid.x - centre.x, mid.z - centre.z);
  return { x: mid.x + (mid.x - centre.x) * k, z: mid.z + (mid.z - centre.z) * k };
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
