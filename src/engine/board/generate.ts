import { z } from 'zod';
import {
  RESOURCES,
  TERRAINS,
  edgeIdSchema,
  hexIdSchema,
  resourceSchema,
  seenTerrainSchema,
  terrainSchema,
  type HexId,
  type Resource,
  type Terrain,
} from '../ids';
import type { Rng } from '../rng';
import { defined } from '../util';
import {
  MAP_LIMITS,
  TOKEN_VALUES,
  specificPorts,
  terrainCounts,
  tokenCounts,
  type MapShape,
} from './map';
import { topology } from './topology';

/**
 * Deterministic board generation (docs/03-game-engine/board-generation.md). The same RNG continues
 * into the game, so the whole game is determined by the seed.
 */
export const boardSchema = z.strictObject({
  hexes: z
    .record(
      hexIdSchema,
      z.strictObject({ terrain: terrainSchema, token: z.number().int().min(2).max(12).nullable() }),
    )
    .refine((h) => Object.keys(h).length <= MAP_LIMITS.maxTiles, { error: 'too many tiles' }),
  harbours: z
    .array(
      z.strictObject({
        edge: edgeIdSchema,
        kind: z.union([z.literal('generic'), resourceSchema]),
      }),
    )
    .max(MAP_LIMITS.maxPorts),
  /** Hexes of water, with the Seas rules only (ADR-016). */
  sea: z.array(hexIdSchema).min(1).max(MAP_LIMITS.maxTiles).optional(),
});
export type Board = z.infer<typeof boardSchema>;

/** The board as the players see it: in fog the land, the number or both are left out (D-129, ../fog.ts). */
export const seenBoardSchema = z.strictObject({
  hexes: z
    .record(
      hexIdSchema,
      z.strictObject({
        terrain: seenTerrainSchema,
        token: z.number().int().min(2).max(12).nullable(),
        /** There may be a number here that nobody has found yet. */
        tokenHidden: z.literal(true).optional(),
      }),
    )
    .refine((h) => Object.keys(h).length <= MAP_LIMITS.maxTiles, { error: 'too many tiles' }),
  harbours: boardSchema.shape.harbours,
  sea: boardSchema.shape.sea,
});
export type SeenBoard = z.infer<typeof seenBoardSchema>;
export type HarbourKind = 'generic' | Resource;

export interface BoardOptions {
  layout: 'random' | 'beginner' | 'custom';
  balance: 'standard' | 'strict';
  /** Two tiles of the same terrain never touch (D-120). Left out: they may, as in every game before it. */
  terrainApart?: true | undefined;
  /** The land and the places of the harbours, for `custom`. */
  map?: MapShape | undefined;
}

const TERRAIN_BAG: Terrain[] = [
  ...Array<Terrain>(4).fill('forest'),
  ...Array<Terrain>(4).fill('pasture'),
  ...Array<Terrain>(4).fill('fields'),
  ...Array<Terrain>(3).fill('hills'),
  ...Array<Terrain>(3).fill('mountains'),
  'desert',
];
const TOKEN_BAG = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
/** The harbour frame (D-080): places on `topology().coastRing`. Only the kinds are shuffled. */
const HARBOUR_PLACES = [2, 6, 9, 12, 16, 19, 22, 26, 29];
const MAX_QUICK_TRIES = 200;
const MAX_TOTAL_TRIES = 200_000;

/**
 * Our own hand-balanced first-game layout, in hex order sorted by (r, q). Not copied from anywhere.
 * `null` is the desert.
 */
