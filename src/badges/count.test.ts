import { performance } from 'node:perf_hooks';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { GameRecord, RecordPlayer, SeatBadgeNotes } from '@/engine';
import {
  BADGE_IDS,
  BADGE_RULES,
  GRADES,
  earnedIn,
  hardest,
  shelfOf,
  type BadgeId,
  type BadgeState,
  type LevelOf,
  type Shelf,
  type TableSize,
} from './index';
import { FEWEST_POINTS, NORMAL_SUPPLIES } from './count';
import { ruleOf } from './rules';

const id = (name: string) => name.padEnd(22, '0');
const ME = id('me');
const ANN = id('ann');
const BOB = id('bob');
const CAT = id('cat');
const RELAXED = id('relaxed');
const SHARP = id('sharp');
const SEAT_IDS = ['s0', 's1', 's2', 's3'] as const;
const levelOf: LevelOf = (p) => (p === RELAXED ? 'relaxed' : p === SHARP ? 'sharp' : null);

type Player = Partial<RecordPlayer & SeatBadgeNotes>;
interface Game {
  /** This player and then the others: two of them by default. */
  mine?: Player;
  others?: Player[];
  /** Where the winner sits: 0 is this player. */
  winner?: number;
  host?: number | null;
  ownMap?: boolean;
  timed?: boolean;
  target?: number;
  map?: string;
  supplies?: Record<string, number>;
  /** Older than the badges. */
  old?: boolean;
  at?: number;
  gameId?: string;
}

const NOTES: SeatBadgeNotes = {
  ownTurns: 60,
  bestRoll: 0,
  blocked: 0,
  discarded: 0,
  fourForOne: 0,
  tradeTurns: 0,
  refusedTurns: 0,
  taken: 0,
  halfway: 5,
  timeouts: 0,
};
const NOTE_KEYS = Object.keys(NOTES);

let made = 0;
/** A game that earns this player nothing by itself: lost by 6 points, without the timer, on somebody else's phone. */
function game(g: Game = {}): GameRecord {
  made += 1;
  const others = g.others ?? [{ playerId: ANN }];
  const list = [g.mine ?? {}, ...others];
  const winner = g.winner ?? 1;
  const target = g.target ?? FEWEST_POINTS[list.length === 2 ? 'two' : 'more'];
  const seat = (i: number) => SEAT_IDS[i] ?? 's0';
  const only = (p: Player, notes: boolean) =>
    Object.fromEntries(Object.entries(p).filter(([k]) => NOTE_KEYS.includes(k) === notes));
  const record: GameRecord = {
    schema: 1,
    gameId: g.gameId ?? `game-${String(made).padStart(20, '0')}`,
    finishedAt: g.at ?? made,
    durationMs: 1,
    turns: 80,
    winner: seat(winner),
    players: list.map((p, i): RecordPlayer => ({
      seat: seat(i),
      playerId: i === 0 ? ME : id(`other${i}`),
      name: `P${i}`,
      colour: 'c1',
      points: i === winner ? target : target - 6,
      settlements: 1,
      cities: 0,
      longestRoad: false,
      largestArmy: false,
      hiddenCards: 0,
      roadLength: 0,
      knights: 0,
      produced: 50,
      expected: 50,
      sevens: 0,
      stolen: 0,
      trades: 0,
      bankTrades: 0,
      ...only(p, false),
    })),
    rules: {
      playerCount: list.length,
      victoryTarget: target,
      supplies: { ...NORMAL_SUPPLIES, ...g.supplies },
      board: {
        layout: 'random',
        ...(g.map === undefined ? {} : { layout: 'custom', map: { id: g.map, name: 'M' } }),
      },
    },
    ...(g.old === true
      ? {}
      : {
          badges: {
            host: g.host === undefined || g.host === null ? null : seat(g.host),
            ownMap: g.ownMap ?? false,
            timed: g.timed ?? false,
            seats: Object.fromEntries(
              list.map((p, i) => [seat(i), { ...NOTES, ...only(p, true) }]),
            ),
          },
        }),
  };
  return record;
}

