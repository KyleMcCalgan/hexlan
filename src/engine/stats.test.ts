import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import { topology } from './board/topology';
import { centredShape } from './board/map';
import { applyConfigPatch, presetConfig, suggestSupplies } from './config';
import { COSTS, handOf, handTotal } from './hand';
import type { SeatId } from './ids';
import { createGame } from './create';
import { Rng, seedToState } from './rng';
import type { GameEvent } from './schemas';
import { totalVp } from './scoring';
import { seatOf } from './seats';
import { projectEventFor } from './project';
import {
  finishStats,
  gameStatsSchema,
  liveStats,
  liveStatsSchema,
  recordStats,
  startStats,
  waysToRoll,
} from './stats';
import type { SeatStats, StatsLog } from './stats';
import { boost, randomMove } from './testing/bot';
import {
  bare,
  edit,
  giveHand,
  hexWithToken,
  mainPhase,
  must,
  placeBuilding,
  players,
  rollingTo,
  spread,
} from './testing/kit';
import type { GameState } from './types';

const seatStats = (log: StatsLog, id: SeatId): SeatStats => {
  const s = log.stats.seats[id];
  if (s === undefined) throw new Error('no seat');
  return s;
};

/** Plays one action and folds it, like the host does. */
function step(
  log: StatsLog,
  state: GameState,
  action: Parameters<typeof must>[1],
  actor?: SeatId,
): { log: StatsLog; state: GameState } {
  const r = must(state, action, actor);
  return { state: r.state, log: recordStats(log, r.state, r.events) };
}

