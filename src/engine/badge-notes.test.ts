import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyAction } from './apply';
import {
  badgeLogSchema,
  badgeNotesSchema,
  finishBadges,
  noteTimeout,
  recordBadges,
  startBadgeLog,
  type BadgeLog,
  type SeatBadgeNotes,
} from './badge-notes';
import { centredShape } from './board/map';
import { applyConfigPatch, presetConfig } from './config';
import { createGame } from './create';
import { handTotal } from './hand';
import type { Resource, SeatId } from './ids';
import { gameRecordSchema, makeRecord } from './record';
import { Rng, seedToState } from './rng';
import type { Action, GameEvent } from './schemas';
import { finishStats, recordStats, startStats, type GameStats } from './stats';
import { boost, randomMove } from './testing/bot';
import { bare, edit, giveHand, mainPhase, must, players } from './testing/kit';
import type { GameState } from './types';

const RICH = { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 };
const given = { host: null, ownMap: false };

/** A game in the hands of a host: every action is folded. */
class Table {
  log: BadgeLog;
  constructor(public state: GameState) {
    this.log = startBadgeLog(state);
  }
  act(action: Action, actor?: SeatId): this {
    const r = must(this.state, action, actor);
    this.state = r.state;
    this.log = recordBadges(this.log, r.state, r.events);
    return this;
  }
  nextTurn(): this {
    this.act({ type: 'END_TURN' });
    this.state = mainPhase(this.state);
    return this;
  }
  offer(give: Resource, want: Resource, to: SeatId[], answers: boolean[]): string {
    this.act({ type: 'PROPOSE_TRADE', give: { [give]: 1 }, want: { [want]: 1 }, to });
    const id = this.state.pendingTrade?.id ?? '';
    answers.forEach((accept, i) => this.act({ type: 'RESPOND_TRADE', tradeId: id, accept }, to[i]));
    return id;
  }
  trade(give: Resource, want: Resource, who: SeatId): this {
    const tradeId = this.offer(give, want, [who], [true]);
    return this.act({ type: 'CONFIRM_TRADE', tradeId, with: who });
  }
  notes(id: SeatId): SeatBadgeNotes {
    const stats = finishStats(startStats(this.state), this.state);
    const s = finishBadges(this.log, this.state, stats, given).seats[id];
    if (s === undefined) throw new Error('no seat');
    return s;
  }
}

function rich(n = 3): Table {
  let state = mainPhase(bare(n));
  for (const id of state.seatOrder) state = giveHand(state, id, RICH);
  return new Table(state);
}

describe('turns with a trade', () => {
  it('count once a turn, for both sides', () => {
    const t = rich();
    t.trade('brick', 'ore', 's1').trade('wool', 'ore', 's1').trade('wool', 'grain', 's2');
    expect([t.notes('s0'), t.notes('s1'), t.notes('s2')].map((s) => s.tradeTurns)).toEqual([
      1, 1, 1,
    ]);
    t.nextTurn().trade('brick', 'wool', 's0');
    expect([t.notes('s0'), t.notes('s1'), t.notes('s2')].map((s) => s.tradeTurns)).toEqual([
      2, 2, 1,
    ]);
  });

  it('do not count cards handed back and forth, however often', () => {
    const t = rich(2);
    t.trade('brick', 'ore', 's1');
    for (let i = 0; i < 6; i += 1) {
      t.nextTurn();
      const back = i % 2 === 0;
      if (t.state.turn.activeSeat === 's1')
        t.trade(back ? 'brick' : 'ore', back ? 'ore' : 'brick', 's0');
      else t.trade(back ? 'ore' : 'brick', back ? 'brick' : 'ore', 's1');
    }
    expect(t.notes('s0').tradeTurns).toBe(1);
    expect(t.notes('s1').tradeTurns).toBe(1);
  });

  it('do not count two trades undone one after the other', () => {
    const t = rich(2);
    t.trade('brick', 'ore', 's1').nextTurn().trade('wool', 'grain', 's0').nextTurn();
    expect(t.notes('s0').tradeTurns).toBe(2);
    t.trade('wool', 'grain', 's1').nextTurn().trade('brick', 'ore', 's0');
    expect(t.notes('s0').tradeTurns).toBe(2);
  });

  it('count the same trade again when nothing was handed back', () => {
    const t = rich(2);
    t.trade('brick', 'ore', 's1').nextTurn().nextTurn().trade('brick', 'ore', 's1');
    expect(t.notes('s0').tradeTurns).toBe(2);
  });

  it('remember a bounded number of trades', () => {
    const t = rich(2);
    const { state } = t;
    let log = t.log;
    for (let i = 0; i < 700; i += 1)
      log = recordBadges(
        log,
        edit(state, (d) => void (d.turn.turnNumber = i + 1)),
        [
          {
            type: 'TRADE_COMPLETED',
            version: 1,
            tradeId: 't1',
            from: 's0',
            with: 's1',
            give: { brick: 1 },
            want: { ore: 1 },
          },
        ],
      );
    expect(log.seats.s0?.tradeTurns).toBe(700);
    expect(badgeLogSchema.safeParse(log).success).toBe(true);
  });
});