const people = (n: number): Player[] =>
  [ANN, BOB, CAT].slice(0, n).map((playerId) => ({ playerId }));
const sizes: [TableSize, number][] = [
  ['two', 1],
  ['more', 2],
  ['more', 3],
];
const at = (shelf: Shelf, badge: BadgeId): BadgeState => {
  const found = shelf.find((b) => b.id === badge);
  if (found === undefined) throw new Error(`no ${badge}`);
  return found;
};
const badge = (which: BadgeId, ...records: GameRecord[]) =>
  at(shelfOf(records, ME, levelOf), which);
const gradeIn = (which: BadgeId, ...records: GameRecord[]) => badge(which, ...records).grade;
const times = (n: number, g: () => GameRecord) => Array.from({ length: n }, g);

it('the games of these tests earn nothing by themselves', () => {
  for (const [, n] of sizes) {
    const record = game({ others: people(n) });
    expect(shelfOf([record], ME, levelOf).filter((b) => b.grade !== null)).toEqual([]);
  }
});

describe('the bars', () => {
  it('there is a rule for every badge, in the order of the ids', () => {
    expect(BADGE_RULES.map((r) => r.id)).toEqual([...BADGE_IDS]);
  });

  it('badges that go over many games do not depend on the number of players', () => {
    for (const r of BADGE_RULES) if (r.kind !== 'game') expect(r.bars.two).toEqual(r.bars.more);
  });
});

/** For each badge of one game: a game in which this player has just that number. */
const BY_NUMBER: [BadgeId, (n: number, others: number) => Game][] = [
  ['lucky-seven', (n) => ({ mine: { sevens: n } })],
  ['dice-owe-me', (n) => ({ mine: { produced: 40, expected: 40 + n } })],
  ['against-the-odds', (n) => ({ mine: { produced: 40, expected: 40 + n }, winner: 0 })],
  ['harvest-festival', (n) => ({ mine: { bestRoll: n } })],
  ['light-fingers', (n) => ({ mine: { stolen: n } })],
  ['robbers-favourite', (n) => ({ mine: { blocked: n } })],
  ['should-have-spent-it', (n) => ({ mine: { discarded: n } })],
  ['at-ease-general', (n) => ({ mine: { knights: n } })],
  ['four-sheep', (n) => ({ mine: { fourForOne: n } })],
  ['lets-make-a-deal', (n) => ({ mine: { tradeTurns: n } })],
  ['no-takers', (n) => ({ mine: { refusedTurns: n } })],
  ['long-way-home', (n) => ({ mine: { roadLength: n } })],
  ['mine-now', (n) => ({ mine: { taken: n } })],
  ['up-my-sleeve', (n) => ({ mine: { hiddenCards: n }, winner: 0 })],
  ['back-from-the-dead', (n) => ({ mine: { halfway: 5 - n }, winner: 0 })],
  ['home-before-supper', (n) => ({ mine: { ownTurns: n }, winner: 0 })],
  [
    'photo-finish',
    (n, others) => ({
      mine: { points: 20 - n },
      others: people(others).map((p) => ({ ...p, points: 20 })),
    }),
  ],
];

describe.each(BY_NUMBER)('%s', (which, make) => {
  const fewer = which === 'home-before-supper' || which === 'photo-finish';
  it.each(sizes)('for %s with %i others: each bar, and just below it', (size, n) => {
    const bars = ruleOf(which).bars[size];
    const build = (value: number) => game({ others: people(n), ...make(value, n) });
    GRADES.forEach((grade) => {
      const bar = bars[grade - 1] ?? null;
      if (bar === null) return;
      expect(gradeIn(which, build(bar)), `at ${bar}`).toBe(grade);
      const below = grade === 1 ? null : grade - 1;
      expect(gradeIn(which, build(fewer ? bar + 1 : bar - 1)), `next to ${bar}`).toBe(below);
    });
    const top = Math.max(...bars.map((b) => b ?? 0));
    if (!fewer) expect(gradeIn(which, build(top + 5))).toBe(bars.filter((b) => b !== null).length);
  });
});

