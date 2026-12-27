import { produce } from 'immer';
import { z } from 'zod';
import { handOf, handTotal } from './hand';
import { RESOURCES, seatIdSchema, type SeatId } from './ids';
import type { GameEvent } from './schemas';
import type { GameStats } from './stats';
import type { GameState } from './types';

/**
 * What the badges (D-111, docs/06-application-features/badges.md) need of a finished game and its record does not
 * hold otherwise. The host folds every action into a `BadgeLog`, beside the `StatsLog`, and `finishBadges` turns it
 * into the notes that go into the record. Nothing here changes the game.
 */
const n = z.number().int().min(0).max(100_000);

const seatNotesSchema = z.strictObject({
  /** Own turns that were begun. */
  ownTurns: n,
  /** The most cards from one roll; 0 if none ever came. */
  bestRoll: n,
  /** Cards missed because the robber stood there. */
  blocked: n,
  /** Cards given up on sevens. */
  discarded: n,
  /** Trades with the bank that gave four cards. */
  fourForOne: n,
  /** Turns with a trade with another player, whoever's turn it was. */
  tradeTurns: n,
  /** Own turns on which everybody asked refused an offer. */
  refusedTurns: n,
  /** Awards that came straight from another player. */
  taken: n,
  /** Points after half of the game's turns, hidden ones included. */
  halfway: n,
  /** How often the turn timer ran out. */
  timeouts: n,
});
export type SeatBadgeNotes = z.infer<typeof seatNotesSchema>;

export const badgeNotesSchema = z.strictObject({
  host: seatIdSchema.nullable(),
  /** The host drew the map that was played on. */
  ownMap: z.boolean(),
  /** The turn timer was on. */
  timed: z.boolean(),
  seats: z.partialRecord(seatIdSchema, seatNotesSchema),
});
export type BadgeNotes = z.infer<typeof badgeNotesSchema>;

const seatLogSchema = z.strictObject({
  fourForOne: n,
  tradeTurns: n,
  /** The last turn counted in `tradeTurns`, so that no turn counts twice. 0: none yet. */
  lastTrade: n,
  refusedTurns: n,
  lastRefused: n,
  taken: n,
  timeouts: n,
});

/** More trades between the same two than this are not remembered; the oldest go first. */
const MOST_BALANCES = 300;

/** The running notes. Only the host holds one. Plain JSON: it is saved with the game. */
export const badgeLogSchema = z.strictObject({
  seats: z.partialRecord(seatIdSchema, seatLogSchema),
  /**
   * For every two players who traded, how their trades stood after each: what the first has given the second in all,
   * less what came back. A trade that brings them to where they were before is cards handed back and forth.
   */
  balances: z.record(
    z.string().regex(/^s[0-3]-s[0-3]$/),
    z.array(z.string().max(60)).max(MOST_BALANCES),
  ),
  /** The open offer, while everybody it was made to refuses it: they may still change their mind. */
  refused: z.strictObject({ seat: seatIdSchema, turn: n }).nullable(),
});
export type BadgeLog = z.infer<typeof badgeLogSchema>;
type SeatLog = z.infer<typeof seatLogSchema>;

const emptySeat = (): SeatLog => ({
  fourForOne: 0,
  tradeTurns: 0,
  lastTrade: 0,
  refusedTurns: 0,
  lastRefused: 0,
  taken: 0,
  timeouts: 0,
});

const seatLog = (log: BadgeLog, id: SeatId): SeatLog => (log.seats[id] ??= emptySeat());

export function startBadgeLog(state: GameState): BadgeLog {
  const seats: BadgeLog['seats'] = {};
  for (const id of state.seatOrder) seats[id] = emptySeat();
  return { seats, balances: {}, refused: null };
}

