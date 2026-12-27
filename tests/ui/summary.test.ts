import { describe, expect, it } from 'vitest';
import {
  finishStats,
  projectFor,
  recordStats,
  startStats,
  type GameState,
  type GameStats,
  type GameView,
} from '../../src/engine';
import { applyAction } from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { edit, newGame } from '../../src/engine/testing/kit';
import {
  blockedOf,
  boughtBy,
  cardCount,
  diceRows,
  durationText,
  rollRows,
  fateOf,
  highlights,
  luckOf,
  pointSources,
  pointSteps,
  pointsAt,
  robbedOf,
  signed,
  standings,
  sum,
  takenBy,
} from '../../src/ui/game/summary';
import {
  bankPrice,
  bestRollOf,
  leadOf,
  most,
  shortagesOf,
  takenWithCards,
  tradePairs,
} from '../../src/ui/game/moments';
import { paceOf, timeRows, timeText } from '../../src/ui/game/times';
import { tileInfo } from '../../src/ui/game/tile-info';
import { tileAt } from '../../src/ui/game/targets';

/** A random game to its end (or 900 moves), with its totals. */
function played(seed: string): { state: GameState; stats: GameStats; view: GameView } {
  let state = edit(newGame(4, {}, `summary-${seed}`), (d) => {
    d.config.victoryTarget = 5; // so that a random player gets there
  });
  let log = startStats(state);
  const rng = new Rng(seedToState(seed));
  let turn = -1;
  for (let i = 0; i < 900 && state.winner === null; i += 1) {
    if (state.turn.phase === 'PRE_ROLL' && state.turn.turnNumber !== turn) {
      turn = state.turn.turnNumber;
      state = boost(state, rng);
    }
    const move = randomMove(state, rng);
    const r = applyAction(state, move.action, move.seat);
    if (!r.ok) continue;
    state = r.state;
    log = recordStats(log, state, r.events);
  }
  return { state, stats: finishStats(log, state), view: projectFor(state, 's0') };
}
const games = ['a', 'b', 'c'].map(played);

describe('the end screens', () => {
  it('puts the winner first and everybody else by points', () => {
    for (const { view, stats } of games) {
      if (view.winner === null) continue;
      const list = standings(view);
      expect(list[0]?.seat).toBe(view.winner);
      expect(list[0]?.rank).toBe(1);
      const rest = list.slice(1).map((s) => s.total);
      expect(rest).toEqual([...rest].sort((a, b) => b - a));
      for (const s of list) expect(s.total).toBe(stats.seats[s.seat]?.points.total);
    }
    expect(games.some((g) => g.view.winner !== null)).toBe(true);
  });

  it('adds up the dice of everybody, and compares them with the average', () => {
    for (const { stats } of games) {
      const all = diceRows(stats, null);
      const each = (['s0', 's1', 's2', 's3'] as const).map((s) => diceRows(stats, s));
      all.forEach((row, i) => {
        expect(row.count).toBe(sum(each.map((rows) => rows[i]?.count ?? 0)));
      });
      expect(sum(all.map((r) => r.expected))).toBeCloseTo(sum(all.map((r) => r.count)));
    }
  });

  it('counts every stolen card once for the thief and once for the victim', () => {
    for (const { stats } of games) {
      const seats = ['s0', 's1', 's2', 's3'] as const;
      const lost = sum(Object.values(stats.seats).map(robbedOf));
      expect(sum(seats.map((s) => takenBy(stats, s)))).toBe(lost);
      for (const s of Object.values(stats.seats)) {
        const blocked = blockedOf(s);
        expect(sum(blocked.by.map((b) => b.cards))).toBe(blocked.total);
        expect(luckOf(s)).toBeCloseTo(cardCount(s.produced) - s.expected, 1);
      }
    }
  });

  it('only calls out what one player has more of than anybody else', () => {
    for (const { stats } of games) {
      const found = highlights(stats, ['s0', 's1', 's2', 's3']);
      expect(found.length).toBeLessThanOrEqual(3);
      expect(new Set(found.map((h) => h.id)).size).toBe(found.length);
    }
    const [game] = games;
    const seat = game?.stats.seats.s0;
    if (seat === undefined) throw new Error('no seat');
    const same = { ...game?.stats, seats: { s0: seat, s1: seat } } as GameStats;
    expect(highlights(same, ['s0', 's1'])).toEqual([]);
  });

  it('follows the points turn by turn up to the final score', () => {
    for (const { stats } of games)
      for (const seat of ['s0', 's1', 's2', 's3'] as const) {
        const steps = pointSteps(stats, seat);
        expect(new Set(steps.map((s) => s.turn)).size).toBe(steps.length);
        expect(pointsAt(steps, 0)).toBe(2);
        expect(pointsAt(steps, stats.turns)).toBe(stats.seats[seat]?.points.total);
      }
  });

  it('explains every point, and shows every card that was bought once', () => {
    for (const { stats } of games)
      for (const s of Object.values(stats.seats)) {
        expect(sum(pointSources(s).map((x) => x.points))).toBe(s.points.total);
        const groups = boughtBy(s);
        expect(sum(groups.map((g) => g.n))).toBe(s.cards.length);
        expect(new Set(groups.map((g) => g.type + g.fate)).size).toBe(groups.length);
      }
    expect(boughtBy(undefined)).toEqual([]);
    const cards = [
      { type: 'knight', turn: 3, played: false },
      { type: 'knight', turn: 1, played: true },
      { type: 'victory_point', turn: 2, played: false },
      { type: 'knight', turn: 4, played: true },
    ];
    expect(boughtBy({ ...games[0]?.stats.seats.s0, cards } as never)).toEqual([
      { type: 'knight', fate: 'used', n: 2 },
      { type: 'victory_point', fate: 'point', n: 1 },
      { type: 'knight', fate: 'never', n: 1 },
    ]);
  });

  it('says what became of a card, and how long it all took', () => {
    expect(fateOf({ type: 'victory_point', played: false })).toBe('point');
    expect(fateOf({ type: 'knight', played: true })).toBe('used');
    expect(fateOf({ type: 'monopoly', played: false })).toBe('never');
    expect([signed(2.5), signed(-1), signed(0)]).toEqual(['+2.5', '−1', '0']);
    expect(durationText(20_000)).toBe('Under a minute');
    expect(durationText(43 * 60_000)).toBe('43 min');
    expect(durationText(72 * 60_000)).toBe('1 h 12 min');
  });
});

