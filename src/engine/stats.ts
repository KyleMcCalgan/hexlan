import { produce } from 'immer';
import { z } from 'zod';
import { topologyOf } from './board/topology';
import { emptyHand, handOf, handTotal } from './hand';
import {
  RESOURCES,
  TERRAIN_RESOURCE,
  devCardTypeSchema,
  resourceSchema,
  seatIdSchema,
  type SeatId,
} from './ids';
import type { GameEvent } from './schemas';
import { bonusPoints, hiddenVpCards, totalVp } from './scoring';
import { seatOf } from './seats';
import type { GameState } from './types';

/**
 * What happened in a game, added up for the summary at the end
 * (docs/06-application-features/game-history-and-summary.md, D-073).
 *
 * The host folds every action's events and resulting state into a `StatsLog`; `finishStats` turns it
 * into the `GameStats` everybody is sent once somebody has won. It names hidden things (cards in
 * hand, victory point cards), so it never leaves the host while the game is running.
 */
const n = z.number().int().min(0).max(100_000);
const handSchema = z.strictObject({ brick: n, lumber: n, wool: n, grain: n, ore: n });

const seatStatsSchema = z.strictObject({
  /** Where the points came from. `settlements` and `cities` count pieces on the board at the end. */
  points: z.strictObject({
    settlements: n,
    cities: n,
    longestRoad: z.boolean(),
    largestArmy: z.boolean(),
    hiddenCards: n,
    /** With an expansion: points for other things, such as new islands. */
    bonus: n.optional(),
    total: n,
  }),
  /** How often this seat rolled each total: index 0 is a 2, index 10 is a 12. */
  rolls: z.array(n).length(11),
  /** Cards from the opening (the second settlement and any fixed starting hand). */
  starting: n,
  /** Cards the dice brought, by type. */
  produced: handSchema,
  /** Cards the dice should have brought on average, one decimal, with the robber where it stood. */
  expected: z.number().min(0).max(100_000),
  bestRoll: z.strictObject({ cards: n, total: n, turn: n }).nullable(),
  /** Cards missed because the robber stood on this seat's tile, by who had put it there. */
  blockedBy: z.partialRecord(seatIdSchema, handSchema),
  /** Cards others took from this hand with the robber, by who, after a seven or with a Knight. */
  robbedBy: z.partialRecord(seatIdSchema, z.strictObject({ seven: n, knight: n })),
  /** Cards given up because a seven found too many in the hand. */
  discarded: z.strictObject({ cards: n, times: n }),
  monopoly: z.strictObject({ gained: n, lost: n }),
  plenty: n,
  built: z.strictObject({ roads: n, settlements: n, cities: n, ships: n.optional() }),
  /** Every card bought, in order. */
  cards: z.array(z.strictObject({ type: devCardTypeSchema, turn: n, played: z.boolean() })).max(75),
  /** Finished trades with each other player. */
  trades: z.partialRecord(seatIdSchema, n),
  bank: z.strictObject({ trades: n, given: n, taken: n }),
  offers: z.strictObject({ made: n, accepted: n, declined: n }),
  longestRoad: n,
  knights: n,
});
export type SeatStats = z.infer<typeof seatStatsSchema>;

export const gameStatsSchema = z.strictObject({
  turns: n,
  seats: z.partialRecord(seatIdSchema, seatStatsSchema),
  /** Every change of a seat's points, hidden ones included: `[turn, seat, points]`, oldest first. */
  timeline: z.array(z.tuple([n, seatIdSchema, n])).max(500),
  /** How often each award went to somebody. */
  awards: z.strictObject({ longestRoad: n, largestArmy: n }),
  /** The type the bank ran out of, and how often. */
  shortages: z.partialRecord(resourceSchema, n),
});
export type GameStats = z.infer<typeof gameStatsSchema>;

/** The running totals. Only the host holds one. Plain JSON: it is saved with the game. */
export const statsLogSchema = z.strictObject({
  stats: gameStatsSchema,
  /**
   * Who put the robber where it stands, and what made it move last. Null before its first move: then it is on a
   * desert, which every board has, so it holds nothing back.
   */
  robberBy: seatIdSchema.nullable(),
  robberCause: z.enum(['seven', 'knight']),
});
export type StatsLog = z.infer<typeof statsLogSchema>;

function emptySeat(): SeatStats {
  return {
    points: {
      settlements: 0,
      cities: 0,
      longestRoad: false,
      largestArmy: false,
      hiddenCards: 0,
      total: 0,
    },
    rolls: Array.from({ length: 11 }, () => 0),
    starting: 0,
    produced: emptyHand(),
    expected: 0,
    bestRoll: null,
    blockedBy: {},
    robbedBy: {},
    discarded: { cards: 0, times: 0 },
    monopoly: { gained: 0, lost: 0 },
    plenty: 0,
    built: { roads: 0, settlements: 0, cities: 0 },
    cards: [],
    trades: {},
    bank: { trades: 0, given: 0, taken: 0 },
    offers: { made: 0, accepted: 0, declined: 0 },
    longestRoad: 0,
    knights: 0,
  };
}