describe('single games', () => {
  it('what only a winner can do is nothing for a loser', () => {
    const mine = { produced: 0, hiddenCards: 5, halfway: 0, ownTurns: 5 };
    const shelf = shelfOf([game({ mine })], ME, levelOf);
    for (const which of [
      'against-the-odds',
      'up-my-sleeve',
      'back-from-the-dead',
      'home-before-supper',
    ] as const)
      expect(at(shelf, which).grade).toBeNull();
  });

  it('a tenth of a card below the bar is not enough', () => {
    expect(gradeIn('dice-owe-me', game({ mine: { produced: 40, expected: 44.9 } }))).toBeNull();
    expect(gradeIn('dice-owe-me', game({ mine: { produced: 40, expected: 45 } }))).toBe(1);
  });

  it('City Planner goes by cities, and settlements for its last steps', () => {
    const step = (n: number, cities: number, settlements: number) =>
      gradeIn('city-planner', game({ others: people(n), mine: { cities, settlements } }));
    expect([step(1, 2, 5), step(1, 3, 0), step(1, 3, 5), step(1, 4, 0)]).toEqual([null, 1, 1, 2]);
    expect([step(1, 4, 2), step(1, 4, 3), step(1, 4, 4), step(1, 4, 5)]).toEqual([2, 3, 3, 4]);
    expect([step(2, 1, 5), step(2, 2, 0), step(2, 3, 2)]).toEqual([null, 1, 2]);
    expect([step(3, 4, 0), step(3, 4, 1), step(3, 4, 2)]).toEqual([3, 3, 4]);
  });

  it('Landslide wants twice the points of every other player, and is Gold', () => {
    const win = (mine: number, ...points: number[]) =>
      gradeIn(
        'landslide',
        game({
          winner: 0,
          mine: { points: mine },
          others: people(points.length).map((p, i) => ({ ...p, points: points[i] ?? 0 })),
        }),
      );
    expect(win(15, 7)).toBe(3);
    expect(win(15, 8)).toBeNull();
    expect(win(16, 8)).toBe(3);
    expect(win(10, 5, 2, 4)).toBe(3);
    expect(win(10, 5, 6, 4)).toBeNull();
    expect(win(10, 0, 0)).toBe(3);
    const lost = game({ mine: { points: 4 }, others: [{ playerId: ANN, points: 15 }] });
    expect(gradeIn('landslide', lost)).toBeNull();
  });

  it('Photo Finish is for the whole table, first to last', () => {
    const three = (winner: number) =>
      game({
        winner,
        mine: { points: winner === 0 ? 10 : 9 },
        others: [
          { playerId: ANN, points: winner === 0 ? 9 : 10 },
          { playerId: BOB, points: 8 },
        ],
      });
    expect(gradeIn('photo-finish', three(0))).toBe(2);
    expect(gradeIn('photo-finish', three(1))).toBe(2);
    const tie = game({ mine: { points: 15 }, others: [{ playerId: ANN, points: 15 }] });
    expect(gradeIn('photo-finish', tie)).toBe(3);
  });

  it('Back From the Dead looks at whoever led at half time', () => {
    const others = [
      { playerId: ANN, halfway: 4 },
      { playerId: BOB, halfway: 8 },
    ];
    expect(gradeIn('back-from-the-dead', game({ winner: 0, others }))).toBe(3);
  });

  it("nobody can earn Nobody's Island", () => {
    expect(badge('nobodys-island', game({ winner: 0 }))).toEqual({
      id: 'nobodys-island',
      grade: null,
      count: 0,
      progress: null,
      since: null,
    });
  });
});

describe('how often', () => {
  const sevens = (n: number, more: Game = {}) => game({ mine: { sevens: n }, ...more });

  it('counts the games of the best grade only, from its first', () => {
    const games = [sevens(8), sevens(9), sevens(12), sevens(10), sevens(13), sevens(8)];
    expect(badge('lucky-seven', ...games)).toEqual({
      id: 'lucky-seven',
      grade: 3,
      count: 2,
      progress: null,
      since: { gameId: games[2]?.gameId, finishedAt: games[2]?.finishedAt },
    });
  });

  it('puts games for two and for more people on one shelf, each by its own bars', () => {
    const games = [sevens(8), sevens(4, { others: people(2) }), sevens(4)];
    expect(badge('lucky-seven', ...games)).toMatchObject({ grade: 1, count: 2 });
  });
});