const SEATS = ['s0', 's1', 's2', 's3'] as const;

describe('trading (D-115)', () => {
  it('counts a trade the same from both sides, and every pair once', () => {
    let traded = 0;
    for (const { stats } of games) {
      const pairs = tradePairs(stats, SEATS);
      expect(pairs).toHaveLength(6);
      for (const { a, b, n } of pairs) expect(n).toBe(stats.seats[b]?.trades[a] ?? 0);
      const each = sum(Object.values(stats.seats).map((s) => sum(Object.values(s.trades))));
      expect(2 * sum(pairs.map((p) => p.n))).toBe(each);
      traded += each;
    }
    expect(traded).toBeGreaterThan(0);
  });

  it('says what the bank took for a card', () => {
    const s = games[0]?.stats.seats.s0;
    if (s === undefined) throw new Error('no seat');
    const priced = (given: number, taken: number) =>
      bankPrice({ ...s, bank: { trades: taken, given, taken } });
    expect([priced(0, 0), priced(8, 2), priced(10, 3)]).toEqual([null, 4, 3.3]);
    for (const { stats } of games)
      for (const x of Object.values(stats.seats)) {
        const price = bankPrice(x);
        if (price !== null) expect(price >= 2 && price <= 4).toBe(true);
      }
  });
});

describe('the best moments (D-115)', () => {
  it('names everybody who reached the highest number, and nobody for nothing', () => {
    for (const { stats } of games) {
      const best = most(stats, SEATS, (s) => s.longestRoad);
      const all = SEATS.map((s) => stats.seats[s]?.longestRoad ?? 0);
      expect(best?.n).toBe(Math.max(...all));
      expect(best?.seats).toEqual(SEATS.filter((_, i) => all[i] === best?.n));
      expect(most(stats, SEATS, () => 0)).toBeNull();
      // What one player got with Monopoly, the others lost.
      const seats = Object.values(stats.seats);
      expect(sum(seats.map((s) => s.monopoly.gained))).toBe(sum(seats.map((s) => s.monopoly.lost)));
      expect(sum(seats.map(takenWithCards))).toBe(
        sum(seats.map((s) => s.monopoly.lost + s.plenty)),
      );
    }
  });

  it('finds the roll that brought the most, the first of equal ones', () => {
    const roll = (cards: number, total: number, turn: number) => ({
      bestRoll: { cards, total, turn },
    });
    const of = (seats: object) => bestRollOf({ seats } as GameStats, SEATS);
    expect(of({ s0: roll(3, 5, 4), s1: roll(4, 8, 9), s2: roll(4, 6, 7) })).toEqual({
      cards: 4,
      total: 6,
      turn: 7,
      seats: ['s2'],
    });
    expect(of({ s0: roll(4, 6, 7), s1: roll(4, 6, 7) })?.seats).toEqual(['s0', 's1']);
    expect(of({ s0: { bestRoll: null } })).toBeNull();
  });

  it('follows the lead by the points at the end of each turn', () => {
    const lead = (timeline: GameStats['timeline']) =>
      leadOf({ timeline } as GameStats, ['s0', 's1']);
    expect(lead([])).toBeNull();
    expect(
      lead([
        [0, 's0', 2],
        [0, 's1', 2],
      ]),
    ).toBeNull();
    // Level in between is no change of the lead.
    expect(
      lead([
        [1, 's0', 3],
        [2, 's1', 3],
        [3, 's0', 4],
      ]),
    ).toEqual({
      by: 3,
      seat: 's0',
      turn: 1,
      changes: 0,
    });
    // An award moves in two steps within one turn: s1 never led by 4.
    expect(
      lead([
        [1, 's0', 4],
        [1, 's1', 3],
        [2, 's1', 5],
        [2, 's0', 2],
        [3, 's0', 7],
      ]),
    ).toEqual({ by: 3, seat: 's1', turn: 2, changes: 2 });
  });

  it('agrees with the points at every turn of a whole game', () => {
    for (const { stats } of games) {
      const steps = SEATS.map((s) => pointSteps(stats, s));
      let by = 0;
      let changes = 0;
      let leader = -1;
      for (let turn = 0; turn <= stats.turns; turn += 1) {
        const at = steps.map((s) => pointsAt(s, turn));
        const [first = 0, second = 0] = [...at].sort((a, b) => b - a);
        by = Math.max(by, first - second);
        if (first === second) continue;
        if (leader >= 0 && leader !== at.indexOf(first)) changes += 1;
        leader = at.indexOf(first);
      }
      const lead = leadOf(stats, SEATS);
      expect([lead?.by ?? 0, lead?.changes ?? 0]).toEqual([by, changes]);
    }
  });

  it('lists what the bank ran out of, the most often first', () => {
    expect(shortagesOf({ shortages: { brick: 1, ore: 3 } } as GameStats)).toEqual([
      { resource: 'ore', n: 3 },
      { resource: 'brick', n: 1 },
    ]);
  });
});