/** Ways to roll each total with two dice, out of 36. */
export function waysToRoll(total: number): number {
  return total < 2 || total > 12 ? 0 : 6 - Math.abs(7 - total);
}

export function startStats(state: GameState): StatsLog {
  const seats: GameStats['seats'] = {};
  for (const id of state.seatOrder)
    seats[id] = { ...emptySeat(), starting: handTotal(seatOf(state, id).hand) };
  return {
    stats: {
      turns: 0,
      seats,
      timeline: [],
      awards: { longestRoad: 0, largestArmy: 0 },
      shortages: {},
    },
    robberBy: null,
    robberCause: 'seven',
  };
}

const PILES = { road: 'roads', settlement: 'settlements', city: 'cities', ship: 'ships' } as const;

function countPiece(seat: SeatStats, piece: keyof typeof PILES): void {
  const pile = PILES[piece];
  seat.built[pile] = (seat.built[pile] ?? 0) + 1;
}

/** Folds one action into the totals: the full events it caused and the state after it. */
export function recordStats(
  log: StatsLog,
  state: GameState,
  events: readonly GameEvent[],
): StatsLog {
  return produce(log, (d) => {
    const of = (id: SeatId): SeatStats => (d.stats.seats[id] ??= emptySeat());
    for (const e of events) {
      switch (e.type) {
        case 'STARTING_RESOURCES':
          of(e.seat).starting += handTotal(handOf(e.gained));
          break;
        case 'SETUP_PLACED':
          countPiece(of(e.seat), e.piece);
          break;
        case 'DICE_ROLLED': {
          const rolls = of(e.seat).rolls;
          rolls[e.total - 2] = (rolls[e.total - 2] ?? 0) + 1;
          if (e.total === 7) d.robberCause = 'seven';
          countBoard(d, state, e.total);
          break;
        }
        case 'RESOURCES_PRODUCED':
          for (const id of state.seatOrder) {
            const gained = e.gains[id];
            if (gained === undefined) continue;
            const s = of(id);
            for (const r of RESOURCES) s.produced[r] += gained[r] ?? 0;
            const cards = handTotal(handOf(gained));
            const total = state.turn.lastRoll?.reduce((a, b) => a + b, 0) ?? 0;
            if (cards > (s.bestRoll?.cards ?? 0))
              s.bestRoll = { cards, total, turn: state.turn.turnNumber };
          }
          break;
        case 'PRODUCTION_SHORTAGE':
          d.stats.shortages[e.resource] = (d.stats.shortages[e.resource] ?? 0) + 1;
          break;
        case 'DISCARDED': {
          const s = of(e.seat).discarded;
          s.cards += e.count;
          s.times += 1;
          break;
        }
        case 'ROBBER_MOVED':
          d.robberBy = e.seat;
          break;
        case 'STOLEN': {
          const by = (of(e.from).robbedBy[e.to] ??= { seven: 0, knight: 0 });
          by[d.robberCause] += 1;
          break;
        }
        case 'BUILT':
          countPiece(of(e.seat), e.piece);
          break;
        case 'DEV_CARD_PLAYED': {
          if (e.card === 'knight') d.robberCause = 'knight';
          of(e.seat).plenty += e.take?.length ?? 0;
          for (const id of state.seatOrder) {
            const taken = e.taken?.[id] ?? 0;
            of(id).monopoly.lost += taken;
            of(e.seat).monopoly.gained += taken;
          }
          break;
        }
        case 'TRADE_PROPOSED':
          of(e.from).offers.made += 1;
          break;
        case 'TRADE_RESPONDED':
          of(e.seat).offers[e.accept ? 'accepted' : 'declined'] += 1;
          break;
        case 'TRADE_COMPLETED': {
          const a = of(e.from).trades;
          const b = of(e.with).trades;
          a[e.with] = (a[e.with] ?? 0) + 1;
          b[e.from] = (b[e.from] ?? 0) + 1;
          break;
        }
        case 'BANK_TRADED': {
          const bank = of(e.seat).bank;
          bank.trades += 1;
          bank.given += e.giveCount;
          bank.taken += 1;
          break;
        }
        case 'AWARD_CHANGED':
          if (e.to !== null) d.stats.awards[e.award] += 1;
          break;
        default:
          break;
      }
    }
    for (const id of state.seatOrder) {
      const s = of(id);
      const total = totalVp(state, seatOf(state, id));
      if (total === s.points.total) continue;
      s.points.total = total;
      d.stats.timeline.push([state.turn.turnNumber, id, total]);
    }
  });
}