/** Badges that add up: how to make one that counts, and one that does not. */
const wins = () => game({ winner: 0 });
const TOTALS: [BadgeId, (i: number) => GameRecord, () => GameRecord][] = [
  ['king-of-the-hill', wins, () => game()],
  ['one-turn-away', () => game({ mine: { points: 14 } }), () => game({ mine: { points: 13 } })],
  ['hotspot-hero', () => game({ host: 0 }), () => game({ host: 1, others: [{ playerId: null }] })],
  [
    'island-maker',
    (i) => game({ host: 0, ownMap: true, map: `map-${i}` }),
    () => game({ host: 0, ownMap: true, map: 'map-0' }),
  ],
  ['old-rivals', () => game(), () => game({ others: people(2) })],
  [
    'outsmarted',
    () => game({ winner: 0, others: [{ playerId: SHARP }] }),
    () => game({ winner: 0, others: [{ playerId: RELAXED }] }),
  ],
];

describe.each(TOTALS)('%s', (which, make, other) => {
  it('adds up to each bar and counts on past it', () => {
    const bars = ruleOf(which).bars.two;
    const all = times(Math.max(...bars.map((b) => b ?? 0)) + 3, () => game()).map((_, i) =>
      make(i),
    );
    GRADES.forEach((grade) => {
      const bar = bars[grade - 1] ?? 0;
      const next = bars.slice(grade)[0] ?? null;
      expect(badge(which, ...all.slice(0, bar))).toMatchObject({
        grade,
        count: 1,
        progress: next === null ? null : { at: bar, next },
        since: { gameId: all[bar - 1]?.gameId },
      });
      if (bar > 1)
        expect(badge(which, ...all.slice(0, bar - 1))).toMatchObject({
          grade: grade === 1 ? null : grade - 1,
          progress: { at: bar - 1, next: bar },
        });
    });
    expect(badge(which, ...all)).toMatchObject({ grade: 4, count: 4 });
  });

  it('leaves out what does not belong to it', () => {
    const first = times(1, () => make(0));
    const before = badge(which, ...first);
    expect(badge(which, ...first, other()).progress).toEqual(before.progress);
    expect(badge(which, ...first, other()).count).toBe(before.count);
  });
});

describe('Island Maker and Old Rivals', () => {
  it('a map counts only on the phone of who drew it and hosted', () => {
    expect(gradeIn('island-maker', game({ host: 1, ownMap: true, map: 'm' }))).toBeNull();
    expect(gradeIn('island-maker', game({ host: 0, ownMap: false, map: 'm' }))).toBeNull();
    expect(gradeIn('island-maker', game({ host: 0, ownMap: true }))).toBeNull();
    expect(gradeIn('island-maker', game({ host: 0, ownMap: true, map: 'm' }))).toBe(1);
  });

  it('the group with the most games counts, under its latest names', () => {
    const games = [
      ...times(5, () => game({ others: [{ playerId: ANN, name: 'Ann' }] })),
      ...times(4, () => game({ others: people(2) })),
      game({
        others: [
          { playerId: BOB, name: 'Bobby' },
          { playerId: ANN, name: 'Annie' },
        ],
      }),
      game({ others: people(2).map((p) => ({ ...p, name: p.playerId === ANN ? 'Anna' : 'Bob' })) }),
    ];
    const rivals = badge('old-rivals', ...games);
    expect(rivals).toMatchObject({ grade: 1, count: 2, progress: { at: 6, next: 25 } });
    // The first group got there first.
    expect(rivals.since?.gameId).toBe(games[4]?.gameId);
    expect(rivals.names).toEqual(['Anna', 'Bob']);
    expect(badge('old-rivals').names).toBeUndefined();
  });

  it('a guest without an id is nobody to be a rival of', () => {
    const guest = () => game({ others: [{ playerId: null }] });
    expect(badge('old-rivals', ...times(6, guest))).toMatchObject({
      grade: null,
      progress: { at: 0, next: 5 },
    });
  });
});

