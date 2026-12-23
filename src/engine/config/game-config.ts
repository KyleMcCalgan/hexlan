import { z } from 'zod';
import { RESOURCES, type Resource } from '../ids';
import { RULES_VERSION } from '../version';

/**
 * GameConfig: every rule option a host can set in the lobby. Frozen at game start.
 * Specification: docs/03-game-engine/configurable-rules.md and docs/03-game-engine/two-player-rules.md.
 * Unknown keys are rejected, not ignored.
 */
export const CONFIG_SCHEMA_VERSION = 1;

/** Cards of each resource in the whole game (docs/03-game-engine/resource-system.md). */
export const BANK_SUPPLY = 19;

/** Allowed ranges. The UI shows only these values. */
export const CONFIG_RANGES = {
  /** Everybody starts with 2 points, and the pieces, awards and cards of one player give 22 at most. */
  victoryTarget: { min: 3, max: 20, default: 10 },
  /** The most cards that are safe on a 7: whoever holds more gives up half of them. */
  discardLimit: { min: 5, max: 12, default: 7 },
  longestRoadMin: { min: 3, max: 8, default: 5 },
  largestArmyMin: { min: 2, max: 6, default: 3 },
  /** Turn timer (D-077): seconds to roll the dice, and for the rest of a turn. */
  rollSeconds: { min: 3, max: 30, default: 7 },
  turnSeconds: { min: 15, max: 300, default: 60 },
  /** Cards to give for one at a harbour (D-080): any resource, and one resource only. */
  genericPortRate: { min: 1, max: 4, default: 3 },
  specificPortRate: { min: 1, max: 4, default: 2 },
} as const;

/** Cards the bank wants for one without a harbour. */
const BANK_RATE = 4;

const fixedHandSchema = z.strictObject({
  brick: z.number().int().min(0).max(19),
  lumber: z.number().int().min(0).max(19),
  wool: z.number().int().min(0).max(19),
  grain: z.number().int().min(0).max(19),
  ore: z.number().int().min(0).max(19),
});

const intInRange = (r: { min: number; max: number }) => z.number().int().min(r.min).max(r.max);

const twoPlayerSchema = z.strictObject({
  /** Two inert seats place pieces and block spots (option B). Not implemented yet; kept off. */
  neutralSeats: z.boolean(),
  /** Universal bank rate for everyone in a 2-player game (option A). */
  bankRate: z.union([z.literal(3), z.literal(4)]),
});

const portRatesSchema = z.strictObject({
  generic: intInRange(CONFIG_RANGES.genericPortRate),
  specific: intInRange(CONFIG_RANGES.specificPortRate),
});

const boardSchema = z.strictObject({
  layout: z.enum(['random', 'beginner']),
  balance: z.enum(['standard', 'strict']),
  harbours: z.literal('frame'),
});

