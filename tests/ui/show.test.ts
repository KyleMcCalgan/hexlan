import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RESOURCES,
  applyAction,
  createGame,
  presetConfig,
  projectEventFor,
  projectFor,
  seasConfig,
  type GameEvent,
  type GameView,
  type SeatId,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { players } from '../../src/engine/testing/kit';
import { DROP_MS } from '../../src/board3d/drop';
import {
  REVEAL_MS,
  SEVEN_REVEAL_MS,
  arrived,
  inTheAir,
  newsFrom,
  sevenPending,
  showFrom,
  timeline,
  underway,
  type Show,
} from '../../src/ui/game/show';

interface Step {
  events: GameEvent[];
  view: GameView;
}

/** A random game as one seat sees it: the events of every accepted action with the view after them. */
function watch(seed: string, seat: SeatId, steps: number): Step[] {
  const config = { ...presetConfig('standard', 3), victoryTarget: 8 };
  let state = createGame(config, seed, players(3));
  const rng = new Rng(seedToState(`bot-${seed}`));
  const out: Step[] = [];
  let turn = -1;
  for (let i = 0; i < steps && state.turn.phase !== 'GAME_OVER'; i += 1) {
    if (state.turn.turnNumber !== turn && state.turn.phase === 'PRE_ROLL') {
      turn = state.turn.turnNumber;
      state = boost(state, rng);
    }
    const move = randomMove(state, rng);
    const r = applyAction(state, move.action, move.seat);
    if (!r.ok) continue;
    state = r.state;
    out.push({
      events: r.events.flatMap((e) => projectEventFor(e, seat) ?? []),
      view: projectFor(state, seat),
    });
  }
  return out;
}

const count = (show: Show, seat: string, resource: string) =>
  show.flights.filter((f) => f.seat === seat && f.resource === resource).length;

