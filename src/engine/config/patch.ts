import { scenarioIdSchema } from '../seas/scenarios';
import { gameMapSchema, wholeFog, type Fog } from '../board/map';
import { RESOURCES, type Resource } from '../ids';
import {
  DEFAULT_FIXED_HAND,
  baseBankRate,
  gameConfigSchema,
  type ConfigIssue,
  type ConfigResult,
  type GameConfig,
} from './game-config';
import { DEFAULT_SUPPLIES, maxVictoryTarget, suppliesSchema, type Supplies } from './supplies';
import { z } from 'zod';

/**
 * A partial edit of a GameConfig, as sent by the host's rules screen and by `updateConfig`.
 * `board`, its `fog`, `fixedHand`, `portRates`, `supplies` and `twoPlayer` merge field by field. Unknown keys are rejected.
 */
export const gameConfigPatchSchema = z.strictObject({
  playerCount: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
  seatOrderMode: z.enum(['lobby', 'random']).optional(),
  board: z
    .strictObject({
      layout: z.enum(['random', 'beginner']).optional(),
      balance: z.enum(['standard', 'strict']).optional(),
      terrainApart: z.boolean().optional(),
      fog: z
        .strictObject({ tiles: z.boolean().optional(), numbers: z.boolean().optional() })
        .optional(),
      /** A drawn map to play on, or null to go back to the standard island. */
      map: gameMapSchema.nullable().optional(),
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
  supplies: suppliesSchema.partial().optional(),
  twoPlayer: z
    .strictObject({
      neutralSeats: z.boolean().optional(),
      bankRate: z.union([z.literal(3), z.literal(4)]).optional(),
    })
    .optional(),
  /** The Seas rules with a scenario, or null to play without them. */
  seas: z
    .strictObject({ scenario: scenarioIdSchema, ships: z.number().int().optional() })
    .nullable()
    .optional(),
});

export type GameConfigPatch = z.infer<typeof gameConfigPatchSchema>;

/** Ships of each player in the published game. */
const DEFAULT_SHIPS = 15;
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

  // Picking a layout puts a drawn map away. A map brings its own supplies, and another one the standard amounts.
  const newLand = p.board?.map !== undefined || p.board?.layout !== undefined;
  const map = newLand ? (p.board?.map ?? undefined) : base.board.map;
  // Fog here is for the whole board; fog on some tiles stays in the map (D-131). A map from before that brings its fog,
  // and takes it along when it is put away. Fog the host has chosen stays.
  const chosenFog = newLand && wholeFog(base.board.map) !== undefined ? undefined : base.board.fog;
  const fog = fogWith((newLand ? wholeFog(map) : undefined) ?? chosenFog, p.board?.fog);
  next.board = {
    layout:
      map !== undefined ? 'custom' : (p.board?.layout ?? (newLand ? 'random' : base.board.layout)),
    balance: p.board?.balance ?? base.board.balance,
    harbours: base.board.harbours,
    ...((p.board?.terrainApart ?? base.board.terrainApart) ? { terrainApart: true } : {}),
    ...(fog === undefined ? {} : { fog }),
    ...(map === undefined ? {} : { map }),
  };
  const changesMap = newLand && (map !== undefined || base.board.map !== undefined);
  const supplies = {
    ...(changesMap ? (map?.supplies ?? DEFAULT_SUPPLIES) : base.supplies),
    ...stripUndefined(p.supplies),
  } as Supplies;
  next.supplies = supplies;
  next.victoryTarget = p.victoryTarget ?? Math.min(base.victoryTarget, maxVictoryTarget(supplies));
  if (p.discardLimit !== undefined) next.discardLimit = p.discardLimit;
  if (p.startingMode !== undefined) next.startingMode = p.startingMode;
  if (p.friendlyRobber !== undefined) next.friendlyRobber = p.friendlyRobber;
  if (p.tradeMode !== undefined) next.tradeMode = p.tradeMode;
  if (p.longestRoadMin !== undefined) next.longestRoadMin = p.longestRoadMin;
  if (p.largestArmyMin !== undefined) next.largestArmyMin = p.largestArmyMin;
  if (p.turnTimer !== undefined) next.turnTimer = p.turnTimer;
  if (p.rollSeconds !== undefined) next.rollSeconds = p.rollSeconds;
  if (p.turnSeconds !== undefined) next.turnSeconds = p.turnSeconds;

  // A scenario has a map of its own: choosing one puts a drawn map and fog away, and choosing a map the scenario.
  const seas = p.seas === undefined && p.board?.map == null ? base.seas : (p.seas ?? undefined);
  delete next.seas;
  if (seas !== undefined) {
    next.seas = { ships: DEFAULT_SHIPS, ...base.seas, ...stripUndefined(seas) };
    if (p.seas !== undefined) {
      const { layout, balance, harbours, terrainApart } = next.board as GameConfig['board'];
      next.board = {
        layout: layout === 'custom' ? 'random' : layout,
        balance,
        harbours,
        ...(terrainApart === undefined ? {} : { terrainApart }),
      };
    }
  }

  const playerCount = next.playerCount;
  if (playerCount === 2) {
    // With Seas two play the published rules for two.
    const fresh = { ...DEFAULT_TWO_PLAYER, neutralSeats: seas !== undefined };
    next.twoPlayer = { ...fresh, ...base.twoPlayer, ...stripUndefined(p.twoPlayer) };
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
    if (changesMap || p.supplies !== undefined) {
      const most = Math.floor(supplies.bank / (next.playerCount as number));
      for (const r of RESOURCES)
        if (p.fixedHand?.[r] === undefined) hand[r] = Math.min(hand[r], most);
    }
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

/** Fog with one or both of its switches set; no field at all when nothing is hidden. */
function fogWith(
  fog: Fog | undefined,
  change: { tiles?: boolean | undefined; numbers?: boolean | undefined } | undefined,
): Fog | undefined {
  const tiles = change?.tiles ?? fog?.tiles === true;
  const numbers = change?.numbers ?? fog?.numbers === true;
  if (!tiles && !numbers) return undefined;
  return { ...(tiles ? { tiles } : {}), ...(numbers ? { numbers } : {}) };
}

function stripUndefined<T extends object>(value: T | undefined): Partial<T> {
  if (value === undefined) return {};
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}
