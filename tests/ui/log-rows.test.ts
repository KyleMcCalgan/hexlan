import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createGame,
  eventSchema,
  hintsFromView,
  presetConfig,
  projectEventFor,
  projectFor,
  type GameEvent,
} from '../../src/engine';
import { players } from '../../src/engine/testing/kit';
import { logGroups, type LogPart, type LogRow } from '../../src/ui/game/log-rows';

const view = projectFor(
  createGame({ ...presetConfig('standard', 3), seatOrderMode: 'lobby' }, 'log', players(3)),
  's0',
);
const [desert] = Object.entries(view.board.hexes).find(([, h]) => h.terrain === 'desert') ?? [''];
const [numbered, tile] = Object.entries(view.board.hexes).find(([, h]) => h.token !== null) ?? [];

const v = 1;
const start: GameEvent = {
  type: 'GAME_STARTED',
  version: 0,
  seed: 'log',
  order: ['s0', 's1', 's2'],
};
const turn = (n: number, seat: 's0' | 's1' | 's2' = 's0'): GameEvent => ({
  type: 'TURN_STARTED',
  version: n * 100,
  seat,
  turn: n,
});

/** One of every event, with what it shows as words for the parts. */
const EVERY: Record<GameEvent['type'], [GameEvent, string[]]> = {
  GAME_STARTED: [start, ['~- dice The game began']],
  SETUP_PLACED: [
    { type: 'SETUP_PLACED', version: v, seat: 's1', piece: 'road', at: 'e' },
    ['s1 road'],
  ],
  STARTING_RESOURCES: [
    { type: 'STARTING_RESOURCES', version: v, seat: 's1', gained: { ore: 1, brick: 2 } },
    ['s1 (+2brick +1ore)'],
  ],
  TURN_STARTED: [turn(3), []],
  TURN_ENDED: [{ type: 'TURN_ENDED', version: v, seat: 's0' }, []],
  DICE_ROLLED: [
    { type: 'DICE_ROLLED', version: v, seat: 's0', dice: [3, 5], total: 8 },
    ['s0 dice3,5=8'],
  ],
  RESOURCES_PRODUCED: [
    { type: 'RESOURCES_PRODUCED', version: v, gains: { s2: { wool: 2 }, s0: { grain: 1 } } },
    // One row each, in seat order.
    ['s0 (+1grain)', 's2 (+2wool)'],
  ],
  PRODUCTION_SHORTAGE: [
    { type: 'PRODUCTION_SHORTAGE', version: v, resource: 'ore', seats: ['s0'] },
    ['~- ore Bank ran short'],
  ],
  DISCARD_REQUIRED: [
    { type: 'DISCARD_REQUIRED', version: v, owed: { s1: 4 } },
    ['- robber Discard (@s1 ?4)'],
  ],
  DISCARDED: [
    { type: 'DISCARDED', version: v, seat: 's1', count: 3, cards: { wool: 3 } },
    ['s1 Discarded (-3wool)'],
  ],
  TILES_FOUND: [
    {
      type: 'TILES_FOUND',
      version: v,
      seat: 's1',
      tiles: [
        { hex: 'h0,0', terrain: 'forest', token: 8 },
        { hex: 'h1,0', terrain: 'desert', token: null },
      ],
    },
    ['s1 Found (lumber #8) (Desert)'],
  ],
  ROBBER_MOVED: [
    { type: 'ROBBER_MOVED', version: v, seat: 's1', hex: desert },
    ['s1 robber arrow (Desert)'],
  ],
  STOLEN: [
    { type: 'STOLEN', version: v, from: 's1', to: 's0', card: 'ore' },
    ['- hand ore (@s1 arrow @s0)'],
  ],
  BUILT: [
    { type: 'BUILT', version: v, seat: 's0', piece: 'road', at: 'e', free: true, vp: 2 },
    ['s0 road free'],
  ],
  DEV_CARD_BOUGHT: [
    { type: 'DEV_CARD_BOUGHT', version: v, seat: 's0', card: 'knight', deckCount: 20 },
    ['s0 Bought card:knight'],
  ],
  DEV_CARD_PLAYED: [
    { type: 'DEV_CARD_PLAYED', version: v, seat: 's0', card: 'knight' },
    ['s0 card:knight'],
  ],
  TRADE_PROPOSED: [
    {
      type: 'TRADE_PROPOSED',
      version: v,
      tradeId: 't',
      from: 's0',
      give: { wool: 1 },
      want: {},
      to: ['s1'],
    },
    ['~s0 Offers (1wool) trade nothing'],
  ],
  TRADE_RESPONDED: [
    { type: 'TRADE_RESPONDED', version: v, tradeId: 't', seat: 's1', accept: false },
    ['~s1 cross Declines'],
  ],
  TRADE_COMPLETED: [
    {
      type: 'TRADE_COMPLETED',
      version: v,
      tradeId: 't',
      from: 's0',
      with: 's1',
      give: { wool: 1 },
      want: { ore: 2 },
    },
    ['s0 (1wool) trade (2ore) @s1'],
  ],
  TRADE_CANCELLED: [
    { type: 'TRADE_CANCELLED', version: v, tradeId: 't', reason: 'cancelled' },
    ['~- cross Offer withdrawn'],
  ],
  BANK_TRADED: [
    { type: 'BANK_TRADED', version: v, seat: 's0', give: 'brick', giveCount: 4, take: 'ore' },
    ['s0 Bank 4brick trade 1ore'],
  ],
  AWARD_CHANGED: [
    { type: 'AWARD_CHANGED', version: v, award: 'longestRoad', from: null, to: 's2', size: 5 },
    ['s2 laurel Longest Road 5'],
  ],
  GAME_WON: [
    { type: 'GAME_WON', version: v, winner: 's0', scores: { s0: 10 }, hiddenVp: {} },
    ['s0 trophy Wins (star 10)'],
  ],
  SHIP_MOVED: [
    { type: 'SHIP_MOVED', version: v, seat: 's1', from: 'e0,0E', to: 'e1,0E' },
    ['s1 ship moved'],
  ],
  PIRATE_MOVED: [
    { type: 'PIRATE_MOVED', version: v, seat: 's1', hex: null },
    ['s1 pirate off the map'],
  ],
  GOLD_FOUND: [{ type: 'GOLD_FOUND', version: v, owed: { s1: 2 } }, []],
  GOLD_CHOSEN: [
    { type: 'GOLD_CHOSEN', version: v, seat: 's1', cards: { ore: 2 } },
    ['s1 gold (+2ore)'],
  ],
  BONUS_POINTS: [
    { type: 'BONUS_POINTS', version: v, seat: 's1', source: 'islands', points: 2, at: 'v', vp: 5 },
    ['s1 new island (star +2)'],
  ],
  NEUTRAL_PLACED: [
    { type: 'NEUTRAL_PLACED', version: v, seat: 's1', owner: 's2', piece: 'road', at: 'e0,0E' },
    ['~s1 @s2 road'],
  ],
  TOKENS_GAINED: [
    { type: 'TOKENS_GAINED', version: v, seat: 's1', count: 2, from: 'settlement' },
    ['s1 +2 tokens'],
  ],
  TOKENS_SPENT: [
    { type: 'TOKENS_SPENT', version: v, seat: 's1', count: 1, on: 'trade' },
    ['s1 −1 token'],
  ],
  CARDS_MOVED: [
    { type: 'CARDS_MOVED', version: v, from: 's1', to: 's0', count: 2 },
    ['s1 ?2 arrow @s0'],
  ],
  ROBBER_SENT_HOME: [
    { type: 'ROBBER_SENT_HOME', version: v, seat: 's1', hex: null },
    ['s1 robber arrow off the map'],
  ],
  KNIGHT_RETIRED: [{ type: 'KNIGHT_RETIRED', version: v, seat: 's1' }, ['s1 Gave up card:knight']],
};