describe('what the screen plays', () => {
  it('sends exactly the cards the game gave out, from tiles that paid', async () => {
    const seen = { roll: 0, start: 0, robber: 0, card: 0, bought: 0, award: 0, cards: 0 };
    await fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 8 }), (seed) => {
        for (const { events, view } of watch(seed, 's0', 250)) {
          const show = showFrom(events, view);
          if (show === null) continue;
          seen[show.kind] += 1;
          seen.cards += show.flights.length;
          for (const e of events) {
            if (e.type === 'DICE_ROLLED') {
              expect(show.dice).toEqual(e.dice);
              for (const hex of show.lit) {
                expect(view.board.hexes[hex]?.token).toBe(e.total);
                expect(hex).not.toBe(view.robberHex);
              }
            }
            const gains =
              e.type === 'RESOURCES_PRODUCED'
                ? e.gains
                : e.type === 'STARTING_RESOURCES'
                  ? { [e.seat]: e.gained }
                  : null;
            if (e.type === 'DEV_CARD_PLAYED') {
              // Every card taken flies to whoever played the card, from the player who lost it.
              for (const f of show.flights) expect(f).toMatchObject({ hex: null, seat: e.seat });
              if (e.take !== undefined) expect(show.flights.map((f) => f.resource)).toEqual(e.take);
              for (const [from, n] of Object.entries(e.taken ?? {}))
                expect(show.flights.filter((f) => f.from === from)).toHaveLength(n);
            }
            if (gains === null) continue;
            for (const seat of view.seatOrder)
              for (const r of RESOURCES)
                expect(count(show, seat, r)).toBe(
                  (gains as Record<string, Partial<Record<string, number>>>)[seat]?.[r] ?? 0,
                );
            for (const f of show.flights) expect(show.lit).toContain(f.hex);
          }
          // A card in the air is one the player already holds, so no count can go below zero.
          for (const [r, n] of Object.entries(inTheAir(show, 0, 's0')))
            expect(view.me?.hand[r as (typeof RESOURCES)[number]]).toBeGreaterThanOrEqual(n);
        }
      }),
      { numRuns: 25 },
    );
    // Random play rarely builds a long enough road; awards have their own test below.
    expect(Math.min(...Object.values({ ...seen, award: 1 }))).toBeGreaterThan(0);
  });

  it('shows a stolen card only to the thief and the victim', () => {
    const [last] = watch('steal', 's0', 40).slice(-1);
    if (last === undefined) throw new Error('no game');
    const stolen = (card?: 'ore'): GameEvent => ({
      type: 'STOLEN',
      version: 9,
      from: 's1',
      to: 's2',
      ...(card === undefined ? {} : { card }),
    });
    expect(showFrom([stolen()], last.view)).toMatchObject({
      kind: 'robber',
      steal: { from: 's1', to: 's2', card: null },
      flights: [{ hex: null, seat: 's2', resource: null }],
    });
    expect(showFrom([stolen('ore')], last.view)?.flights[0]?.resource).toBe('ore');
  });

  it('shows a played card, except to the player who goes on to the board with it', () => {
    const [last] = watch('played', 's0', 40).slice(-1);
    if (last === undefined) throw new Error('no game');
    const knight = (seat: SeatId): GameEvent => ({
      type: 'DEV_CARD_PLAYED',
      version: 7,
      seat,
      card: 'knight',
    });
    expect(showFrom([knight('s0')], last.view)).toBeNull();
    expect(showFrom([knight('s1')], last.view)).toMatchObject({ kind: 'card', flights: [] });
    // The picture says it, so there is no message as well.
    expect(newsFrom([knight('s1')], last.view)).toEqual([]);
  });

  it('shows a bought card to the buyer only, and sends one card to the stack', () => {
    const [last] = watch('bought', 's0', 40).slice(-1);
    if (last === undefined) throw new Error('no game');
    const buy = { type: 'DEV_CARD_BOUGHT', version: 8, deckCount: 20 } as const;
    const mine: GameEvent = { ...buy, seat: 's0', card: 'knight' };
    expect(showFrom([mine], last.view)).toMatchObject({
      kind: 'bought',
      bought: 'knight',
      flights: [{ seat: 's0', resource: null }],
    });
    expect(newsFrom([mine], last.view)).toEqual([]);
    const theirs: GameEvent = { ...buy, seat: 's1' };
    expect(showFrom([theirs], last.view)).toBeNull();
    expect(newsFrom([theirs], last.view)).toEqual([theirs]);
  });

  it('shows an award to everybody, without a message as well, but not over the end of the game', () => {
    const [last] = watch('award', 's0', 40).slice(-1);
    if (last === undefined) throw new Error('no game');
    const won: GameEvent = {
      type: 'AWARD_CHANGED',
      version: 5,
      award: 'longestRoad',
      from: 's1',
      to: 's2',
      size: 6,
    };
    const seen = showFrom([won], last.view);
    expect(seen).toMatchObject({ kind: 'award', award: { from: 's1', to: 's2' }, flights: [] });
    if (seen === null) return;
    expect(timeline(seen, false).moments).toHaveLength(1);
    expect(timeline(seen, false).end).toBeLessThan(4000);
    expect(newsFrom([won], last.view)).toEqual([]);
    // Nobody holds it any more: a message is enough.
    const nobody: GameEvent = { ...won, to: null };
    expect(showFrom([nobody], last.view)).toBeNull();
    expect(newsFrom([nobody], last.view)).toEqual([nobody]);
    expect(showFrom([won], { ...last.view, winner: 's2' })).toBeNull();
  });

  it('plays nothing for events without a show', () => {
    const [last] = watch('quiet', 's0', 40).slice(-1);
    if (last === undefined) throw new Error('no game');
    expect(showFrom([], last.view)).toBeNull();
    expect(showFrom([{ type: 'TURN_ENDED', version: 4, seat: 's1' }], last.view)).toBeNull();
  });
});