/** One roll seen from the board: the average it should bring, and what the robber held back. */
function countBoard(d: StatsLog, state: GameState, rolled: number): void {
  const t = topologyOf(state.board);
  for (const h of t.hexes) {
    const cell = state.board.hexes[h];
    const res = cell === undefined ? null : TERRAIN_RESOURCE[cell.terrain];
    if (cell === undefined || res === null || cell.token === null) continue;
    for (const v of t.hexVertices[h] ?? []) {
      const b = state.pieces.buildings[v];
      const seat = b === undefined ? undefined : d.stats.seats[b.seat];
      if (b === undefined || seat === undefined) continue;
      const cards = b.kind === 'city' ? 2 : 1;
      if (h !== state.robberHex) seat.expected += (cards * waysToRoll(cell.token)) / 36;
      else if (cell.token === rolled && d.robberBy !== null)
        (seat.blockedBy[d.robberBy] ??= emptyHand())[res] += cards;
    }
  }
}

const liveSeatSchema = z.strictObject({
  /** Cards the dice brought. */
  cards: n,
  /** Cards the dice should have brought on average, one decimal, as in the summary. */
  expected: z.number().min(0).max(100_000),
  /** Cards missed because the robber stood on this seat's tile. */
  blocked: n,
  /** Cards others took from this seat with the robber. */
  stolen: n,
  /** Cards this seat took from others with the robber. */
  stole: n,
  /** Cards given up on sevens. */
  discarded: n,
  /** Finished trades with other players. */
  trades: n,
  bankTrades: n,
});

/**
 * The totals everybody may see while the game runs (D-110): only what each player could have counted at the table.
 * Never add kinds of cards, bought cards or points here: those can be hidden.
 */
export const liveStatsSchema = z.strictObject({
  turns: n,
  /** How often each total was rolled, all players together: index 0 is a 2, index 10 is a 12. */
  rolls: z.array(n).length(11),
  seats: z.partialRecord(seatIdSchema, liveSeatSchema),
});
export type LiveStats = z.infer<typeof liveStatsSchema>;

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
const oneDecimal = (value: number): number => Math.round(value * 10) / 10;

/** The public part of the running totals, built field by field. `turnNumber` is that of the current state. */
export function liveStats(log: StatsLog, turnNumber: number): LiveStats {
  const all = log.stats.seats;
  const robbed = (from: SeatStats | undefined, by: SeatId): number => {
    const taken = from?.robbedBy[by];
    return taken === undefined ? 0 : taken.seven + taken.knight;
  };
  const rolls = Array.from({ length: 11 }, () => 0);
  const seats: LiveStats['seats'] = {};
  for (const id of seatIdSchema.options) {
    const s = all[id];
    if (s === undefined) continue;
    s.rolls.forEach((times, i) => (rolls[i] = (rolls[i] ?? 0) + times));
    seats[id] = {
      cards: handTotal(s.produced),
      expected: oneDecimal(s.expected),
      blocked: sum(Object.values(s.blockedBy).map(handTotal)),
      stolen: sum(seatIdSchema.options.map((by) => robbed(s, by))),
      stole: sum(seatIdSchema.options.map((from) => robbed(all[from], id))),
      discarded: s.discarded.cards,
      trades: sum(Object.values(s.trades)),
      bankTrades: s.bank.trades,
    };
  }
  return { turns: turnNumber, rolls, seats };
}

/** The totals with everything that is read off the final position. Call it once the game is over. */
export function finishStats(log: StatsLog, state: GameState): GameStats {
  return produce(log.stats, (d) => {
    d.turns = state.turn.turnNumber;
    for (const id of state.seatOrder) {
      const s = d.seats[id];
      if (s === undefined) continue;
      const seat = seatOf(state, id);
      s.points = {
        settlements: state.config.supplies.settlements - seat.remaining.settlements,
        cities: state.config.supplies.cities - seat.remaining.cities,
        longestRoad: state.awards.longestRoad.holder === id,
        largestArmy: state.awards.largestArmy.holder === id,
        hiddenCards: hiddenVpCards(seat),
        ...(seat.bonusVp === undefined ? {} : { bonus: bonusPoints(seat) }),
        total: totalVp(state, seat),
      };
      s.expected = oneDecimal(s.expected);
      s.cards = seat.devCards.map((c) => ({
        type: c.type,
        turn: c.boughtOnTurn,
        played: c.played,
      }));
      s.longestRoad = seat.longestRoadLength;
      s.knights = seat.playedKnights;
    }
  });
}