describe('turns on which everybody refused', () => {
  const refused = (t: Table, id: SeatId = 's0') => t.notes(id).refusedTurns;

  it('count once a turn, also when the offer is still open', () => {
    const t = rich();
    t.offer('brick', 'ore', ['s1', 's2'], [false, false]);
    expect(refused(t)).toBe(1);
    t.offer('wool', 'ore', ['s1'], [false]);
    expect(refused(t)).toBe(1);
    t.nextTurn();
    expect(refused(t)).toBe(1);
    t.offer('wool', 'ore', ['s0'], [false]);
    t.nextTurn();
    expect(refused(t, 's1')).toBe(1);
    expect(refused(t)).toBe(1);
  });

  it('do not count while somebody has not answered or has accepted', () => {
    const t = rich();
    t.offer('brick', 'ore', ['s1', 's2'], [false]);
    expect(refused(t)).toBe(0);
    t.offer('brick', 'ore', ['s1', 's2'], [false, true]);
    t.nextTurn();
    expect(refused(t)).toBe(0);
  });

  it('do not count when somebody thinks again, whatever comes of it', () => {
    const t = rich();
    const tradeId = t.offer('brick', 'ore', ['s1'], [false]);
    t.act({ type: 'RESPOND_TRADE', tradeId, accept: true }, 's1');
    t.act({ type: 'CONFIRM_TRADE', tradeId, with: 's1' });
    t.nextTurn();
    expect(refused(t)).toBe(0);
    expect(t.notes('s0').tradeTurns).toBe(1);
  });

  it('count a refused offer beside a finished trade', () => {
    const t = rich();
    t.offer('brick', 'ore', ['s1'], [false]);
    t.trade('wool', 'ore', 's2').nextTurn();
    expect(refused(t)).toBe(1);
  });
});

