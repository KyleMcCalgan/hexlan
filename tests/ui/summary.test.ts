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