describe('waysToRoll', () => {
  it('adds up to all 36 rolls', () => {
    const totals = Array.from({ length: 11 }, (_, i) => waysToRoll(i + 2));
    expect(totals).toEqual([1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
    expect(waysToRoll(1)).toBe(0);
    expect(waysToRoll(13)).toBe(0);
  });
});

describe('statistics of a roll', () => {
  const base = bare(3);
  const hex = hexWithToken(base, 8);
  const corners = topology().hexVertices[hex] ?? [];
  const settled = placeBuilding(
    placeBuilding(base, 's0', corners[0] ?? '', 'city'),
    's1',
    corners[3] ?? '',
  );

  it('counts the roll, the cards received and the best roll', () => {
    const before = rollingTo(settled, 8);
    const { log } = step(startStats(before), before, { type: 'ROLL_DICE' });
    const s0 = seatStats(log, 's0');
    expect(s0.rolls).toEqual([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]);
    expect(handTotal(s0.produced)).toBe(2);
    expect(s0.bestRoll).toEqual({ cards: 2, total: 8, turn: 1 });
    expect(handTotal(seatStats(log, 's1').produced)).toBe(1);
    expect(s0.expected).toBeCloseTo(
      (topology().vertexHexes[corners[0] ?? ''] ?? []).reduce((sum, h) => {
        const cell = before.board.hexes[h];
        return cell?.token == null ? sum : sum + (2 * waysToRoll(cell.token)) / 36;
      }, 0),
    );
  });

  it('counts what the robber held back, by type and by who had put it there', () => {
    const seven = rollingTo(settled, 7);
    let at = step(startStats(seven), seven, { type: 'ROLL_DICE' });
    at = step(at.log, at.state, { type: 'MOVE_ROBBER', hex });
    at = step(
      at.log,
      rollingTo(
        edit(at.state, (d) => {
          d.turn.phase = 'PRE_ROLL';
        }),
        8,
      ),
      {
        type: 'ROLL_DICE',
      },
    );
    const s1 = seatStats(at.log, 's1');
    expect(Object.keys(s1.blockedBy)).toEqual(['s0']);
    expect(handTotal(s1.blockedBy.s0 ?? handOf({}))).toBe(1);
    expect(handTotal(s1.produced)).toBe(0);
    expect(handTotal(seatStats(at.log, 's0').blockedBy.s0 ?? handOf({}))).toBe(2);
  });
});

describe('statistics of the robber', () => {
  // The first and a later one of the spread: they share no tile.
  const spots = spread(12);
  const a = spots[0] ?? '';
  const b = spots.at(-1) ?? '';
  const desert = bare(3).robberHex;
  const hexAt = (v: string) => (topology().vertexHexes[v] ?? []).find((h) => h !== desert) ?? '';
  const ready = giveHand(placeBuilding(placeBuilding(bare(3), 's0', a), 's1', b), 's1', {
    ore: 5,
    wool: 4,
  });

  it('tells a seven from a Knight, and counts discards', () => {
    const seven = rollingTo(ready, 7);
    let at = step(startStats(seven), seven, { type: 'ROLL_DICE' });
    at = step(at.log, at.state, { type: 'DISCARD', cards: { ore: 4 } }, 's1');
    at = step(at.log, at.state, { type: 'MOVE_ROBBER', hex: hexAt(b) });
    expect(seatStats(at.log, 's1').discarded).toEqual({ cards: 4, times: 1 });
    expect(seatStats(at.log, 's1').robbedBy).toEqual({ s0: { seven: 1, knight: 0 } });

    const withKnight = edit(at.state, (d) => {
      seatOf(d, 's0').devCards.push({ type: 'knight', boughtOnTurn: 0, played: false });
      d.robberHex = hexAt(a);
    });
    at = step(at.log, withKnight, { type: 'PLAY_KNIGHT' });
    at = step(at.log, at.state, { type: 'MOVE_ROBBER', hex: hexAt(b) });
    expect(seatStats(at.log, 's1').robbedBy).toEqual({ s0: { seven: 1, knight: 1 } });
  });
});

describe('statistics of cards and trades', () => {
  it('counts Monopoly on both sides, Year of Plenty, trades and answers', () => {
    let state = mainPhase(bare(3));
    state = giveHand(state, 's0', { brick: 5 });
    state = giveHand(state, 's1', { ore: 3 });
    state = edit(state, (d) => {
      for (const type of ['monopoly', 'year_of_plenty', 'victory_point'] as const)
        seatOf(d, 's0').devCards.push({ type, boughtOnTurn: 0, played: false });
    });
    let at = step(startStats(state), state, { type: 'PLAY_MONOPOLY', resource: 'ore' });
    at = step(at.log, at.state, {
      type: 'PROPOSE_TRADE',
      give: { ore: 1 },
      want: { wool: 1 },
      to: ['s1', 's2'],
    });
    at.state = giveHand(at.state, 's2', { wool: 1 });
    const id = at.state.pendingTrade?.id ?? '';
    at = step(at.log, at.state, { type: 'RESPOND_TRADE', tradeId: id, accept: false }, 's1');
    at = step(at.log, at.state, { type: 'RESPOND_TRADE', tradeId: id, accept: true }, 's2');
    at = step(at.log, at.state, { type: 'CONFIRM_TRADE', tradeId: id, with: 's2' });
    at = step(at.log, at.state, { type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'grain' });
    const stats = finishStats(at.log, at.state);
    expect(stats.seats.s0).toMatchObject({
      monopoly: { gained: 3, lost: 0 },
      trades: { s2: 1 },
      offers: { made: 1, accepted: 0, declined: 0 },
      bank: { trades: 1, given: 4, taken: 1 },
      cards: [
        { type: 'monopoly', played: true },
        { type: 'year_of_plenty', played: false },
        { type: 'victory_point', played: false },
      ],
      points: { hiddenCards: 1, total: 1 },
    });
    expect(stats.seats.s1).toMatchObject({
      monopoly: { gained: 0, lost: 3 },
      offers: { made: 0, accepted: 0, declined: 1 },
    });
    expect(stats.seats.s2).toMatchObject({
      trades: { s0: 1 },
      offers: { made: 0, accepted: 1, declined: 0 },
    });
  });
});

/** The state as somebody sees it who knows nobody's cards, with made-up cards in place of the hidden ones. */
function publicOnly(state: GameState): GameState {
  return edit(state, (d) => {
    d.devDeck = d.devDeck.map(() => 'monopoly');
    d.rng.s = [1, 2, 3, 4];
    for (const id of d.seatOrder) {
      const seat = seatOf(d, id);
      seat.hand = { brick: handTotal(seat.hand), lumber: 0, wool: 0, grain: 0, ore: 0 };
      for (const c of seat.devCards) if (!c.played) c.type = 'monopoly';
    }
  });
}

describe('the public totals during the game (D-110)', () => {
  const total = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

  it('start at zero for every seat', () => {
    const state = createGame(presetConfig('standard', 2), 'live-seed-0001', players(2));
    const zero = {
      cards: 0,
      expected: 0,
      blocked: 0,
      stolen: 0,
      stole: 0,
      discarded: 0,
      trades: 0,
      bankTrades: 0,
    };
    expect(liveStats(startStats(state), 0)).toEqual({
      turns: 0,
      rolls: Array.from({ length: 11 }, () => 0),
      seats: { s0: zero, s1: zero },
    });
  });

  it('add up who took cards from whom, and what the robber held back', () => {
    const log = startStats(bare(3));
    const s0 = seatStats(log, 's0');
    s0.robbedBy = { s1: { seven: 2, knight: 1 }, s2: { seven: 0, knight: 4 } };
    s0.blockedBy = { s1: handOf({ ore: 2, wool: 1 }), s0: handOf({ ore: 1 }) };
    s0.trades = { s1: 2, s2: 3 };
    s0.expected = 3.14159;
    seatStats(log, 's1').robbedBy = { s2: { seven: 1, knight: 0 } };
    const live = liveStats(log, 7);
    expect(live.turns).toBe(7);
    expect(live.seats.s0).toMatchObject({
      stolen: 7,
      stole: 0,
      blocked: 4,
      trades: 5,
      expected: 3.1,
    });
    expect(live.seats.s1).toMatchObject({ stolen: 1, stole: 3 });
    expect(live.seats.s2).toMatchObject({ stolen: 0, stole: 5 });
  });

  it('miss nothing before the robber first moves: it starts on a desert on every map', () => {
    for (const size of [10, 19, 28, 29, 45, 60]) {
      const tiles = Array.from(
        { length: size },
        (_, i) => `h${(i % 4) - (Math.floor(i / 4) >> 1)},${Math.floor(i / 4)}`,
      );
      const map = {
        id: 'm'.repeat(22),
        name: 'Map',
        author: 'Ana',
        tags: [],
        ...centredShape({ tiles, ports: [] }),
        supplies: suggestSupplies(size),
      };
      const r = applyConfigPatch(presetConfig('standard', 3), { board: { map } });
      if (!r.ok) throw new Error(JSON.stringify(r.issues));
      for (let i = 0; i < 5; i += 1) {
        const state = createGame(r.config, `desert-seed-${size}-${i}`, players(3));
        expect(state.board.hexes[state.robberHex ?? '']).toMatchObject({
          terrain: 'desert',
          token: null,
        });
      }
    }
  });

  it('agree with the final statistics, and follow from public information alone', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 2, max: 4 }),
        (n, seats) => {
          const config = { ...presetConfig('standard', seats as 2 | 3 | 4), victoryTarget: 8 };
          let state = createGame(config, `live-seed-${n}`, players(seats));
          const rng = new Rng(seedToState(`live-bot-${n}`));
          let log = startStats(state);
          // Somebody at the table who sees no hidden card, keeping the same count.
          let outsider = startStats(publicOnly(state));
          const seen = { rolls: 0, stolen: 0, discarded: 0, trades: 0, bank: 0 };
          let turn = -1;
          for (let i = 0; i < 500 && state.turn.phase !== 'GAME_OVER'; i += 1) {
            if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== turn) {
              turn = state.turn.turnNumber;
              state = boost(state, rng);
            }
            const move = randomMove(state, rng);
            const r = applyAction(state, move.action, move.seat);
            if (!r.ok) continue;
            state = r.state;
            log = recordStats(log, state, r.events);
            const known = r.events.flatMap((e) => projectEventFor(e, 'public') ?? []);
            outsider = recordStats(outsider, publicOnly(state), known);
            const live = liveStats(log, state.turn.turnNumber);
            expect(liveStats(outsider, state.turn.turnNumber)).toEqual(live);
            for (const e of r.events) {
              if (e.type === 'DICE_ROLLED') seen.rolls += 1;
              if (e.type === 'STOLEN') seen.stolen += 1;
              if (e.type === 'DISCARDED') seen.discarded += e.count;
              if (e.type === 'TRADE_COMPLETED') seen.trades += 1;
              if (e.type === 'BANK_TRADED') seen.bank += 1;
            }
          }
          const live = liveStats(log, state.turn.turnNumber);
          const done = finishStats(log, state);
          expect(liveStatsSchema.safeParse(live).success).toBe(true);
          expect(live.turns).toBe(done.turns);
          expect(Object.keys(live.seats).sort()).toEqual([...state.seatOrder].sort());
          for (const id of state.seatOrder) {
            const s = done.seats[id];
            expect(live.seats[id]).toMatchObject({
              cards: handTotal(s?.produced ?? handOf({})),
              expected: s?.expected,
              discarded: s?.discarded.cards,
              bankTrades: s?.bank.trades,
            });
          }
          const all = Object.values(live.seats);
          expect(total(live.rolls)).toBe(seen.rolls);
          expect(total(all.map((s) => s.stolen))).toBe(seen.stolen);
          expect(total(all.map((s) => s.stole))).toBe(seen.stolen);
          expect(total(all.map((s) => s.discarded))).toBe(seen.discarded);
          expect(total(all.map((s) => s.trades))).toBe(2 * seen.trades);
          expect(total(all.map((s) => s.bankTrades))).toBe(seen.bank);
        },
      ),
      { numRuns: 25 },
    );
  });
});

