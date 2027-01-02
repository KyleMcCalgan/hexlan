import { z } from 'zod';
import { suppliesSchema } from '../config/supplies';
import {
  TERRAINS,
  edgeIdSchema,
  hexIdSchema,
  secretIdSchema,
  type EdgeId,
  type HexId,
  type OrdinaryTerrain,
} from '../ids';
import { apportion } from '../util';
import { hexId, topology } from './topology';

/**
 * A map somebody has drawn (D-084): only the shape of the land and where harbours stand. Terrain, numbers and the
 * kinds of harbour are drawn anew for every game (docs/03-game-engine/board-generation.md). Small enough to travel
 * with the rules of a lobby. Land may be in several pieces; nobody can cross between them.
 */
export const MAP_LIMITS = {
  minTiles: 10,
  maxTiles: 60,
  maxPorts: 30,
  /** Rows and columns from one end of the map to the other, so that it can be read on a phone. */
  maxSpan: 15,
  nameLength: 40,
  tagLength: 20,
  maxTags: 8,
} as const;

const text = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^\P{Cc}*$/u, 'no control characters');
export const mapNameSchema = text(MAP_LIMITS.nameLength).refine((s) => s.trim() !== '', {
  error: 'a map needs a name',
});

/**
 * What nobody can see until somebody builds beside it (D-129): the land, the numbers or both. Without fog there is no
 * such field at all, as in every game before it.
 */
export const fogSchema = z
  .strictObject({ tiles: z.literal(true).optional(), numbers: z.literal(true).optional() })
  .refine((f) => f.tiles === true || f.numbers === true, { error: 'fog has to hide something' });
export type Fog = z.infer<typeof fogSchema>;

const shapeFields = {
  tiles: z.array(hexIdSchema).max(MAP_LIMITS.maxTiles),
  ports: z.array(edgeIdSchema).max(MAP_LIMITS.maxPorts),
  /** The tiles that begin in fog (D-131). Left out when there are none. */
  fogged: z.array(hexIdSchema).min(1).max(MAP_LIMITS.maxTiles).optional(),
};

export const gameMapSchema = z
  .strictObject({
    /** The same on every phone that keeps this map. */
    id: secretIdSchema,
    name: mapNameSchema,
    /** Who has drawn it, as they were called then. */
    author: text(80),
    tags: z.array(text(MAP_LIMITS.tagLength).min(1)).max(MAP_LIMITS.maxTags),
    ...shapeFields,
    /** Amounts that play well on this map. Picking the map brings them along. */
    supplies: suppliesSchema.optional(),
    /**
     * What the tiles in `fogged` hide. Without that list, as in maps drawn before D-131, it is for the whole map, and
     * picking the map turns it on in the rules.
     */
    fog: fogSchema.optional(),
  })
  .superRefine((m, ctx) => {
    for (const issue of mapIssues(m)) ctx.addIssue({ code: 'custom', message: issue });
    const fogged = new Set(m.fogged);
    if (m.fogged !== undefined && m.fog === undefined)
      ctx.addIssue({ code: 'custom', message: 'FOG_HIDES_NOTHING' });
    if (fogged.size !== (m.fogged?.length ?? 0) || [...fogged].some((h) => !m.tiles.includes(h)))
      ctx.addIssue({ code: 'custom', message: 'FOG_NOT_ON_LAND' });
  });
export type GameMap = z.infer<typeof gameMapSchema>;
export type MapShape = Pick<GameMap, 'tiles' | 'ports' | 'fogged'>;

/** The tiles of a map that begin in fog, also of one from before D-131, whose fog is for all of them. */
export const fogOfMap = (map: GameMap): readonly HexId[] =>
  map.fogged ?? (map.fog === undefined ? [] : map.tiles);

/** Fog for the whole board that comes with a map into the rules: only maps from before D-131 have it. */
export const wholeFog = (map: GameMap | undefined): Fog | undefined =>
  map?.fogged === undefined ? map?.fog : undefined;