const BEGINNER_TERRAIN: Terrain[] = [
  'mountains',
  'pasture',
  'forest',
  'fields',
  'hills',
  'pasture',
  'fields',
  'forest',
  'mountains',
  'desert',
  'fields',
  'hills',
  'pasture',
  'forest',
  'hills',
  'mountains',
  'pasture',
  'fields',
  'forest',
];
/** The same island with no two tiles of one terrain next to each other (D-120); the numbers stay where they are. */
const BEGINNER_TERRAIN_APART: Terrain[] = [
  'mountains',
  'pasture',
  'fields',
  'fields',
  'hills',
  'mountains',
  'forest',
  'forest',
  'pasture',
  'desert',
  'fields',
  'pasture',
  'hills',
  'forest',
  'hills',
  'mountains',
  'pasture',
  'fields',
  'forest',
];
const BEGINNER_TOKENS: (number | null)[] = [
  5,
  6,
  3,
  8,
  10,
  2,
  9,
  4,
  11,
  null,
  5,
  12,
  9,
  3,
  4,
  6,
  8,
  10,
  11,
];
const BEGINNER_HARBOURS: HarbourKind[] = [
  'generic',
  'wool',
  'generic',
  'grain',
  'ore',
  'generic',
  'lumber',
  'brick',
  'generic',
];

function isRed(token: number | null | undefined): boolean {
  return token === 6 || token === 8;
}

/** True when no two adjacent land hexes break the balance rule. */
export function tokensBalanced(
  tokens: Record<HexId, number | null>,
  balance: 'standard' | 'strict',
): boolean {
  const t = topology(Object.keys(tokens));
  for (const h of t.hexes) {
    const a = tokens[h];
    if (a === null || a === undefined) continue;
    for (const n of t.hexNeighbours[h] ?? []) {
      if (n <= h) continue;
      const b = tokens[n];
      if (b === null || b === undefined) continue;
      if (isRed(a) && isRed(b)) return false;
      if (balance === 'strict' && a === b) return false;
    }
  }
  return true;
}

function placeTokens(
  rng: Rng,
  terrain: Record<HexId, Terrain>,
  balance: 'standard' | 'strict',
): Record<HexId, number | null> {
  const t = topology();
  const land = t.hexes.filter((h) => terrain[h] !== 'desert');
  for (let tries = 0; tries < MAX_TOTAL_TRIES; tries += 1) {
    const bag = rng.shuffle(TOKEN_BAG);
    const tokens: Record<HexId, number | null> = {};
    for (const h of t.hexes) tokens[h] = null;
    land.forEach((h, i) => {
      tokens[h] = bag[i] ?? null;
    });
    if (tokensBalanced(tokens, balance)) return tokens;
    // After MAX_QUICK_TRIES the loop simply keeps sampling from the same generator: still
    // deterministic, and strict balance (2.5% acceptance) is found long before the cap.
    if (tries === MAX_QUICK_TRIES) continue;
  }
  throw new Error('board generation: no balanced token layout found');
}

function placeHarbours(rng: Rng): Board['harbours'] {
  const kinds = rng.shuffle<HarbourKind>([
    'generic',
    'generic',
    'generic',
    'generic',
    ...RESOURCES,
  ]);
  return harboursOf(kinds);
}

function harboursOf(kinds: readonly HarbourKind[]): Board['harbours'] {
  const ring = topology().coastRing;
  return HARBOUR_PLACES.map((at, i) => ({ edge: defined(ring[at]), kind: defined(kinds[i]) }));
}

/** True when no two tiles of the same terrain touch. */
export function terrainsApart(hexes: Readonly<Record<HexId, { terrain: Terrain }>>): boolean {
  const t = topology(Object.keys(hexes));
  return t.hexes.every((h) =>
    (t.hexNeighbours[h] ?? []).every((n) => hexes[n]?.terrain !== hexes[h]?.terrain),
  );
}

/**
 * Shuffles the bag over the places so that no two neighbours clash. Drawing until a whole layout fits would take for
 * ever: one island in 2,000 has no two tiles of one terrain together, and hardly any big map fits by itself. So a draw
 * is repaired instead: places that clash swap with others as long as that does not make it worse.
 */