describe('the other notes', () => {
  it('count only bank trades that give four', () => {
    const t = rich();
    t.act({ type: 'BANK_TRADE', give: 'brick', giveCount: 4, take: 'ore' });
    t.log = recordBadges(t.log, t.state, [
      { type: 'BANK_TRADED', version: 1, seat: 's0', give: 'ore', giveCount: 3, take: 'wool' },
    ]);
    expect(t.notes('s0').fourForOne).toBe(1);
    expect(t.notes('s1').fourForOne).toBe(0);
  });

  it('count an award only when it comes straight from another player', () => {
    const t = rich();
    const change = (from: SeatId | null, to: SeatId | null): GameEvent => ({
      type: 'AWARD_CHANGED',
      version: 1,
      award: 'longestRoad',
      from,
      to,
      size: 5,
    });
    t.log = recordBadges(t.log, t.state, [
      change(null, 's0'),
      change('s0', null),
      change(null, 's0'),
    ]);
    expect(t.notes('s0').taken).toBe(0);
    t.log = recordBadges(t.log, t.state, [
      change('s0', 's1'),
      change('s1', 's0'),
      change('s0', 's1'),
    ]);
    expect(t.notes('s0').taken).toBe(1);
    expect(t.notes('s1').taken).toBe(2);
  });

  it('count timeouts by player', () => {
    const t = rich();
    t.log = noteTimeout(noteTimeout(t.log, 's1'), 's1');
    expect(t.notes('s1').timeouts).toBe(2);
    expect(t.notes('s0').timeouts).toBe(0);
  });

  it('know the own turns and the points at half time', () => {
    const state = bare(3);
    const stats: GameStats = {
      ...finishStats(startStats(state), state),
      turns: 11,
      timeline: [
        [0, 's0', 2],
        [0, 's1', 2],
        [5, 's0', 3],
        [5, 's1', 4],
        [6, 's0', 9],
      ],
    };
    const { seats } = finishBadges(startBadgeLog(state), state, stats, given);
    expect(state.seatOrder.map((id) => seats[id]?.ownTurns)).toEqual([4, 4, 3]);
    expect(state.seatOrder.map((id) => seats[id]?.halfway)).toEqual([3, 4, 0]);
  });

  it('say who hosted, whether the timer was on and whether the map was drawn by the host', () => {
    const state = bare(2);
    const stats = finishStats(startStats(state), state);
    const own = { host: 's1', ownMap: true } as const;
    const notes = finishBadges(startBadgeLog(state), state, stats, own);
    // No drawn map was played on, whatever the host says.
    expect(notes).toMatchObject({ host: 's1', ownMap: false, timed: true });
    const tiles = Array.from({ length: 19 }, (_, i) => `h${i % 5},${Math.floor(i / 5)}`);
    const map = {
      id: 'map-00000000000000000001',
      name: 'Mine',
      author: '',
      tags: [],
      ...centredShape({ tiles, ports: [] }),
    };
    const config = applyConfigPatch(state.config, { turnTimer: false });
    const drawn = edit(state, (d) => {
      if (config.ok) d.config = config.config;
      d.config.board = { ...d.config.board, layout: 'custom', map };
    });
    expect(finishBadges(startBadgeLog(drawn), drawn, stats, own)).toMatchObject({
      ownMap: true,
      timed: false,
    });
  });
});

describe('the notes in a record', () => {
  const state = edit(bare(2), (d) => {
    d.winner = 's0';
    d.turn.phase = 'GAME_OVER';
  });
  const stats = finishStats(startStats(state), state);
  const badges = finishBadges(startBadgeLog(state), state, stats, { host: 's0', ownMap: false });
  const input = {
    gameId: 'game-0000000000000000001',
    finishedAt: 5,
    durationMs: 6,
    state,
    stats,
    playerIds: {},
  };

  it('are optional: a record without them is as it was', () => {
    const record = makeRecord(input);
    expect('badges' in record).toBe(false);
    expect(gameRecordSchema.parse(record)).toEqual(record);
  });

  it('are kept, and stay small', () => {
    const record = makeRecord({ ...input, badges });
    expect(gameRecordSchema.parse(JSON.parse(JSON.stringify(record)))).toEqual(record);
    expect(record.badges).toEqual(badges);
    const four = finishBadges(
      startBadgeLog(bare(4)),
      bare(4),
      finishStats(startStats(bare(4)), bare(4)),
      given,
    );
    expect(JSON.stringify(four).length).toBeLessThan(1000);
  });

  it('are refused about somebody who did not play, or with anything unknown', () => {
    const with_ = (b: unknown) =>
      gameRecordSchema.safeParse({ ...makeRecord(input), badges: b }).success;
    expect(with_(badges)).toBe(true);
    expect(with_({ ...badges, host: null })).toBe(true);
    expect(with_({ ...badges, host: 's3' })).toBe(false);
    expect(with_({ ...badges, seats: { ...badges.seats, s2: badges.seats.s0 } })).toBe(false);
    expect(with_({ ...badges, extra: 1 })).toBe(false);
    expect(with_({ ...badges, seats: { s0: { ...badges.seats.s0, taken: -1 } } })).toBe(false);
  });
});