/** Folds one action: its events, and the state after it. */
export function recordBadges(
  log: BadgeLog,
  state: GameState,
  events: readonly GameEvent[],
): BadgeLog {
  return produce(log, (d) => {
    for (const e of events) {
      switch (e.type) {
        case 'BANK_TRADED':
          if (e.giveCount === 4) seatLog(d, e.seat).fourForOne += 1;
          break;
        case 'TRADE_RESPONDED': {
          const offer = state.pendingTrade;
          const all = offer?.to.every((id) => offer.responses[id] === 'decline') ?? false;
          d.refused =
            offer !== null && all ? { seat: offer.from, turn: state.turn.turnNumber } : null;
          break;
        }
        case 'TRADE_CANCELLED':
          countRefusal(d);
          break;
        case 'TRADE_COMPLETED':
          d.refused = null;
          if (!isNewBalance(d, e)) break;
          for (const id of [e.from, e.with]) {
            const s = seatLog(d, id);
            if (s.lastTrade === state.turn.turnNumber) continue;
            s.lastTrade = state.turn.turnNumber;
            s.tradeTurns += 1;
          }
          break;
        case 'AWARD_CHANGED':
          // Out of nobody's hands it is not taken, even if somebody had it before that.
          if (e.from !== null && e.to !== null && e.from !== e.to) seatLog(d, e.to).taken += 1;
          break;
        default:
          break;
      }
    }
  });
}

/** An offer that ended with everybody refusing it: at most one for each turn. */
function countRefusal(d: BadgeLog): void {
  if (d.refused === null) return;
  const { seat, turn } = d.refused;
  const s = seatLog(d, seat);
  if (s.lastRefused !== turn) {
    s.lastRefused = turn;
    s.refusedTurns += 1;
  }
  d.refused = null;
}

/** Notes what two players have now given each other, and whether they have not been there before. */
function isNewBalance(d: BadgeLog, e: Extract<GameEvent, { type: 'TRADE_COMPLETED' }>): boolean {
  const forward = e.from < e.with;
  const pair = forward ? `${e.from}-${e.with}` : `${e.with}-${e.from}`;
  const seen = (d.balances[pair] ??= [RESOURCES.map(() => 0).join(' ')]);
  const before = (seen.at(-1) ?? '').split(' ').map(Number);
  const [give, want] = [handOf(e.give), handOf(e.want)];
  const now = RESOURCES.map(
    (r, i) => (before[i] ?? 0) + (forward ? give[r] - want[r] : want[r] - give[r]),
  ).join(' ');
  const at = seen.indexOf(now);
  // The latest is always last: the next trade starts from there.
  if (at >= 0) seen.splice(at, 1);
  seen.push(now);
  if (seen.length > MOST_BALANCES) seen.shift();
  return at < 0;
}

/** The clock ran out for this player. The host says so: the engine knows no time. */
export function noteTimeout(log: BadgeLog, seat: SeatId): BadgeLog {
  return produce(log, (d) => {
    seatLog(d, seat).timeouts += 1;
  });
}

/** The notes for the record. Call it once the game is over, with the finished statistics. */
export function finishBadges(
  log: BadgeLog,
  state: GameState,
  stats: GameStats,
  given: { host: SeatId | null; ownMap: boolean },
): BadgeNotes {
  // An offer can still be open when the game is won.
  const done = produce(log, countRefusal);
  const { seatOrder } = state;
  const half = Math.floor(stats.turns / 2);
  const seats: BadgeNotes['seats'] = {};
  seatOrder.forEach((id, i) => {
    const s = stats.seats[id];
    const l = done.seats[id] ?? emptySeat();
    seats[id] = {
      // Turns go round in order, the first being turn 1.
      ownTurns: Math.ceil(Math.max(0, stats.turns - i) / seatOrder.length),
      bestRoll: s?.bestRoll?.cards ?? 0,
      blocked: Object.values(s?.blockedBy ?? {}).reduce((sum, hand) => sum + handTotal(hand), 0),
      discarded: s?.discarded.cards ?? 0,
      fourForOne: l.fourForOne,
      tradeTurns: l.tradeTurns,
      refusedTurns: l.refusedTurns,
      taken: l.taken,
      halfway: stats.timeline.filter(([turn, who]) => who === id && turn <= half).at(-1)?.[2] ?? 0,
      timeouts: l.timeouts,
    };
  });
  return {
    host: given.host,
    ownMap: given.ownMap && state.config.board.map !== undefined,
    timed: state.config.turnTimer,
    seats,
  };
}