describe('statistics of whole random games', () => {
  it('always agree with the final position, and never change the game', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 2, max: 4 }),
        async (n, seats) => {
          await Promise.resolve();
          const config = {
            ...presetConfig('standard', seats as 2 | 3 | 4),
            victoryTarget: 8,
          };
          let state = createGame(config, `stats-seed-${n}`, players(seats));
          const rng = new Rng(seedToState(`stats-bot-${n}`));
          let log = startStats(state);
          /** Everything each seat paid or was given outside the statistics. */
          const other: Partial<Record<SeatId, number>> = {};
          const add = (id: SeatId, cards: number) => {
            other[id] = (other[id] ?? 0) + cards;
          };
          const paid = (e: GameEvent) => {
            if (e.type === 'BUILT' && e.free !== true)
              add(e.seat, -handTotal(handOf(COSTS[e.piece])));
            if (e.type === 'DEV_CARD_BOUGHT') add(e.seat, -handTotal(handOf(COSTS.devCard)));
            if (e.type === 'TRADE_COMPLETED') {
              const net = handTotal(handOf(e.want)) - handTotal(handOf(e.give));
              add(e.from, net);
              add(e.with, -net);
            }
          };
          let turn = -1;
          for (let i = 0; i < 500 && state.turn.phase !== 'GAME_OVER'; i += 1) {
            if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== turn) {
              turn = state.turn.turnNumber;
              const had = handTotal(seatOf(state, state.turn.activeSeat).hand);
              state = boost(state, rng);
              add(
                state.turn.activeSeat,
                handTotal(seatOf(state, state.turn.activeSeat).hand) - had,
              );
            }
            const move = randomMove(state, rng);
            const r = applyAction(state, move.action, move.seat);
            if (!r.ok) continue;
            state = r.state;
            log = recordStats(log, state, r.events);
            r.events.forEach(paid);
          }
          const stats = finishStats(log, state);
          expect(gameStatsSchema.safeParse(stats).success).toBe(true);
          for (const id of state.seatOrder) {
            const s = stats.seats[id];
            if (s === undefined) throw new Error('no seat');
            const seat = seatOf(state, id);
            const robbed = Object.values(s.robbedBy).reduce((a, b) => a + b.seven + b.knight, 0);
            const robbing = state.seatOrder.reduce((a, from) => {
              const by = stats.seats[from]?.robbedBy[id];
              return a + (by === undefined ? 0 : by.seven + by.knight);
            }, 0);
            // Every card that ever came or went is in one of the totals.
            expect(
              s.starting +
                handTotal(s.produced) +
                robbing -
                robbed -
                s.discarded.cards +
                s.monopoly.gained -
                s.monopoly.lost +
                s.plenty +
                s.bank.taken -
                s.bank.given +
                (other[id] ?? 0),
            ).toBe(handTotal(seat.hand));
            expect(s.points.total).toBe(totalVp(state, seat));
            expect(
              s.points.settlements +
                2 * s.points.cities +
                (s.points.longestRoad ? 2 : 0) +
                (s.points.largestArmy ? 2 : 0) +
                s.points.hiddenCards,
            ).toBe(s.points.total);
            expect(stats.timeline.filter(([, who]) => who === id).at(-1)?.[2] ?? 0).toBe(
              s.points.total,
            );
            expect(s.cards.filter((c) => c.type === 'knight' && c.played)).toHaveLength(s.knights);
          }
        },
      ),
      { numRuns: 25 },
    );
  });
});
