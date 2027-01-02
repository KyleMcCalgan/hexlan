import { describe, expect, it } from 'vitest';
import { eventsOf, replayTables, replayView, turnStarts, type GameEvent } from '../../src/engine';
import {
  cardsText,
  handChanges,
  heldCards,
  replayPaints,
  stepDice,
  stepLines,
  stepTitle,
  turnBack,
  turnOn,
} from '../../src/ui/replays/watch-model';
import { PAINTS, playedGame } from '../kit/replay-kit';

const game = playedGame({ players: 4 });
const tables = replayTables(game.replay);
const view = replayView(game.replay, game.replay.start);
const [a, b] = ['s0', 's1'] as const;
const version = 1;

/** One event of every kind, with everything in it that a finished game has. */
const EVENTS: { [K in GameEvent['type']]: [Extract<GameEvent, { type: K }>, string] } = {
  GAME_STARTED: [{ type: 'GAME_STARTED', version, seed: 'x', order: [a] }, 'The game began.'],
  SETUP_PLACED: [
    { type: 'SETUP_PLACED', version, seat: a, piece: 'road', at: 'e' },
    'Ana placed a road.',
  ],
  STARTING_RESOURCES: [
    { type: 'STARTING_RESOURCES', version, seat: a, gained: { ore: 1 } },
    'Ana received 1 ore.',
  ],
  TURN_STARTED: [{ type: 'TURN_STARTED', version, seat: b, turn: 3 }, "Ben's turn 3 began."],
  DICE_ROLLED: [
    { type: 'DICE_ROLLED', version, seat: a, dice: [3, 5], total: 8 },
    'Ana rolled 8 (3 + 5).',
  ],
  RESOURCES_PRODUCED: [
    { type: 'RESOURCES_PRODUCED', version, gains: { s0: { wool: 1 }, s1: { grain: 2 } } },
    'Ana received 1 wool. Ben received 2 grain.',
  ],
  PRODUCTION_SHORTAGE: [
    { type: 'PRODUCTION_SHORTAGE', version, resource: 'ore', seats: [a] },
    'The bank ran short of ore.',
  ],
  DISCARD_REQUIRED: [
    { type: 'DISCARD_REQUIRED', version, owed: { s1: 4 } },
    'Players must discard: Ben 4.',
  ],
  DISCARDED: [
    { type: 'DISCARDED', version, seat: b, count: 2, cards: { brick: 2 } },
    'Ben discarded 2 brick.',
  ],
  TILES_FOUND: [
    {
      type: 'TILES_FOUND',
      version,
      seat: a,
      tiles: [
        { hex: 'h0,0', terrain: 'forest', token: 8 },
        { hex: 'h1,0', terrain: 'desert', token: null },
      ],
    },
    'Ana found Forest 8, Desert.',
  ],
  ROBBER_MOVED: [{ type: 'ROBBER_MOVED', version, seat: a, hex: 'h0,0' }, 'Ana moved the robber.'],
  STOLEN: [{ type: 'STOLEN', version, from: b, to: a, card: 'wool' }, 'Ana stole wool from Ben.'],
  BUILT: [{ type: 'BUILT', version, seat: a, piece: 'city', at: 'v', vp: 3 }, 'Ana built a city.'],
  DEV_CARD_BOUGHT: [
    { type: 'DEV_CARD_BOUGHT', version, seat: b, card: 'knight', deckCount: 3 },
    'Ben bought a Knight.',
  ],
  DEV_CARD_PLAYED: [
    {
      type: 'DEV_CARD_PLAYED',
      version,
      seat: a,
      card: 'monopoly',
      resource: 'ore',
      taken: { s1: 2 },
    },
    'Ana took every ore: Ben 2.',
  ],
  TRADE_PROPOSED: [
    {
      type: 'TRADE_PROPOSED',
      version,
      tradeId: 't',
      from: a,
      give: { ore: 1 },
      want: { wool: 1 },
      to: [b],
    },
    'Ana offered 1 ore for 1 wool.',
  ],
  TRADE_RESPONDED: [
    { type: 'TRADE_RESPONDED', version, tradeId: 't', seat: b, accept: false },
    'Ben declined the offer.',
  ],
  TRADE_COMPLETED: [
    {
      type: 'TRADE_COMPLETED',
      version,
      tradeId: 't',
      from: a,
      with: b,
      give: { ore: 1 },
      want: { wool: 1 },
    },
    'Ana traded with Ben: 1 ore for 1 wool.',
  ],
  TRADE_CANCELLED: [
    { type: 'TRADE_CANCELLED', version, tradeId: 't', reason: 'cancelled' },
    'The offer was withdrawn.',
  ],
  BANK_TRADED: [
    { type: 'BANK_TRADED', version, seat: a, give: 'wool', giveCount: 4, take: 'ore' },
    'Ana traded 4 wool for 1 ore with the bank.',
  ],
  AWARD_CHANGED: [
    { type: 'AWARD_CHANGED', version, award: 'longestRoad', from: null, to: a, size: 5 },
    'Longest Road went to Ana.',
  ],
  TURN_ENDED: [{ type: 'TURN_ENDED', version, seat: a }, 'Ana ended the turn.'],
  GAME_WON: [
    { type: 'GAME_WON', version, winner: b, scores: { s1: 10 }, hiddenVp: {} },
    'Ben won the game.',
  ],
  SHIP_MOVED: [
    { type: 'SHIP_MOVED', version, seat: a, from: 'e0,0E', to: 'e1,0E' },
    'Ana moved a ship.',
  ],
  PIRATE_MOVED: [{ type: 'PIRATE_MOVED', version, seat: a, hex: 'h0,0' }, 'Ana moved the pirate.'],
  GOLD_FOUND: [
    { type: 'GOLD_FOUND', version, owed: { s1: 2 } },
    'Cards to choose for gold: Ben 2.',
  ],
  GOLD_CHOSEN: [
    { type: 'GOLD_CHOSEN', version, seat: a, cards: { ore: 2 } },
    'Ana took 2 ore for gold.',
  ],
  BONUS_POINTS: [
    { type: 'BONUS_POINTS', version, seat: a, source: 'islands', points: 2, at: 'v', vp: 5 },
    'Ana gets 2 points for a new island.',
  ],
  NEUTRAL_PLACED: [
    { type: 'NEUTRAL_PLACED', version, seat: a, owner: b, piece: 'road', at: 'e0,0E' },
    'Ana placed a neutral road.',
  ],
  TOKENS_GAINED: [
    { type: 'TOKENS_GAINED', version, seat: a, count: 2, from: 'settlement' },
    'Ana got trade tokens: 2.',
  ],
  TOKENS_SPENT: [
    { type: 'TOKENS_SPENT', version, seat: a, count: 1, on: 'trade' },
    'Ana spent trade tokens: 1.',
  ],
  CARDS_MOVED: [
    { type: 'CARDS_MOVED', version, from: a, to: b, count: 2 },
    'Ana gave 2 cards to Ben.',
  ],
  ROBBER_SENT_HOME: [
    { type: 'ROBBER_SENT_HOME', version, seat: a, hex: null },
    'Ana sent the robber away.',
  ],
  KNIGHT_RETIRED: [{ type: 'KNIGHT_RETIRED', version, seat: a }, 'Ana gave a Knight away.'],
};