export const gameConfigSchema = z
  .strictObject({
    schema: z.literal(CONFIG_SCHEMA_VERSION),
    playerCount: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    seatOrderMode: z.enum(['lobby', 'random']),
    board: boardSchema,
    victoryTarget: intInRange(CONFIG_RANGES.victoryTarget),
    discardLimit: intInRange(CONFIG_RANGES.discardLimit),
    startingMode: z.enum(['standard', 'fixedHand']),
    fixedHand: fixedHandSchema.optional(),
    friendlyRobber: z.boolean(),
    tradeMode: z.enum(['standard', 'bankOnly']),
    longestRoadMin: intInRange(CONFIG_RANGES.longestRoadMin),
    largestArmyMin: intInRange(CONFIG_RANGES.largestArmyMin),
    /** Kept by the host's session (src/session/turn-clock.ts); the engine itself knows no time. */
    turnTimer: z.boolean(),
    rollSeconds: intInRange(CONFIG_RANGES.rollSeconds),
    turnSeconds: intInRange(CONFIG_RANGES.turnSeconds),
    portRates: portRatesSchema,
    twoPlayer: twoPlayerSchema.optional(),
    bankShortage: z.literal('standard'),
    rulesVersion: z.number().int().positive(),
  })
  .superRefine((c, ctx) => {
    if (c.startingMode === 'fixedHand' && c.fixedHand === undefined) {
      ctx.addIssue({ code: 'custom', path: ['fixedHand'], message: 'fixedHand is required' });
    }
    if (c.startingMode !== 'fixedHand' && c.fixedHand !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['fixedHand'],
        message: 'fixedHand only for fixedHand',
      });
    }
    if (c.playerCount === 2 && c.twoPlayer === undefined) {
      ctx.addIssue({ code: 'custom', path: ['twoPlayer'], message: 'twoPlayer is required' });
    }
    if (c.playerCount !== 2 && c.twoPlayer !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['twoPlayer'],
        message: 'twoPlayer only for 2 players',
      });
    }
    // A harbour is never worse than the bank, nor one for a single resource worse than one for any.
    if (c.portRates.generic > baseBankRate(c)) {
      ctx.addIssue({
        code: 'custom',
        path: ['portRates', 'generic'],
        message: 'worse than the bank',
      });
    }
    if (c.portRates.specific > c.portRates.generic) {
      ctx.addIssue({
        code: 'custom',
        path: ['portRates', 'specific'],
        message: 'worse than a generic harbour',
      });
    }
    const hand = c.fixedHand;
    if (hand !== undefined) {
      const total = RESOURCES.reduce((sum, r) => sum + hand[r], 0);
      if (total === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['fixedHand'],
          message: 'fixedHand must not be empty',
        });
      }
      // The bank holds 19 of each resource in total (invariant I-1), so every player's hand must fit.
      if (RESOURCES.some((r) => hand[r] * c.playerCount > BANK_SUPPLY)) {
        ctx.addIssue({
          code: 'custom',
          path: ['fixedHand'],
          message: 'fixedHand exceeds the bank',
        });
      }
    }
  });

export type GameConfig = z.infer<typeof gameConfigSchema>;

/** What the bank asks of everybody, without a harbour. */
export function baseBankRate(config: { twoPlayer?: { bankRate: number } | undefined }): number {
  return config.twoPlayer?.bankRate ?? BANK_RATE;
}

/** The Standard preset: the defaults produce the standard game (4 players). */
export function defaultGameConfig(): GameConfig {
  return {
    schema: CONFIG_SCHEMA_VERSION,
    playerCount: 4,
    seatOrderMode: 'random',
    board: { layout: 'random', balance: 'standard', harbours: 'frame' },
    victoryTarget: CONFIG_RANGES.victoryTarget.default,
    discardLimit: CONFIG_RANGES.discardLimit.default,
    startingMode: 'standard',
    friendlyRobber: false,
    tradeMode: 'standard',
    longestRoadMin: CONFIG_RANGES.longestRoadMin.default,
    largestArmyMin: CONFIG_RANGES.largestArmyMin.default,
    turnTimer: true,
    rollSeconds: CONFIG_RANGES.rollSeconds.default,
    turnSeconds: CONFIG_RANGES.turnSeconds.default,
    portRates: {
      generic: CONFIG_RANGES.genericPortRate.default,
      specific: CONFIG_RANGES.specificPortRate.default,
    },
    bankShortage: 'standard',
    rulesVersion: RULES_VERSION,
  };
}

export const DEFAULT_FIXED_HAND: Record<Resource, number> = {
  brick: 2,
  lumber: 2,
  wool: 2,
  grain: 2,
  ore: 0,
};

export interface ConfigIssue {
  path: string;
  message: string;
}
export type ConfigResult = { ok: true; config: GameConfig } | { ok: false; issues: ConfigIssue[] };

/** Validates unknown input (a message, a save, a form). Never throws. */
export function parseGameConfig(input: unknown): ConfigResult {
  const r = gameConfigSchema.safeParse(input);
  if (r.success) return { ok: true, config: r.data };
  return {
    ok: false,
    issues: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
  };
}