describe('when it plays', () => {
  const show = (kind: Show['kind'], cards: number, steal = false): Show => ({
    id: 1,
    kind,
    seat: 's0',
    dice: kind === 'roll' ? [3, 5] : null,
    lit: [],
    steal: steal ? { from: 's1', to: 's0', card: 'ore' } : null,
    bought: kind === 'bought' ? 'knight' : null,
    played:
      kind === 'card'
        ? { seat: 's0', card: 'monopoly', take: null, resource: 'ore', taken: { s1: cards } }
        : null,
    award: null,
    flights: Array.from({ length: cards }, () => ({ hex: 'h0,0', seat: 's0', resource: 'ore' })),
  });

  it('keeps the result back until the dice lie still or the house stands, then lands every card, in a few seconds', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(
          'roll' as const,
          'start' as const,
          'robber' as const,
          'card' as const,
          'bought' as const,
        ),
        fc.integer({ min: 0, max: 30 }),
        fc.boolean(),
        fc.boolean(),
        (kind, cards, steal, calm) => {
          const { moments, end } = timeline(show(kind, cards, steal), calm);
          const times = moments.map((m) => m.at);
          expect(times).toEqual([...times].sort((a, b) => a - b));
          expect(end).toBeGreaterThan(times.at(-1) ?? 0);
          expect(end).toBeLessThan(5000);
          expect(moments.at(-1)).toMatchObject({ revealed: true, landed: cards });
          // A roll waits for the dice, the starting cards for the house to land, the robber for nothing.
          const from = { roll: REVEAL_MS, start: DROP_MS, robber: 0, card: 0, bought: 0 }[kind];
          for (const m of moments) expect(m.revealed).toBe(m.at >= from);
          if (calm) expect(moments.some((m) => m.flying)).toBe(false);
        },
      ),
    );
  });

  it('holds a 7 back longer, so that its light is seen before anybody has to discard', () => {
    const seven: Show = { ...show('roll', 0), dice: [3, 4] };
    for (const calm of [false, true]) {
      const { moments, end } = timeline(seven, calm);
      for (const m of moments) expect(m.revealed).toBe(m.at >= SEVEN_REVEAL_MS);
      expect(moments.at(-1)?.revealed).toBe(true);
      expect(end).toBeLessThan(5000);
    }
  });

  it('keeps the light of a 7 until its robber has moved, and shows none for a Knight', () => {
    const roll = (dice: [number, number]): GameEvent => ({
      type: 'DICE_ROLLED',
      version: 1,
      seat: 's0',
      dice,
      total: dice[0] + dice[1],
    });
    const robber: GameEvent = { type: 'ROBBER_MOVED', version: 3, seat: 's0', hex: 'h0,0' };
    const discarded = { type: 'DISCARDED', version: 2 } as GameEvent;
    const ended = { type: 'TURN_ENDED', version: 4, seat: 's0' } as GameEvent;
    expect(sevenPending([])).toBe(false);
    expect(sevenPending([roll([3, 4])])).toBe(true);
    expect(sevenPending([roll([3, 4]), discarded])).toBe(true);
    expect(sevenPending([roll([3, 4]), discarded, robber])).toBe(false);
    expect(sevenPending([roll([3, 4]), robber, ended, roll([1, 1])])).toBe(false);
    // A Knight after a roll: the robber is about to move, but nobody rolled a 7.
    expect(sevenPending([roll([2, 2]), { type: 'DEV_CARD_PLAYED' } as GameEvent])).toBe(false);
  });

  it('counts a card for its player only once it has landed', () => {
    const three = show('roll', 3);
    expect(inTheAir(three, 0, 's0')).toEqual({ ore: 3 });
    expect(inTheAir(three, 2, 's0')).toEqual({ ore: 1 });
    expect(inTheAir(three, 0, 's1')).toEqual({});
    expect(inTheAir(null, 0, 's0')).toEqual({});
    expect(arrived(three, 0)).toEqual({});
    expect(arrived(three, 2)).toEqual({ s0: 2 });
    expect(underway(three, 2)).toEqual({ s0: 1 });
    expect(underway(null, 0)).toEqual({});
  });
});

describe('news about the others', () => {
  it('leaves out what this player did and what the stolen card already says', () => {
    const [last] = watch('news', 's0', 40).slice(-1);
    if (last === undefined) throw new Error('no game');
    const built = (seat: SeatId): GameEvent => ({
      type: 'BUILT',
      version: 5,
      seat,
      piece: 'road',
      at: 'e0,0E',
      vp: 2,
    });
    const moved: GameEvent = { type: 'ROBBER_MOVED', version: 6, seat: 's1', hex: 'h0,0' };
    const stolen: GameEvent = { type: 'STOLEN', version: 6, from: 's2', to: 's1' };
    expect(newsFrom([built('s0')], last.view)).toEqual([]);
    expect(newsFrom([built('s1')], last.view)).toHaveLength(1);
    expect(newsFrom([moved], last.view)).toEqual([moved]);
    expect(newsFrom([moved, stolen], last.view)).toEqual([]);
  });
});

describe('gold', () => {
  it('sends the chosen cards from the gold field that paid', () => {
    const view = projectFor(createGame(seasConfig('shores', 3), 'gold', players(3)), 's0');
    const [hex = '', cell] =
      Object.entries(view.board.hexes).find(([, c]) => c.terrain === 'gold') ?? [];
    const token = cell?.token ?? 0;
    const after: GameView = {
      ...view,
      turn: { ...view.turn, lastRoll: [token - 1, 1] },
      pieces: {
        ...view.pieces,
        buildings: { [hex.replace('h', 'v') + 'N']: { seat: 's1', kind: 'city' } },
      },
    };
    const chosen = (seat: SeatId): GameEvent[] => [
      { type: 'GOLD_CHOSEN', version: 7, seat, cards: { wool: 1, ore: 1 } },
    ];
    const show = showFrom(chosen('s1'), after);
    expect(show?.lit).toEqual([hex]);
    expect(show?.flights).toEqual([
      { hex, seat: 's1', resource: 'wool' },
      { hex, seat: 's1', resource: 'ore' },
    ]);
    expect(showFrom(chosen('s0'), after)).toBeNull();
    expect(showFrom(chosen('s1'), { ...after, robberHex: hex })).toBeNull();
  });
});
