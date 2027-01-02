import { z } from 'zod';

/**
 * Stable ids shared by the engine, the protocol and the lobby.
 * Plain string-literal unions (not enums, not classes) so they are JSON-safe everywhere.
 * See docs/03-game-engine/game-state.md.
 */
export const SEAT_IDS = ['s0', 's1', 's2', 's3'] as const;
export type SeatId = (typeof SEAT_IDS)[number];
export const seatIdSchema = z.enum(SEAT_IDS);

/** What tells players apart besides their paint: the UI gives each a shape (docs/05-interface-and-design/design-system.md). */
export const COLOUR_IDS = ['c1', 'c2', 'c3', 'c4'] as const;
export type ColourId = (typeof COLOUR_IDS)[number];
export const colourIdSchema = z.enum(COLOUR_IDS);

/** The colour a player has chosen for their pieces, as `#rrggbb` (D-090). No rule looks at it; a finished game keeps it. */
export const paintSchema = z.string().regex(/^#[0-9a-f]{6}$/, 'bad colour');

/** Internal resource ids; the UI shows Brick, Lumber, Wool, Grain, Ore (D-052). */
export const RESOURCES = ['brick', 'lumber', 'wool', 'grain', 'ore'] as const;
export type Resource = (typeof RESOURCES)[number];
export const resourceSchema = z.enum(RESOURCES);

/** The seed that names one board and shuffle; the host creates it from a secure random source. */
export const seedSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,64}$/, 'seed must be 8 to 64 URL-safe characters');
export type SeedString = z.infer<typeof seedSchema>;

/**
 * A 128-bit random value as unpadded base64url (22 characters). Used for session ids and seat tokens.
 * The engine only checks the shape; the session layer creates the value with a secure RNG.
 */
export const secretIdSchema = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/, 'bad id shape');
export type SecretId = z.infer<typeof secretIdSchema>;

/** Board ids (docs/03-game-engine/board-representation.md). Plain strings so state stays JSON. */
export const hexIdSchema = z.string().regex(/^h-?\d+,-?\d+$/);
export const vertexIdSchema = z.string().regex(/^v-?\d+,-?\d+[NS]$/);
export const edgeIdSchema = z.string().regex(/^e-?\d+,-?\d+(NE|E|SE)$/);
export type HexId = string;
export type VertexId = string;
export type EdgeId = string;

/** The terrain of Classic, which drawn maps and the standard island are made of. */
export const TERRAINS = ['forest', 'pasture', 'fields', 'hills', 'mountains', 'desert'] as const;
export type OrdinaryTerrain = (typeof TERRAINS)[number];
/** With the gold of the Seas rules (ADR-016). The sea is not terrain: `Board.sea`. */
export const LAND_TERRAINS = [...TERRAINS, 'gold'] as const;
export type Terrain = (typeof LAND_TERRAINS)[number];
export const terrainSchema = z.enum(LAND_TERRAINS);

/** The resource each terrain produces. Desert: none; gold: none of its own, whoever builds there chooses. */
export const TERRAIN_RESOURCE: Record<Terrain, Resource | null> = {
  forest: 'lumber',
  pasture: 'wool',
  fields: 'grain',
  hills: 'brick',
  mountains: 'ore',
  desert: null,
  gold: null,
};

/** Terrain as a player sees it: `unknown` lies in fog (D-129). */
export const seenTerrainSchema = z.enum([...LAND_TERRAINS, 'unknown']);
export type SeenTerrain = z.infer<typeof seenTerrainSchema>;
/** What a tile is seen to produce; nothing is known of one in fog. */
export const SEEN_RESOURCE: Record<SeenTerrain, Resource | null> = {
  ...TERRAIN_RESOURCE,
  unknown: null,
};

export const DEV_CARD_TYPES = [
  'knight',
  'victory_point',
  'road_building',
  'year_of_plenty',
  'monopoly',
] as const;
export type DevCardType = (typeof DEV_CARD_TYPES)[number];
export const devCardTypeSchema = z.enum(DEV_CARD_TYPES);

export type Hand = Record<Resource, number>;
