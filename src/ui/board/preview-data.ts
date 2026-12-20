// STATIC SAMPLE for the design preview only. The real board comes from the engine through a
// GameSession (P4-M2/M3); the UI never imports engine rules. Terrain ids are the neutral ids.
import type { HexCoord } from './geometry';

export type Terrain = 'timber' | 'fleece' | 'grain' | 'clay' | 'stone' | 'barren';
export type Seat = 1 | 2 | 3 | 4;

export interface PreviewHex extends HexCoord {
  terrain: Terrain;
  token: number | null;
}

export const PREVIEW_HEXES: PreviewHex[] = [
  { q: 0, r: -2, terrain: 'stone', token: 10 },
  { q: 1, r: -2, terrain: 'fleece', token: 2 },
  { q: 2, r: -2, terrain: 'timber', token: 9 },
  { q: -1, r: -1, terrain: 'grain', token: 12 },
  { q: 0, r: -1, terrain: 'clay', token: 6 },
  { q: 1, r: -1, terrain: 'fleece', token: 4 },
  { q: 2, r: -1, terrain: 'clay', token: 10 },
  { q: -2, r: 0, terrain: 'timber', token: 8 },
  { q: -1, r: 0, terrain: 'stone', token: 3 },
  { q: 0, r: 0, terrain: 'barren', token: null },
  { q: 1, r: 0, terrain: 'timber', token: 11 },
  { q: 2, r: 0, terrain: 'grain', token: 3 },
  { q: -2, r: 1, terrain: 'clay', token: 5 },
  { q: -1, r: 1, terrain: 'fleece', token: 8 },
  { q: 0, r: 1, terrain: 'grain', token: 4 },
  { q: 1, r: 1, terrain: 'fleece', token: 11 },
  { q: -2, r: 2, terrain: 'grain', token: 5 },
  { q: -1, r: 2, terrain: 'timber', token: 9 },
  { q: 0, r: 2, terrain: 'stone', token: 6 },
];

/** A piece on a corner (camp, town) or on the edge between corner and corner + 1 (road) of a hex. */
export interface PreviewPiece {
  kind: 'camp' | 'town' | 'road';
  seat: Seat;
  hex: HexCoord;
  corner: number;
}

export const PREVIEW_PIECES: PreviewPiece[] = [
  { kind: 'camp', seat: 1, hex: { q: -1, r: 0 }, corner: 1 },
  { kind: 'road', seat: 1, hex: { q: -1, r: 0 }, corner: 1 },
  { kind: 'town', seat: 1, hex: { q: -1, r: 0 }, corner: 3 },
  { kind: 'camp', seat: 2, hex: { q: 1, r: -1 }, corner: 4 },
  { kind: 'road', seat: 2, hex: { q: 1, r: -1 }, corner: 3 },
  { kind: 'camp', seat: 3, hex: { q: 0, r: 1 }, corner: 0 },
  { kind: 'road', seat: 3, hex: { q: 0, r: 1 }, corner: 5 },
  { kind: 'camp', seat: 4, hex: { q: 1, r: 0 }, corner: 2 },
  { kind: 'road', seat: 4, hex: { q: 1, r: 0 }, corner: 2 },
  { kind: 'town', seat: 4, hex: { q: 2, r: 0 }, corner: 5 },
];

export const SEATS: Seat[] = [1, 2, 3, 4];
export const TERRAINS: Terrain[] = ['timber', 'fleece', 'grain', 'clay', 'stone', 'barren'];