function partText(p: LogPart): string {
  const sign = { gain: '+', loss: '-' };
  switch (p.kind) {
    case 'seat':
      return `@${p.seat}`;
    case 'dice':
      return `dice${p.dice.join(',')}=${String(p.total)}`;
    case 'cards':
      return `${p.way ? sign[p.way] : ''}${String(p.count)}${p.resource}`;
    case 'hidden':
      return `${p.way ? sign[p.way] : ''}?${String(p.count)}`;
    case 'art':
      return p.art;
    case 'devcard':
      return `card:${p.card}`;
    case 'token':
      return `#${String(p.token)}`;
    case 'word':
      return p.text;
    case 'group':
      return `(${p.parts.map(partText).join(' ')})`;
  }
}

const rowText = (r: LogRow) =>
  `${r.muted ? '~' : ''}${r.lead ?? '-'} ${r.parts.map(partText).join(' ')}`;
const rows = (...events: GameEvent[]) => logGroups(events, view).flatMap((g) => g.rows);
const shown = (...events: GameEvent[]) => rows(...events).map(rowText);

describe('log rows', () => {
  it.each(Object.entries(EVERY))('%s', (_, [event, expected]) => {
    expect(eventSchema.safeParse(event).success).toBe(true);
    expect(shown(event)).toEqual(expected);
    for (const row of rows(event)) expect(row.text).not.toBe('');
  });

  it('shows a face-down card for what this player may not see', () => {
    const hidden = (e: GameEvent) => shown(projectEventFor(e, 's2') ?? e);
    expect(hidden(EVERY.STOLEN[0])).toEqual(['- hand cardBack (@s1 arrow @s0)']);
    expect(hidden(EVERY.DISCARDED[0])).toEqual(['s1 Discarded -?3']);
    expect(hidden(EVERY.DEV_CARD_BOUGHT[0])).toEqual(['s0 Bought cardBack']);
    expect(rows(projectEventFor(EVERY.STOLEN[0], 's2') ?? start)[0]?.text).not.toContain('ore');
  });

  it('shows what Year of Plenty and Monopoly brought', () => {
    const played = { type: 'DEV_CARD_PLAYED', version: v, seat: 's0' } as const;
    expect(shown({ ...played, card: 'year_of_plenty', take: ['ore', 'ore'] })).toEqual([
      's0 card:year_of_plenty (+2ore)',
    ]);
    expect(
      shown({ ...played, card: 'monopoly', resource: 'wool', taken: { s1: 2, s2: 1 } }),
    ).toEqual(['s0 card:monopoly +3wool (@s1 -2wool) (@s2 -1wool)']);
  });

  it('says which tile the robber went to, and when nobody holds an award', () => {
    expect(
      shown({ type: 'ROBBER_MOVED', version: v, seat: 's0', hex: numbered ?? '' })[0],
    ).toContain(`#${String(tile?.token)}`);
    expect(
      shown({
        type: 'AWARD_CHANGED',
        version: v,
        award: 'largestArmy',
        from: 's0',
        to: null,
        size: 0,
      }),
    ).toEqual(['~- laurel Largest Army Nobody']);
  });

  it('groups by turn, newest first, with what came before the first turn as the start', () => {
    const groups = logGroups(
      [
        start,
        EVERY.SETUP_PLACED[0],
        turn(1),
        { type: 'DICE_ROLLED', version: 101, seat: 's0', dice: [1, 1], total: 2 },
        { type: 'BUILT', version: 102, seat: 's0', piece: 'city', at: 'v', vp: 3 },
        { type: 'TURN_ENDED', version: 103, seat: 's0' },
        turn(2, 's1'),
      ],
      view,
    );
    expect(groups.map((g) => [g.kind, g.turn, g.seat, g.rows.map(rowText)])).toEqual([
      ['turn', 2, 's1', []],
      ['turn', 1, 's0', ['s0 city', 's0 dice1,1=2']],
      ['start', null, null, ['s1 road', '~- dice The game began']],
    ]);
    expect(groups[0]?.text).toContain('turn 2');
  });

  it('puts the opening of a real game under the start: sessions never tell that a game has begun', () => {
    const game = createGame(
      { ...presetConfig('standard', 3), seatOrderMode: 'lobby' },
      'log',
      players(3),
    );
    const seat = game.turn.activeSeat;
    const vertex = hintsFromView(projectFor(game, seat)).settlementVertices[0] ?? '';
    const first = applyAction(game, { type: 'SETUP_PLACE_SETTLEMENT', vertex }, seat);
    if (!first.ok) throw new Error(first.error);
    expect(first.events.length).toBeGreaterThan(0);
    expect(logGroups(first.events, view).map((g) => g.kind)).toEqual(['start']);
  });

  it('keeps the rows of a turn whose start is no longer kept', () => {
    const groups = logGroups([{ ...EVERY.DICE_ROLLED[0], version: 57 }, turn(2)], view);
    expect(groups.map((g) => g.kind)).toEqual(['turn', 'earlier']);
    expect(groups[1]?.rows).toHaveLength(1);
    expect(logGroups([], view)).toEqual([]);
  });

  it('gives every row its own key', () => {
    const built = { type: 'BUILT', version: 7, seat: 's0', piece: 'road', at: 'e', vp: 2 } as const;
    const keys = rows(built, built, EVERY.RESOURCES_PRODUCED[0]).map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
