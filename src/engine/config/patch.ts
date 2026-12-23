import { RESOURCES, type Resource } from '../ids';
import {
  DEFAULT_FIXED_HAND,
  baseBankRate,
  gameConfigSchema,
  type ConfigIssue,
  type ConfigResult,
  type GameConfig,
} from './game-config';
import { z } from 'zod';

/**
 * A partial edit of a GameConfig, as sent by the host's rules screen and by `updateConfig`.
 * `board`, `fixedHand`, `portRates` and `twoPlayer` merge field by field. Unknown keys are rejected.
 */
export const gameConfigPatchSchema = z.strictObject({
  playerCount: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
  seatOrderMode: z.enum(['lobby', 'random']).optional(),
  board: z
    .strictObject({
      layout: z.enum(['random', 'beginner']).optional(),
      balance: z.enum(['standard', 'strict']).optional(),
    })
    .optional(),
  victoryTarget: z.number().int().optional(),
  discardLimit: z.number().int().optional(),
  startingMode: z.enum(['standard', 'fixedHand']).optional(),
  fixedHand: z.partialRecord(z.enum(RESOURCES), z.number().int()).optional(),
  friendlyRobber: z.boolean().optional(),
  tradeMode: z.enum(['standard', 'bankOnly']).optional(),
  longestRoadMin: z.number().int().optional(),
  largestArmyMin: z.number().int().optional(),
  turnTimer: z.boolean().optional(),
  rollSeconds: z.number().int().optional(),
  turnSeconds: z.number().int().optional(),
  portRates: z
    .strictObject({ generic: z.number().int().optional(), specific: z.number().int().optional() })
    .optional(),
  twoPlayer: z
    .strictObject({
      neutralSeats: z.boolean().optional(),
      bankRate: z.union([z.literal(3), z.literal(4)]).optional(),
    })
    .optional(),
});

export type GameConfigPatch = z.infer<typeof gameConfigPatchSchema>;

const DEFAULT_TWO_PLAYER = { neutralSeats: false, bankRate: 4 } as const;

/**
 * Applies a patch to a valid config and re-validates the result, keeping the dependent fields
 * consistent: switching to 2 players adds `twoPlayer`, leaving 2 removes it, switching the
 * starting mode adds or removes `fixedHand`, and a harbour rate that the patch does not name comes
 * down with the rate it may not be above (bank, then generic, then specific). Pure; never throws; the input is not changed.
 */
export function applyConfigPatch(base: GameConfig, patch: unknown): ConfigResult {
  const parsed = gameConfigPatchSchema.safeParse(patch);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i): ConfigIssue => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    };
  }
  const p = parsed.data;
  const next: Record<string, unknown> = { ...base };
  if (p.playerCount !== undefined) next.playerCount = p.playerCount;
  if (p.seatOrderMode !== undefined) next.seatOrderMode = p.seatOrderMode;
  if (p.board !== undefined) next.board = { ...base.board, ...stripUndefined(p.board) };
  if (p.victoryTarget !== undefined) next.victoryTarget = p.victoryTarget;
  if (p.discardLimit !== undefined) next.discardLimit = p.discardLimit;
  if (p.startingMode !== undefined) next.startingMode = p.startingMode;
  if (p.friendlyRobber !== undefined) next.friendlyRobber = p.friendlyRobber;
  if (p.tradeMode !== undefined) next.tradeMode = p.tradeMode;
  if (p.longestRoadMin !== undefined) next.longestRoadMin = p.longestRoadMin;
  if (p.largestArmyMin !== undefined) next.largestArmyMin = p.largestArmyMin;
  if (p.turnTimer !== undefined) next.turnTimer = p.turnTimer;
  if (p.rollSeconds !== undefined) next.rollSeconds = p.rollSeconds;
  if (p.turnSeconds !== undefined) next.turnSeconds = p.turnSeconds;

  const playerCount = next.playerCount;
  if (playerCount === 2) {
    next.twoPlayer = { ...DEFAULT_TWO_PLAYER, ...base.twoPlayer, ...stripUndefined(p.twoPlayer) };
  } else {
    delete next.twoPlayer;
  }

  const bank = baseBankRate(next);
  const generic = p.portRates?.generic ?? Math.min(base.portRates.generic, bank);
  const specific = p.portRates?.specific ?? Math.min(base.portRates.specific, generic);
  next.portRates = { generic, specific };

  if (next.startingMode === 'fixedHand') {
    const hand: Record<Resource, number> = {
      ...DEFAULT_FIXED_HAND,
      ...base.fixedHand,
      ...stripUndefined(p.fixedHand),
    };
    next.fixedHand = hand;
  } else {
    delete next.fixedHand;
  }

  const checked = gameConfigSchema.safeParse(next);
  if (checked.success) return { ok: true, config: checked.data };
  return {
    ok: false,
    issues: checked.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
  };
}

function stripUndefined<T extends object>(value: T | undefined): Partial<T> {
  if (value === undefined) return {};
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}