describe('games in a row', () => {
  const lost = () => game();
  const clean = () => game({ timed: true });
  const late = () => game({ timed: true, mine: { timeouts: 1 } });

  it.each([
    ['on-a-roll', wins, lost],
    ['quick-hands', clean, late],
  ] as const)('%s reaches each bar with the best run, and counts runs', (which, on, off) => {
    const bars = ruleOf(which).bars.two;
    GRADES.forEach((grade) => {
      const bar = bars[grade - 1] ?? 0;
      const next = bars.slice(grade)[0] ?? null;
      const run = times(bar, on);
      const got = badge(which, ...run);
      expect(got).toMatchObject({ grade, count: 1, since: { gameId: run.at(-1)?.gameId } });
      expect(got.progress).toEqual(next === null ? null : { at: bar, next });
      expect(gradeIn(which, ...run.slice(1))).toBe(grade === 1 ? null : grade - 1);
    });
    const [first, second] = bars;
    const [a, b] = [first ?? 0, second ?? 0];
    const runs = [...times(b, on), off(), ...times(a, on), off(), ...times(b, on), off()];
    expect(badge(which, ...runs)).toMatchObject({ grade: 2, count: 2, progress: { at: 0 } });
    // One run that goes on is still one run.
    expect(badge(which, ...times(b + 1, on))).toMatchObject({ grade: 2, count: 1 });
  });

  it('a game that is not theirs to judge neither ends a run nor makes it longer', () => {
    const between = [
      game({ others: [{ playerId: SHARP }], timed: true, mine: { timeouts: 2 } }),
      game({ target: 8, timed: true, mine: { timeouts: 2 } }),
      game({ old: true }),
    ];
    expect(badge('on-a-roll', wins(), ...between, wins())).toMatchObject({ grade: 1, count: 1 });
    expect(badge('quick-hands', clean(), ...between, clean()).progress).toEqual({ at: 2, next: 3 });
    // Without the timer nobody can run out of time.
    expect(badge('quick-hands', clean(), lost(), clean()).progress).toEqual({ at: 2, next: 3 });
    const won = game({ winner: 0, others: [{ playerId: RELAXED }] });
    expect(badge('on-a-roll', wins(), won).progress).toEqual({ at: 1, next: 2 });
  });
});