export type MapIssue =
  | 'TOO_FEW_TILES'
  | 'TOO_MANY_TILES'
  | 'TOO_WIDE'
  | 'SAME_TILE_TWICE'
  | 'TOO_MANY_PORTS'
  | 'PORT_NOT_ON_COAST'
  | 'PORTS_TOO_CLOSE';

const HEX = /^h(-?\d+),(-?\d+)$/;
const EDGE = /^e(-?\d+),(-?\d+)(NE|E|SE)$/;
const coordOf = (id: HexId): { q: number; r: number } => {
  const m = HEX.exec(id);
  return { q: Number(m?.[1] ?? 0), r: Number(m?.[2] ?? 0) };
};

/** The two hexes beside an edge, land or sea. */
function sidesOf(edge: EdgeId): [HexId, HexId] {
  const m = EDGE.exec(edge);
  const q = Number(m?.[1] ?? 0);
  const r = Number(m?.[2] ?? 0);
  const other: Record<string, HexId> = {
    NE: hexId(q + 1, r - 1),
    E: hexId(q + 1, r),
    SE: hexId(q, r + 1),
  };
  return [hexId(q, r), other[m?.[3] ?? 'E'] ?? hexId(q, r)];
}

function span(values: readonly number[]): { min: number; max: number } {
  return { min: Math.min(...values), max: Math.max(...values) };
}

function tooWide(tiles: readonly HexId[]): boolean {
  if (tiles.length === 0) return false;
  const at = tiles.map(coordOf);
  const rows = span(at.map((c) => c.r));
  // Half tiles from the left: a row is shifted by half a tile against the next.
  const columns = span(at.map((c) => 2 * c.q + c.r));
  return (
    rows.max - rows.min + 1 > MAP_LIMITS.maxSpan ||
    (columns.max - columns.min) / 2 + 1 > MAP_LIMITS.maxSpan
  );
}

/**
 * Where harbours can stand next to those there are already: on the coast, never at one corner with another and never
 * two on one hex of water, because their docks and signs would cover each other.
 */
export function freePortPlaces(shape: MapShape): EdgeId[] {
  const t = topology(shape.tiles);
  const land = new Set(shape.tiles);
  const water = (e: EdgeId) => sidesOf(e).find((h) => !land.has(h)) ?? '';
  const corners = new Set(shape.ports.flatMap((e) => t.edgeVertices[e] ?? []));
  const waters = new Set(shape.ports.map(water));
  return t.coast.filter(
    (e) => !(t.edgeVertices[e] ?? []).some((v) => corners.has(v)) && !waters.has(water(e)),
  );
}

/** Why nobody can play on this map; empty when they can. */
export function mapIssues(shape: MapShape): MapIssue[] {
  const { tiles, ports } = shape;
  const issues: MapIssue[] = [];
  if (tiles.length < MAP_LIMITS.minTiles) issues.push('TOO_FEW_TILES');
  if (tiles.length > MAP_LIMITS.maxTiles) issues.push('TOO_MANY_TILES');
  if (new Set(tiles).size !== tiles.length) issues.push('SAME_TILE_TWICE');
  if (tooWide(tiles)) issues.push('TOO_WIDE');
  if (ports.length > MAP_LIMITS.maxPorts) issues.push('TOO_MANY_PORTS');
  const coast = new Set(topology(tiles).coast);
  if (ports.some((e) => !coast.has(e))) issues.push('PORT_NOT_ON_COAST');
  else if (ports.some((e, i) => !freePortPlaces({ tiles, ports: ports.slice(0, i) }).includes(e)))
    issues.push('PORTS_TOO_CLOSE');
  return issues;
}

/**
 * The same shape with its middle at the origin and in a fixed order, so that a map drawn anywhere on the grid is equal
 * to one drawn elsewhere, and the board stands in the middle of the screen.
 */