function shuffleApart<T>(
  rng: Rng,
  places: readonly HexId[],
  bag: readonly T[],
  clash: (a: T, b: T) => boolean,
): Record<HexId, T> {
  const t = topology(places);
  const at: Record<HexId, T> = {};
  const wrong = (h: HexId): number =>
    (t.hexNeighbours[h] ?? []).filter((n) => clash(defined(at[h]), defined(at[n]))).length;
  for (let round = 0; round < 50; round += 1) {
    rng.shuffle(bag).forEach((v, i) => (at[defined(places[i])] = v));
    for (let step = 0; step < 4_000; step += 1) {
      const bad = places.filter((h) => wrong(h) > 0);
      if (bad.length === 0) return at;
      const a = defined(bad[rng.int(bad.length)]);
      const b = defined(places[rng.int(places.length)]);
      const before = wrong(a) + wrong(b);
      const swap = () => ([at[a], at[b]] = [defined(at[b]), defined(at[a])]);
      swap();
      if (wrong(a) + wrong(b) > before) swap();
    }
  }
  // Not reached (tested on every kind of land): no terrain has more than a quarter of the tiles and 6 and 8 are at most
  // a third of the numbers, while a third of any land never touches (three colours).
  return at;
}

/** One of the two tiles must get another number. */
function clash(a: number, b: number, balance: 'standard' | 'strict'): boolean {
  return (isRed(a) && isRed(b)) || (balance === 'strict' && a === b);
}

/** Numbers for land of any shape. */
function placeTokensOnMap(
  rng: Rng,
  land: readonly HexId[],
  balance: 'standard' | 'strict',
): Record<HexId, number> {
  const counts = tokenCounts(land.length, rng.shuffle(TOKEN_VALUES.map((_, i) => i)));
  const bag = TOKEN_VALUES.flatMap((v, i) => Array<number>(counts[i] ?? 0).fill(v));
  return shuffleApart(rng, land, bag, (a, b) => clash(a, b, balance));
}

/** The bag of terrain over the tiles: any way it falls, or with the same terrain apart. */
function placeTerrain(
  rng: Rng,
  tiles: readonly HexId[],
  bag: readonly Terrain[],
  apart: boolean,
): Record<HexId, Terrain> {
  if (apart) return shuffleApart(rng, tiles, bag, (a, b) => a === b);
  const order = rng.shuffle(bag);
  return Object.fromEntries(tiles.map((h, i) => [h, defined(order[i])]));
}

/** Terrain, numbers and harbours for a drawn map, all in the shares of the standard board (D-084). */
function generateOnMap(
  rng: Rng,
  map: MapShape,
  balance: 'standard' | 'strict',
  apart: boolean,
): Board {
  const { hexes: tiles } = topology(map.tiles);
  const counts = terrainCounts(tiles.length, rng.shuffle([0, 1, 2, 3, 4]));
  const bag = TERRAINS.flatMap((t) => Array<Terrain>(counts[t]).fill(t));
  const terrain = placeTerrain(rng, tiles, bag, apart);
  const land = tiles.filter((h) => terrain[h] !== 'desert');
  const tokens = placeTokensOnMap(rng, land, balance);
  const hexes: Board['hexes'] = {};
  for (const h of tiles) hexes[h] = { terrain: defined(terrain[h]), token: tokens[h] ?? null };

  const specific = specificPorts(map.ports.length);
  const kinds: HarbourKind[] = Array<HarbourKind>(map.ports.length - specific).fill('generic');
  // No resource twice before every one has been there.
  while (kinds.length < map.ports.length)
    kinds.push(...rng.shuffle([...RESOURCES]).slice(0, map.ports.length - kinds.length));
  const shuffled = rng.shuffle(kinds);
  const harbours = [...map.ports].sort().map((edge, i) => ({ edge, kind: defined(shuffled[i]) }));
  return { hexes, harbours };
}

/** Terrain dealt over these tiles, any way it falls. */
export const dealTerrain = (rng: Rng, tiles: readonly HexId[], bag: readonly Terrain[]) =>
  placeTerrain(rng, tiles, bag, false);