describe('which games count', () => {
  /** A game with everything in it, won. */
  const all = (more: Game = {}): GameRecord =>
    game({
      winner: 0,
      host: 0,
      ownMap: true,
      timed: true,
      map: 'mine',
      mine: {
        points: 30,
        sevens: 20,
        produced: 10,
        expected: 50,
        stolen: 40,
        knights: 12,
        roadLength: 15,
        cities: 4,
        settlements: 5,
        hiddenCards: 5,
        halfway: 0,
        ownTurns: 10,
        bestRoll: 12,
        blocked: 40,
        discarded: 40,
        fourForOne: 40,
        tradeTurns: 12,
        refusedTurns: 12,
        taken: 5,
      },
      ...more,
    });
  const earned = (...records: GameRecord[]) =>
    shelfOf(records, ME, levelOf)
      .filter((b) => b.grade !== null)
      .map((b) => b.id);
  const anyRules = ['island-maker', 'hotspot-hero', 'old-rivals'];

  it('a normal game between people gives all it can', () => {
    const not = ['on-a-roll', 'photo-finish', 'one-turn-away', 'old-rivals', 'outsmarted'];
    expect(earned(all())).toEqual(
      BADGE_IDS.filter((b) => !not.includes(b) && ruleOf(b).secret === undefined),
    );
  });

  it('a game from before the badges gives none', () => {
    expect(earned(...times(6, () => all({ old: true })))).toEqual([]);
  });

  it('a game the player was not in, or was in twice, gives none', () => {
    expect(shelfOf([all()], id('nobody'), levelOf).every((b) => b.grade === null)).toBe(true);
    expect(earned(all({ others: [{ playerId: ME }] }))).toEqual([]);
    const { badges, ...rest } = all();
    if (badges === undefined) throw new Error('no notes');
    expect(earned({ ...rest, badges: { ...badges, seats: { s1: NOTES } } })).toEqual([]);
  });

  it.each([RELAXED, SHARP])('a game against the computer (%s) gives only some', (playerId) => {
    const games = times(6, () => all({ others: [{ playerId }] }));
    expect(earned(...games)).toEqual([
      'lucky-seven',
      'dice-owe-me',
      'harvest-festival',
      'at-ease-general',
      'long-way-home',
      'city-planner',
      ...(playerId === SHARP ? ['outsmarted'] : []),
    ]);
    expect(earned(all({ target: 14, others: [{ playerId }] }))).toEqual([]);
  });

  it('a short game counts only for being there', () => {
    const [two, more] = [people(1), people(2)];
    expect(earned(...times(5, () => all({ target: 14, others: two })))).toEqual(anyRules);
    expect(earned(...times(5, () => all({ target: 9, others: more })))).toEqual(anyRules);
    // Ten points are enough for three, not for two.
    expect(earned(all({ target: 10, others: more }))).toContain('king-of-the-hill');
    expect(earned(all({ target: 10, others: two }))).not.toContain('king-of-the-hill');
    expect(earned(all({ target: 18, others: two }))).toContain('king-of-the-hill');
  });

  it.each(Object.keys(NORMAL_SUPPLIES))('neither does a game with another number of %s', (key) => {
    const games = times(5, () => all({ supplies: { [key]: 12 } }));
    expect(earned(...games)).toEqual(anyRules);
  });

  it('rules that cannot be read are not the normal ones', () => {
    for (const rules of [{}, { victoryTarget: '15', supplies: 3 }, { victoryTarget: 15 }])
      expect(earned({ ...all(), rules })).toEqual(['hotspot-hero']);
  });
});

describe('what one game brought', () => {
  it('new and better first, then the grade, then the rarer', () => {
    const before = [game({ mine: { sevens: 14, stolen: 12 }, host: 0 })];
    const now = game({
      winner: 0,
      mine: { sevens: 14, stolen: 22, knights: 6, hiddenCards: 3 },
      host: 0,
    });
    expect(earnedIn([...before, now], now.gameId, ME, levelOf)).toEqual([
      { id: 'light-fingers', grade: 4, count: 1, how: 'raised' },
      { id: 'up-my-sleeve', grade: 2, count: 1, how: 'new' },
      { id: 'at-ease-general', grade: 2, count: 1, how: 'new' },
      { id: 'king-of-the-hill', grade: 1, count: 1, how: 'new' },
      { id: 'lucky-seven', grade: 4, count: 2, how: 'again' },
    ]);
  });

  it('nothing from a worse game, one that is not there or one that does not count', () => {
    const best = game({ mine: { sevens: 14 } });
    const worse = game({ mine: { sevens: 8 } });
    expect(earnedIn([best, worse], worse.gameId, ME, levelOf)).toEqual([]);
    expect(earnedIn([best], 'other', ME, levelOf)).toEqual([]);
    const old = game({ mine: { sevens: 14 }, old: true });
    expect(earnedIn([best, old], old.gameId, ME, levelOf)).toEqual([]);
  });

  it('a second run of wins is not told again', () => {
    const lost = () => game({ others: people(2) });
    const games = [wins(), wins(), lost(), wins(), wins()];
    const last = games.at(-1)?.gameId ?? '';
    expect(badge('on-a-roll', ...games).count).toBe(2);
    expect(earnedIn(games, last, ME, levelOf)).toEqual([]);
  });
});