describe('notes of whole random games', () => {
  it('fit the schema, survive JSON at any point and agree with the statistics', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 2, max: 4 }),
        async (seed, count) => {
          await Promise.resolve();
          const config = { ...presetConfig('standard', count as 2 | 3 | 4), victoryTarget: 8 };
          let state = createGame(config, `badge-seed-${seed}`, players(count));
          const rng = new Rng(seedToState(`badge-bot-${seed}`));
          let stats = startStats(state);
          let log = startBadgeLog(state);
          let turn = -1;
          const seen = { four: 0, taken: 0, tradeTurns: new Set<number>() };
          for (let i = 0; i < 500 && state.turn.phase !== 'GAME_OVER'; i += 1) {
            if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== turn) {
              turn = state.turn.turnNumber;
              state = boost(state, rng);
            }
            const move = randomMove(state, rng);
            const r = applyAction(state, move.action, move.seat);
            if (!r.ok) continue;
            state = r.state;
            stats = recordStats(stats, state, r.events);
            if (i % 50 === 0) log = badgeLogSchema.parse(JSON.parse(JSON.stringify(log)));
            log = recordBadges(log, state, r.events);
            for (const e of r.events) {
              if (e.type === 'BANK_TRADED' && e.giveCount === 4) seen.four += 1;
              if (e.type === 'AWARD_CHANGED' && e.from !== null && e.to !== null) seen.taken += 1;
              if (e.type === 'TRADE_COMPLETED') seen.tradeTurns.add(state.turn.turnNumber);
            }
          }
          const done = finishStats(stats, state);
          const notes = finishBadges(log, state, done, { host: 's0', ownMap: false });
          expect(badgeNotesSchema.safeParse(notes).success).toBe(true);
          expect(badgeLogSchema.safeParse(log).success).toBe(true);
          expect(Object.keys(notes.seats).sort()).toEqual([...state.seatOrder].sort());
          let [turns, four, taken] = [0, 0, 0];
          for (const id of state.seatOrder) {
            const mine = notes.seats[id];
            const s = done.seats[id];
            if (mine === undefined || s === undefined) throw new Error('no seat');
            const rolls = s.rolls.reduce((a, b) => a + b, 0);
            // The last turn may end before the roll.
            expect(mine.ownTurns - rolls).toBeGreaterThanOrEqual(0);
            expect(mine.ownTurns - rolls).toBeLessThanOrEqual(1);
            expect(mine.bestRoll).toBeLessThanOrEqual(handTotal(s.produced));
            expect(mine.discarded).toBe(s.discarded.cards);
            const trades = Object.values(s.trades).reduce((a, b) => a + b, 0);
            expect(mine.tradeTurns).toBeLessThanOrEqual(Math.min(trades, seen.tradeTurns.size));
            expect(mine.tradeTurns > 0).toBe(trades > 0);
            expect(mine.refusedTurns).toBeLessThanOrEqual(mine.ownTurns);
            expect(mine.refusedTurns).toBeLessThanOrEqual(s.offers.made);
            expect(mine.halfway).toBeLessThanOrEqual(12);
            turns += mine.ownTurns;
            four += mine.fourForOne;
            taken += mine.taken;
          }
          expect(turns).toBe(state.turn.turnNumber);
          expect(four).toBe(seen.four);
          expect(taken).toBe(seen.taken);
        },
      ),
      { numRuns: 25 },
    );
  });
});