/** These numbers dealt over these tiles, with red ones apart, and equal ones too if the rules say so. */
export const dealTokens = (
  rng: Rng,
  land: readonly HexId[],
  bag: readonly number[],
  balance: 'standard' | 'strict',
): Record<HexId, number> => shuffleApart(rng, land, bag, (a, b) => clash(a, b, balance));

export function generateBoard(rng: Rng, options: BoardOptions): Board {
  const apart = options.terrainApart === true;
  if (options.layout === 'custom' && options.map !== undefined)
    return generateOnMap(rng, options.map, options.balance, apart);
  const t = topology();
  const hexes: Board['hexes'] = {};
  if (options.layout === 'beginner') {
    const terrain = apart ? BEGINNER_TERRAIN_APART : BEGINNER_TERRAIN;
    t.hexes.forEach((h, i) => {
      hexes[h] = {
        terrain: defined(terrain[i]),
        token: BEGINNER_TOKENS[i] ?? null,
      };
    });
    return { hexes, harbours: harboursOf(BEGINNER_HARBOURS) };
  }
  const terrain = placeTerrain(rng, t.hexes, TERRAIN_BAG, apart);
  const tokens = placeTokens(rng, terrain, options.balance);
  for (const h of t.hexes) hexes[h] = { terrain: defined(terrain[h]), token: tokens[h] ?? null };
  return { hexes, harbours: placeHarbours(rng) };
}

/** Why a board is invalid, or an empty list (the fairness checks of board-generation.md). */
export function validateBoard(board: Board, balance: 'standard' | 'strict' = 'standard'): string[] {
  const t = topology();
  const problems: string[] = [];
  const hexIds = Object.keys(board.hexes).sort();
  if (hexIds.join('|') !== [...t.hexes].sort().join('|')) problems.push('hex set');
  const terrainCount: Record<string, number> = {};
  const tokenCount: Record<number, number> = {};
  for (const h of t.hexes) {
    const cell = board.hexes[h];
    if (cell === undefined) continue;
    terrainCount[cell.terrain] = (terrainCount[cell.terrain] ?? 0) + 1;
    if (cell.terrain === 'desert' && cell.token !== null) problems.push('desert token');
    if (cell.terrain !== 'desert' && cell.token === null) problems.push('missing token');
    if (cell.token !== null) tokenCount[cell.token] = (tokenCount[cell.token] ?? 0) + 1;
  }
  const expectTerrain = { forest: 4, pasture: 4, fields: 4, hills: 3, mountains: 3, desert: 1 };
  for (const [k, n] of Object.entries(expectTerrain)) {
    if (terrainCount[k] !== n) problems.push(`terrain ${k}`);
  }
  for (const n of [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]) {
    const want = n === 2 || n === 12 ? 1 : 2;
    if (tokenCount[n] !== want) problems.push(`token ${n}`);
  }
  const tokens: Record<HexId, number | null> = {};
  for (const h of t.hexes) tokens[h] = board.hexes[h]?.token ?? null;
  if (!tokensBalanced(tokens, balance === 'strict' ? 'strict' : 'standard'))
    problems.push('token balance');
  const frame = HARBOUR_PLACES.map((at) => t.coastRing[at]);
  if (new Set(board.harbours.map((hb) => hb.edge)).size !== frame.length)
    problems.push('harbours share an edge');
  const kinds: Record<string, number> = {};
  for (const hb of board.harbours) {
    if (!frame.includes(hb.edge)) problems.push(`harbour outside the frame ${hb.edge}`);
    kinds[hb.kind] = (kinds[hb.kind] ?? 0) + 1;
  }
  if (kinds.generic !== 4) problems.push('generic harbours');
  for (const r of RESOURCES) if (kinds[r] !== 1) problems.push(`harbour ${r}`);
  return problems;
}