describe('the time everybody took (D-116)', () => {
  const of = (rollMs: number, playMs: number, turns: number) => ({
    openingMs: 99_000,
    rollMs,
    playMs,
    turns,
    longest: turns === 0 ? null : { ms: rollMs, turn: 3 },
  });

  it('adds up the two parts and leaves the opening out', () => {
    const [row, none] = timeRows({ s0: of(20_000, 40_000, 4), s1: of(0, 0, 0) }, SEATS);
    expect(row).toMatchObject({ totalMs: 60_000, averageMs: 15_000, turns: 4 });
    expect(none).toMatchObject({ totalMs: 0, averageMs: null, longest: null });
  });

  it('gives a title by the average turn, and none when two are level', () => {
    const pace = (...ms: number[]) =>
      paceOf(timeRows(Object.fromEntries(ms.map((x, i) => [`s${i}`, of(0, x * 2, 2)])), SEATS));
    expect(pace(30_000, 10_000, 20_000)).toEqual({ quick: 's1', slow: 's0' });
    expect(pace(10_000, 10_400, 20_000)).toEqual({ quick: null, slow: 's2' });
    expect(pace(10_000, 10_000)).toEqual({ quick: null, slow: null });
    expect(pace(10_000)).toEqual({ quick: null, slow: null });
    expect(paceOf([])).toEqual({ quick: null, slow: null });
  });

  it('writes short and long times', () => {
    const text = [0, 400, 9_000, 59_600, 80_000, 120_000, 3_599_600, 4_320_000];
    expect(text.map(timeText)).toEqual([
      '0 s',
      '0 s',
      '9 s',
      '1 min',
      '1 min 20 s',
      '2 min',
      '1 h',
      '1 h 12 min',
    ]);
  });
});

describe('a tap on a tile', () => {
  it('tells the chance of its number and who stands at it', () => {
    for (const { view } of games) {
      let settlements = 0;
      for (const hex of Object.keys(view.board.hexes)) {
        const info = tileInfo(view, hex);
        expect(info?.robber).toBe(hex === view.robberHex);
        if (info?.token === 8) expect([info.ways, info.percent]).toEqual([5, 14]);
        if (info?.resource === null) expect(info.ways).toBe(0);
        settlements += sum(info?.owners.map((o) => o.settlements + o.cities) ?? []);
      }
      // Every building stands at one to three tiles.
      const buildings = Object.keys(view.pieces.buildings).length;
      expect(settlements).toBeGreaterThanOrEqual(buildings);
      expect(settlements).toBeLessThanOrEqual(3 * buildings);
    }
    expect(tileInfo(games[0]?.view as GameView, 'h9,9')).toBeNull();
  });

  it('means the number in the middle of a tile, and nothing out at sea', () => {
    const tiles = [
      { id: 'a', at: { x: 0, y: 0 } },
      { id: 'b', at: { x: 70, y: 0 } },
    ];
    expect(tileAt({ x: 5, y: 5 }, tiles, 40)).toEqual({ id: 'a', onNumber: true });
    expect(tileAt({ x: 40, y: 0 }, tiles, 40)).toEqual({ id: 'b', onNumber: false });
    expect(tileAt({ x: -60, y: 0 }, tiles, 40)).toBeNull();
  });
});

describe('the chart of rolls during the game (D-110)', () => {
  it('gives each total its count and the average for that many rolls', () => {
    const rows = rollRows([1, 0, 0, 0, 0, 35, 0, 0, 0, 0, 0]);
    expect(rows).toHaveLength(11);
    expect(rows[0]).toEqual({ total: 2, count: 1, expected: 1 });
    expect(rows[5]).toEqual({ total: 7, count: 35, expected: 6 });
    expect(rows.at(-1)).toEqual({ total: 12, count: 0, expected: 1 });
  });
});
