import { z } from 'zod';
import {
  RESOURCES,
  edgeIdSchema,
  hexIdSchema,
  resourceSchema,
  terrainSchema,
  type HexId,
  type Resource,
  type Terrain,
} from '../ids';
import type { Rng } from '../rng';
import { defined } from '../util';
import { topology } from './topology';

/**
 * Deterministic board generation (docs/03-game-engine/board-generation.md). The same RNG continues
 * into the game, so the whole game is determined by the seed.
 */
export const boardSchema = z.strictObject({
  radius: z.literal(2),
  hexes: z.record(
    hexIdSchema,
    z.strictObject({ terrain: terrainSchema, token: z.number().int().min(2).max(12).nullable() }),
  ),
  harbours: z
    .array(
      z.strictObject({
        edge: edgeIdSchema,
        kind: z.union([z.literal('generic'), resourceSchema]),
      }),
    )
    .length(9),
});
export type Board = z.infer<typeof boardSchema>;
export type HarbourKind = 'generic' | Resource;

export interface BoardOptions {
  layout: 'random' | 'beginner';
  balance: 'standard' | 'strict';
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
  const t = topology();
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

export function generateBoard(rng: Rng, options: BoardOptions): Board {
  const t = topology();
  const hexes: Board['hexes'] = {};
  if (options.layout === 'beginner') {
    t.hexes.forEach((h, i) => {
      hexes[h] = {
        terrain: defined(BEGINNER_TERRAIN[i]),
        token: BEGINNER_TOKENS[i] ?? null,
      };
    });
    return { radius: 2, hexes, harbours: harboursOf(BEGINNER_HARBOURS) };
  }
  const order = rng.shuffle(TERRAIN_BAG);
  const terrain: Record<HexId, Terrain> = {};
  t.hexes.forEach((h, i) => {
    terrain[h] = defined(order[i]);
  });
  const tokens = placeTokens(rng, terrain, options.balance);
  for (const h of t.hexes) hexes[h] = { terrain: defined(terrain[h]), token: tokens[h] ?? null };
  return { radius: 2, hexes, harbours: placeHarbours(rng) };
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