describe('the badge of the hidden game', () => {
  const flown = (best?: number, records: GameRecord[] = []) =>
    at(shelfOf(records, ME, levelOf, best), 'when-sheep-fly');

  it.each([
    [0, null, 10],
    [9, null, 10],
    [10, 1, 25],
    [24, 1, 25],
    [25, 2, 50],
    [49, 2, 50],
    [50, 3, 100],
    [99, 3, 100],
    [100, 4, null],
    [1234, 4, null],
  ])('a best of %i', (best, grade, next) => {
    expect(flown(best)).toEqual({
      id: 'when-sheep-fly',
      grade,
      count: grade === null ? 0 : 1,
      progress: next === null ? null : { at: best, next },
      since: null,
    });
  });

  it('is not there without a flight, and secret', () => {
    expect(flown()).toEqual(flown(0));
    expect(ruleOf('when-sheep-fly').secret).toBe(true);
  });

  it('has nothing to do with the finished games, nor they with it', () => {
    const games = [game({ winner: 0, mine: { sevens: 14 } }), game({ host: 0 })];
    expect(flown(30, games)).toEqual(flown(30));
    const others = (best: number) =>
      shelfOf(games, ME, levelOf, best).filter((b) => b.id !== 'when-sheep-fly');
    expect(others(100)).toEqual(others(0));
  });

  it('comes just after a run of wins among the hardest', () => {
    const full = BADGE_IDS.map((b) => ({ ...flown(10), id: b }));
    const order = hardest(full, 99).map((b) => b.id);
    expect(order[order.indexOf('on-a-roll') + 1]).toBe('when-sheep-fly');
    expect(hardest(shelfOf([], ME, levelOf, 60), 3).map((b) => b.id)).toEqual(['when-sheep-fly']);
  });

  it('a better score never lowers the grade', async () => {
    const score = fc.integer({ min: 0, max: 200 });
    await fc.assert(
      fc.property(score, score, async (a, b) => {
        await Promise.resolve();
        const [low, high] = [flown(Math.min(a, b)), flown(Math.max(a, b))];
        expect(high.grade ?? 0).toBeGreaterThanOrEqual(low.grade ?? 0);
        for (const { grade, progress } of [low, high]) {
          expect(progress === null).toBe(grade === 4);
          if (progress !== null) expect(progress.at).toBeLessThan(progress.next);
        }
      }),
    );
  });
});

describe('the hardest badges', () => {
  it('are the highest grades, then the rarest, and only those earned', () => {
    const shelf = shelfOf(
      [game({ winner: 0, host: 0, mine: { sevens: 14, stolen: 22, hiddenCards: 3 } })],
      ME,
      levelOf,
    );
    expect(hardest(shelf, 3).map((b) => b.id)).toEqual([
      'light-fingers',
      'lucky-seven',
      'up-my-sleeve',
    ]);
    expect(hardest(shelf, 99)).toHaveLength(5);
    expect(hardest(shelfOf([], ME, levelOf), 3)).toEqual([]);
  });

  it('every badge has its own place, so the order is always the same', () => {
    const full = BADGE_IDS.map((b) => ({
      id: b,
      grade: 1 as const,
      count: 1,
      progress: null,
      since: null,
    }));
    const order = hardest(full, 99).map((b) => b.id);
    expect(new Set(order).size).toBe(BADGE_IDS.length);
    expect(hardest([...full].reverse(), 99).map((b) => b.id)).toEqual(order);
  });
});

const small = (max: number) => fc.integer({ min: 0, max });
const playerArb: fc.Arbitrary<Player> = fc.record({
  points: fc.integer({ min: 2, max: 16 }),
  cities: small(4),
  settlements: small(5),
  hiddenCards: small(5),
  roadLength: small(15),
  knights: small(11),
  produced: small(60),
  sevens: small(15),
  stolen: small(24),
  ownTurns: fc.integer({ min: 10, max: 40 }),
  bestRoll: small(10),
  blocked: small(32),
  tradeTurns: small(10),
  refusedTurns: small(9),
  taken: small(4),
  halfway: small(10),
  timeouts: fc.constantFrom(0, 0, 1),
});
const gameArb: fc.Arbitrary<GameRecord> = fc
  .record({
    mine: playerArb,
    others: fc.array(
      fc
        .tuple(playerArb, fc.constantFrom(ANN, ANN, BOB, CAT, SHARP, RELAXED, null))
        .map(([p, playerId]) => ({ ...p, playerId })),
      { minLength: 1, maxLength: 3 },
    ),
    winner: fc.constantFrom(0, 0, 1),
    host: fc.constantFrom(0, 1, null),
    ownMap: fc.boolean(),
    timed: fc.boolean(),
    target: fc.constantFrom(8, 10, 15, 15),
    map: fc.constantFrom('a', 'b', 'c', 'd'),
    old: fc.constantFrom(false, false, false, true),
    // Often the same moment: then the id decides.
    at: small(12),
  })
  .map((g) => game(g));
