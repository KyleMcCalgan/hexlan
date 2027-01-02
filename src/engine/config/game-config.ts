import { z } from 'zod';
import { fogSchema, gameMapSchema } from '../board/map';
import { RESOURCES, type Resource } from '../ids';
import { RULES_VERSION } from '../version';
import { scenarioIdSchema } from '../seas/scenarios';
import { DEFAULT_SUPPLIES, SUPPLY_RANGES, maxVictoryTarget, suppliesSchema } from './supplies';

/**
 * GameConfig: every rule option a host can set in the lobby. Frozen at game start.
 * Specification: docs/03-game-engine/configurable-rules.md and docs/03-game-engine/two-player-rules.md.
 * Unknown keys are rejected, not ignored.
 */
export const CONFIG_SCHEMA_VERSION = 1;

/** Allowed ranges. The UI shows only these values. */
export const CONFIG_RANGES = {
  /** Everybody starts with 2 points. How high it can go depends on the supplies: `maxVictoryTarget`. */
  victoryTarget: { min: 3, max: 30, default: 10 },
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
  ships: { min: 10, max: 30, default: 15 },
} as const;

/** Cards the bank wants for one without a harbour. */
const BANK_RATE = 4;

const handCount = z.number().int().min(0).max(SUPPLY_RANGES.bank.max);
const fixedHandSchema = z.strictObject({
  brick: handCount,
  lumber: handCount,
  wool: handCount,
  grain: handCount,
  ore: handCount,
});

const intInRange = (r: { min: number; max: number }) => z.number().int().min(r.min).max(r.max);

const twoPlayerSchema = z.strictObject({
  /** The published rules for two with two neutral colours and trade tokens (src/engine/duel). */
  neutralSeats: z.boolean(),
  /** Universal bank rate for everyone in a 2-player game (option A). */
  bankRate: z.union([z.literal(3), z.literal(4)]),
});

const portRatesSchema = z.strictObject({
  generic: intInRange(CONFIG_RANGES.genericPortRate),
  specific: intInRange(CONFIG_RANGES.specificPortRate),
});

/** The Seas rules (ADR-016). Left out: the game is played without them. */
const seasSchema = z.strictObject({
  scenario: scenarioIdSchema,
  /** Ships of each player. */
  ships: intInRange(CONFIG_RANGES.ships),
});

const boardSchema = z.strictObject({
  /** `custom`: a map somebody has drawn, which is in `map` (D-084). */
  layout: z.enum(['random', 'beginner', 'custom']),
  balance: z.enum(['standard', 'strict']),
  harbours: z.literal('frame'),
  /** No two tiles of the same terrain together (D-120). Off by default (D-122) and then left out, as in every game before it. */
  terrainApart: z.literal(true).optional(),
  /** Land, numbers or both stay hidden until somebody builds beside them (D-129). */
  fog: fogSchema.optional(),
  map: gameMapSchema.optional(),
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
    supplies: suppliesSchema,
    twoPlayer: twoPlayerSchema.optional(),
    bankShortage: z.literal('standard'),
    seas: seasSchema.optional(),
    rulesVersion: z.number().int().positive(),
  })
  .superRefine((c, ctx) => {
    if ((c.board.layout === 'custom') !== (c.board.map !== undefined)) {
      ctx.addIssue({ code: 'custom', path: ['board', 'map'], message: 'map only for custom' });
    }
    if (c.seas !== undefined && (c.board.map !== undefined || c.board.fog !== undefined)) {
      ctx.addIssue({ code: 'custom', path: ['seas'], message: 'a scenario has a map of its own' });
    }
    // The neutral colours have places on the standard island and on the scenarios' maps only.
    if (c.twoPlayer?.neutralSeats === true && c.board.map !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['twoPlayer', 'neutralSeats'],
        message: 'not on a drawn map',
      });
    }
    if (c.victoryTarget > maxVictoryTarget(c.supplies)) {
      ctx.addIssue({
        code: 'custom',
        path: ['victoryTarget'],
        message: 'out of reach with these supplies',
      });
    }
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
      // Every player's hand comes out of the bank (invariant I-1).
      if (RESOURCES.some((r) => hand[r] * c.playerCount > c.supplies.bank)) {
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
    board: { layout: 'random', balance: 'strict', harbours: 'frame' },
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
    supplies: { ...DEFAULT_SUPPLIES },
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