describe('the caption of a step', () => {
  // The seats of the view keep their names whatever the turn order is.
  it.each(Object.values(EVENTS))('says what happened: $0.type', (event, line) => {
    expect(stepLines([event], view)).toEqual([line]);
  });

  it('never says "you" in any step of a whole game', () => {
    for (let p = 1; p < tables.length; p += 1) {
      const lines = stepLines(eventsOf(game.replay, p), view);
      expect(lines.join(' ')).not.toMatch(/\bYou\b|undefined|\{/);
    }
  });

  it('gives the dice of a roll only', () => {
    expect(stepDice([EVENTS.DICE_ROLLED[0]])).toEqual([3, 5]);
    expect(stepDice([EVENTS.TURN_ENDED[0]])).toBeNull();
  });

  it('names the opening and the turns', () => {
    expect(stepTitle(game.replay.start, 0, 9)).toBe('Opening · Move 0 of 9');
    const last = tables[tables.length - 1] ?? game.replay.start;
    expect(stepTitle(last, 9, 9)).toBe(`Turn ${last.dyn.turn.turnNumber} · Move 9 of 9`);
  });
});

describe('moving through a replay', () => {
  const starts = turnStarts(tables);
  const end = tables.length - 1;

  it('goes back to the start of the turn, then to the one before', () => {
    const [first = 0, second = 0] = starts.slice(-2);
    expect(turnBack(starts, second + 1)).toBe(second);
    expect(turnBack(starts, second)).toBe(first);
    expect(turnBack(starts, 0)).toBe(0);
  });

  it('goes on to the next turn, and at last to the end', () => {
    expect(turnOn(starts, 0, end)).toBe(starts[1]);
    expect(turnOn(starts, starts[starts.length - 1] ?? 0, end)).toBe(end);
    expect(turnOn(starts, end, end)).toBe(end);
  });
});

describe('what a player holds', () => {
  it('marks what each step changed, the same as the game itself counted', () => {
    let marked = 0;
    for (let p = 1; p < tables.length; p += 1) {
      const now = tables[p];
      if (now === undefined) continue;
      for (const id of view.seatOrder) {
        const changes = handChanges(tables[p - 1], now, id);
        for (const [r, by] of Object.entries(changes) as ['ore', number][]) {
          const hand = (at: number) => game.states[at]?.seats[id]?.hand[r] ?? 0;
          expect(by).toBe(hand(p) - hand(p - 1));
          marked += 1;
        }
      }
    }
    expect(marked).toBeGreaterThan(0);
    expect(handChanges(undefined, game.replay.start, a)).toEqual({});
  });

  it('counts the development cards still in hand by type', () => {
    const cards = [
      { type: 'knight', played: false },
      { type: 'monopoly', played: true },
      { type: 'knight', played: false },
      { type: 'victory_point', played: false },
    ] as const;
    expect(heldCards([...cards])).toEqual([
      ['knight', 2],
      ['victory_point', 1],
    ]);
    expect(cardsText([...cards])).toBe('Knight ×2, Victory Point ×1');
    expect(cardsText([cards[1]])).toBe('No development cards');
  });

  it('keeps the colours the game was played in', () => {
    const paints = replayPaints(
      (['c1', 'c2', 'c3', 'c4'] as const).map((colour, i) => ({ colour, paint: PAINTS[i] ?? '' })),
    );
    expect(paints).toEqual(PAINTS);
  });
});