export function centredShape(shape: MapShape): MapShape {
  if (shape.tiles.length === 0) return { tiles: [], ports: [] };
  const at = shape.tiles.map(coordOf);
  const rows = span(at.map((c) => c.r));
  const r0 = Math.round((rows.min + rows.max) / 2);
  const columns = span(at.map((c) => 2 * c.q + c.r));
  const q0 = Math.round(((columns.min + columns.max) / 2 - r0) / 2);
  const move = (c: { q: number; r: number }) => hexId(c.q - q0, c.r - r0);
  const tiles = topology(at.map(move)).hexes;
  const ports = shape.ports.map((e) => {
    const m = EDGE.exec(e);
    return `e${Number(m?.[1] ?? 0) - q0},${Number(m?.[2] ?? 0) - r0}${m?.[3] ?? 'E'}`;
  });
  const fogged = new Set(shape.fogged?.map((h) => move(coordOf(h))));
  return {
    tiles,
    ports: ports.sort(),
    ...(fogged.size === 0 ? {} : { fogged: tiles.filter((h) => fogged.has(h)) }),
  };
}

/** Terrain in the standard shares: 4 forest, 4 pasture, 4 fields, 3 hills and 3 mountains to one desert. */
const LAND: readonly Exclude<OrdinaryTerrain, 'desert'>[] = [
  'forest',
  'pasture',
  'fields',
  'hills',
  'mountains',
];
const LAND_WEIGHTS = [4, 4, 4, 3, 3];

export function desertCount(tiles: number): number {
  return tiles === 0 ? 0 : Math.max(1, Math.round(tiles / 19));
}

/** How many tiles of each terrain a game on this many tiles gets. `order` says which kinds win a tie. */
export function terrainCounts(
  tiles: number,
  order?: readonly number[],
): Record<OrdinaryTerrain, number> {
  const desert = desertCount(tiles);
  const counts = apportion(tiles - desert, LAND_WEIGHTS, order);
  const out = Object.fromEntries(TERRAINS.map((t) => [t, 0])) as Record<OrdinaryTerrain, number>;
  LAND.forEach((t, i) => (out[t] = counts[i] ?? 0));
  out.desert = desert;
  return out;
}

/** The same for people: `min` for sure, `max` when the draw gives this kind one of the tiles left over. */
export function terrainRange(tiles: number): Record<OrdinaryTerrain, { min: number; max: number }> {
  const draws = LAND.map((_, i) => {
    const order = LAND.map((_t, k) => (k + i) % LAND.length);
    return terrainCounts(tiles, order);
  });
  return Object.fromEntries(TERRAINS.map((t) => [t, span(draws.map((d) => d[t]))])) as Record<
    OrdinaryTerrain,
    { min: number; max: number }
  >;
}

/** Number tokens in the standard shares: one 2 and one 12 to two of every other number. */
export const TOKEN_VALUES = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] as const;
export function tokenCounts(tiles: number, order?: readonly number[]): number[] {
  const weights = TOKEN_VALUES.map((v) => (v === 2 || v === 12 ? 1 : 2));
  return apportion(tiles, weights, order);
}

/** Half of the harbours, or one more, take one resource only; the others take any. Nine give 5 and 4 as on the standard board. */
export function specificPorts(ports: number): number {
  return Math.ceil(ports / 2);
}

/**
 * About how many houses fit on the land under the distance rule. A guide for the editor: with few for each player the
 * board is full before somebody has won.
 */
export function buildingSpots(tiles: readonly HexId[]): number {
  const t = topology(tiles);
  const free = new Set(t.vertices);
  let spots = 0;
  // Corners with few free neighbours first: that leaves the most room.
  while (free.size > 0) {
    let best = '';
    let least = 4;
    for (const v of free) {
      const n = (t.vertexNeighbours[v] ?? []).filter((x) => free.has(x)).length;
      if (n < least) [best, least] = [v, n];
    }
    spots += 1;
    free.delete(best);
    for (const n of t.vertexNeighbours[best] ?? []) free.delete(n);
  }
  return spots;
}
