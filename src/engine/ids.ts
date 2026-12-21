import { z } from 'zod';

/**
 * Stable ids shared by the engine, the protocol and the lobby.
 * Plain string-literal unions (not enums, not classes) so they are JSON-safe everywhere.
 * See docs/03-game-engine/game-state.md.
 */
export const SEAT_IDS = ['s0', 's1', 's2', 's3'] as const;
export type SeatId = (typeof SEAT_IDS)[number];
export const seatIdSchema = z.enum(SEAT_IDS);

/** Player colours. The UI pairs each with a shape and letter (docs/05-interface-and-design/design-system.md). */
export const COLOUR_IDS = ['c1', 'c2', 'c3', 'c4'] as const;
export type ColourId = (typeof COLOUR_IDS)[number];
export const colourIdSchema = z.enum(COLOUR_IDS);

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
