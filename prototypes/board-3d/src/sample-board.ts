import type { BoardTile, Harbour, Piece } from '../../../src/board3d';

// A fixed sample layout (the standard terrain and token mix, no adjacent 6 or 8). It is only here so
// the prototype has something to draw; the real board comes from the game engine.
export const SAMPLE_TILES: BoardTile[] = [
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

export const SAMPLE_PIECES: Piece[] = [
  { kind: 'camp', seat: 0, hex: { q: -1, r: 0 }, corner: 1 },
  { kind: 'road', seat: 0, hex: { q: -1, r: 0 }, corner: 1 },
  { kind: 'town', seat: 0, hex: { q: -1, r: 0 }, corner: 3 },
  { kind: 'camp', seat: 1, hex: { q: 1, r: -1 }, corner: 4 },
  { kind: 'road', seat: 1, hex: { q: 1, r: -1 }, corner: 3 },
  { kind: 'camp', seat: 2, hex: { q: 0, r: 1 }, corner: 0 },
  { kind: 'road', seat: 2, hex: { q: 0, r: 1 }, corner: 5 },
  { kind: 'camp', seat: 3, hex: { q: 1, r: 0 }, corner: 2 },
  { kind: 'town', seat: 3, hex: { q: 2, r: 0 }, corner: 5 },
];

// Nine harbours: four for any resource and one per resource, spaced 3-3-4 around the coast (board-generation.md).
export const SAMPLE_HARBOURS: Harbour[] = [
  { hex: { q: -1, r: -1 }, edge: 4, ratio: 3 },
  { hex: { q: 0, r: -2 }, edge: 5, ratio: 2, resource: 'timber' },
  { hex: { q: 1, r: -2 }, edge: 0, ratio: 3 },
  { hex: { q: 2, r: -1 }, edge: 0, ratio: 2, resource: 'fleece' },
  { hex: { q: 2, r: 0 }, edge: 1, ratio: 3 },
  { hex: { q: 1, r: 1 }, edge: 2, ratio: 2, resource: 'grain' },
  { hex: { q: -1, r: 2 }, edge: 2, ratio: 2, resource: 'clay' },
  { hex: { q: -2, r: 2 }, edge: 3, ratio: 3 },
  { hex: { q: -2, r: 1 }, edge: 4, ratio: 2, resource: 'stone' },
];
