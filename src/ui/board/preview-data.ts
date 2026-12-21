// STATIC SAMPLE for the design preview only. The real board comes from the engine through a
// GameSession (P4-M2/M3); the UI never imports engine rules. Terrain ids are the neutral ids.
import type { HexCoord } from './geometry';

export type Terrain = 'lumber' | 'wool' | 'grain' | 'brick' | 'ore' | 'desert';
export type Seat = 1 | 2 | 3 | 4;

export interface PreviewHex extends HexCoord {
  terrain: Terrain;
  token: number | null;
}

export const PREVIEW_HEXES: PreviewHex[] = [
  { q: 0, r: -2, terrain: 'ore', token: 10 },
  { q: 1, r: -2, terrain: 'wool', token: 2 },
  { q: 2, r: -2, terrain: 'lumber', token: 9 },
  { q: -1, r: -1, terrain: 'grain', token: 12 },
  { q: 0, r: -1, terrain: 'brick', token: 6 },
  { q: 1, r: -1, terrain: 'wool', token: 4 },
  { q: 2, r: -1, terrain: 'brick', token: 10 },
  { q: -2, r: 0, terrain: 'lumber', token: 8 },
  { q: -1, r: 0, terrain: 'ore', token: 3 },
  { q: 0, r: 0, terrain: 'desert', token: null },
  { q: 1, r: 0, terrain: 'lumber', token: 11 },
  { q: 2, r: 0, terrain: 'grain', token: 3 },
  { q: -2, r: 1, terrain: 'brick', token: 5 },
  { q: -1, r: 1, terrain: 'wool', token: 8 },
  { q: 0, r: 1, terrain: 'grain', token: 4 },
  { q: 1, r: 1, terrain: 'wool', token: 11 },
  { q: -2, r: 2, terrain: 'grain', token: 5 },
  { q: -1, r: 2, terrain: 'lumber', token: 9 },
  { q: 0, r: 2, terrain: 'ore', token: 6 },
];

/** A piece on a corner (settlement, city) or on the edge between corner and corner + 1 (road) of a hex. */
export interface PreviewPiece {
  kind: 'settlement' | 'city' | 'road';
  seat: Seat;
  hex: HexCoord;
  corner: number;
}

export const PREVIEW_PIECES: PreviewPiece[] = [
  { kind: 'settlement', seat: 1, hex: { q: -1, r: 0 }, corner: 1 },
  { kind: 'road', seat: 1, hex: { q: -1, r: 0 }, corner: 1 },
  { kind: 'city', seat: 1, hex: { q: -1, r: 0 }, corner: 3 },
  { kind: 'settlement', seat: 2, hex: { q: 1, r: -1 }, corner: 4 },
  { kind: 'road', seat: 2, hex: { q: 1, r: -1 }, corner: 3 },
  { kind: 'settlement', seat: 3, hex: { q: 0, r: 1 }, corner: 0 },
  { kind: 'road', seat: 3, hex: { q: 0, r: 1 }, corner: 5 },
  { kind: 'settlement', seat: 4, hex: { q: 1, r: 0 }, corner: 2 },
  { kind: 'road', seat: 4, hex: { q: 1, r: 0 }, corner: 2 },
  { kind: 'city', seat: 4, hex: { q: 2, r: 0 }, corner: 5 },
];

export const SEATS: Seat[] = [1, 2, 3, 4];
export const TERRAINS: Terrain[] = ['lumber', 'wool', 'grain', 'brick', 'ore', 'desert'];