const gamesArb = fc.array(gameArb, { maxLength: 40 });
const shelf = (records: readonly GameRecord[]) => shelfOf(records, ME, levelOf);

describe('whatever was played', () => {
  it('the order in which the games are stored does not matter', async () => {
    await fc.assert(
      fc.property(
        gamesArb.chain((g) =>
          fc.tuple(fc.constant(g), fc.shuffledSubarray(g, { minLength: g.length })),
        ),
        async ([games, mixed]) => {
          await Promise.resolve();
          expect(shelf(mixed)).toEqual(shelf(games));
        },
      ),
    );
  });

  it('one more game never lowers a badge, only a run in progress', async () => {
    await fc.assert(
      fc.property(gamesArb, gameArb, async (games, more) => {
        await Promise.resolve();
        const after = shelf([...games, more]);
        for (const b of shelf(games)) {
          // A lost game that turns up late can split a run in two.
          if (ruleOf(b.id).kind === 'streak') continue;
          const now = at(after, b.id);
          expect(now.grade ?? 0).toBeGreaterThanOrEqual(b.grade ?? 0);
          if (now.grade === b.grade) expect(now.count).toBeGreaterThanOrEqual(b.count);
        }
      }),
    );
  });

  it('every badge hangs together: grade, count, progress and the game it is from', async () => {
    await fc.assert(
      fc.property(gamesArb, async (games) => {
        await Promise.resolve();
        const all = shelf(games);
        expect(all.map((b) => b.id)).toEqual([...BADGE_IDS]);
        for (const b of all) {
          const rule = ruleOf(b.id);
          expect(b.count > 0).toBe(b.grade !== null);
          expect(b.since !== null).toBe(b.grade !== null);
          if (b.since !== null) expect(games.some((g) => g.gameId === b.since?.gameId)).toBe(true);
          if (b.grade !== null) expect(rule.bars.two[b.grade - 1] ?? null).not.toBeNull();
          if (rule.kind === 'game') expect(b.progress).toBeNull();
          else if (b.progress !== null) expect(b.progress.at).toBeLessThan(b.progress.next);
        }
      }),
    );
  });

  it('what a game brought is the difference between the two shelves', async () => {
    await fc.assert(
      fc.property(gamesArb, gameArb, async (games, more) => {
        await Promise.resolve();
        const [before, after] = [shelf(games), shelf([more, ...games])];
        const brought = earnedIn([more, ...games], more.gameId, ME, levelOf);
        for (const b of after) {
          const old = at(before, b.id);
          const told = brought.find((e) => e.id === b.id);
          const better = (b.grade ?? 0) > (old.grade ?? 0);
          const again =
            ruleOf(b.id).kind === 'game' && b.grade === old.grade && b.count > old.count;
          expect(told !== undefined).toBe(better || again);
          if (told === undefined) continue;
          expect(told).toEqual({
            id: b.id,
            grade: b.grade,
            count: b.count,
            how: !better ? 'again' : old.grade === null ? 'new' : 'raised',
          });
        }
        expect(brought.map((e) => e.id)).not.toContain('when-sheep-fly');
        const hows = brought.map((e) => e.how === 'again');
        expect(hows).toEqual([...hows].sort());
      }),
    );
  });
});

it('two thousand games are counted in a moment', () => {
  const games = times(2000, () =>
    game({ winner: made % 2, others: people(1 + (made % 3)), timed: true }),
  );
  shelf(games);
  const runs = times(5, () => game()).map(() => {
    const start = performance.now();
    shelf(games);
    return performance.now() - start;
  });
  // Alone it is 10 to 25 ms. The limit is for a busy machine, and still far below what quadratic work would take.
  expect(Math.min(...runs)).toBeLessThan(250);
});
