import { describe, expect, it } from 'vitest';
import {
  botEventsOf,
  botViewOf,
  createBot,
  type BotEvent,
  type BotPlayer,
  type BotView,
} from '../../src/bot';
import { createSimpleBot } from '../../src/bot/simple';
import {
  RESOURCES,
  handTotal,
  projectEventFor,
  projectFor,
  type Action,
  type GameEvent,
  type GameState,
  type GameView,
  type Resource,
  type SeatId,
} from '../../src/engine';
import type { MakeBot } from '../../tools/sim/bots';
import { seededRandom } from '../../tools/sim/random';
import { playedMoments, shown, type Moment } from './positions';

/** Every opponent is held to the same checks: a new one is one more line. */
const OPPONENTS: [string, MakeBot][] = [
  ['simple', createSimpleBot],
  ['relaxed', (seat, random) => createBot('relaxed', seat, random)],
  ['sharp', (seat, random) => createBot('sharp', seat, random)],
];

/** How a view and events reach an opponent. The checks take it, so that a leak can be shown to be caught. */
interface Sight {
  viewOf: (view: GameView) => BotView;
  eventsOf: (events: readonly GameEvent[]) => BotEvent[];
}
const REAL: Sight = { viewOf: botViewOf, eventsOf: botEventsOf };

const OTHER_SEED = 'another-seed-entirely';

/**
 * The same position as far as `seat` may know, with everything else changed: seed, generator, the order of the deck,
 * the other player's cards (as many) and their unplayed development cards. With `bank` the bank changes to match, but
 * only so that what it can hand out stays the same: a count of 2 or more stays 2 or more, a lower one stays.
 */
function alterHidden(state: GameState, seat: SeatId, bank: boolean, salt: number): GameState {
  const random = seededRandom(`alter|${salt}`);
  const at = (n: number) => Math.floor(random() * n);
  const next = structuredClone(state);
  next.seed = OTHER_SEED;
  next.rng = { s: [at(1e9), at(1e9), at(1e9), at(1e9)] };
  const deck = next.devDeck;
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = at(i + 1);
    [deck[i], deck[j]] = [deck[j] as (typeof deck)[number], deck[i] as (typeof deck)[number]];
  }
  for (const id of next.seatOrder) {
    const other = next.seats[id];
    if (id === seat || other === undefined) continue;
    for (const card of other.devCards) {
      const top = card.played ? undefined : deck.pop();
      if (top === undefined) continue;
      deck.unshift(card.type);
      card.type = top;
    }
    const total = handTotal(other.hand);
    if (bank) {
      for (let n = 0; n < 60; n += 1) {
        const from = RESOURCES[at(5)] as Resource;
        const to = RESOURCES[at(5)] as Resource;
        if (from === to || other.hand[from] === 0) continue;
        if (next.bank[from] < 2 || next.bank[to] < 3) continue;
        other.hand[from] -= 1;
        next.bank[from] += 1;
        other.hand[to] += 1;
        next.bank[to] -= 1;
      }
    } else {
      for (const r of RESOURCES) other.hand[r] = 0;
      for (let n = 0; n < total; n += 1) other.hand[RESOURCES[at(5)] as Resource] += 1;
    }
    expect(handTotal(other.hand)).toBe(total);
  }
  return next;
}

/** The hidden parts of events: the seed, and what only the other player was told. */
function alterEvents(events: readonly GameEvent[], seat: SeatId): GameEvent[] {
  return events.map((e) => {
    if (e.type === 'GAME_STARTED') return { ...e, seed: OTHER_SEED };
    if (e.type === 'DEV_CARD_BOUGHT' && e.seat !== seat) return { ...e, card: 'monopoly' };
    if (e.type === 'DISCARDED' && e.seat !== seat) return { ...e, cards: { ore: e.count } };
    return e;
  });
}

function mentions(value: unknown, seed: string): boolean {
  if (value === seed) return true;
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value).some(([key, child]) => key === 'seed' || mentions(child, seed));
}

/** Everything that reaches the opponent at this moment, with and without the hidden things changed. */
function projectionProblems(moment: Moment, sight: Sight, salt: number): string[] {
  const { seat, state, past, seed } = moment;
  const receive = (s: GameState, events: readonly GameEvent[]) => ({
    view: sight.viewOf(projectFor(s, seat)),
    events: sight.eventsOf(events.flatMap((e) => projectEventFor(e, seat) ?? [])),
  });
  const problems: string[] = [];
  const all = past.flatMap((s) => s.events);
  const real = receive(state, all);
  const altered = receive(alterHidden(state, seat, false, salt), alterEvents(all, seat));
  if (JSON.stringify(real.view) !== JSON.stringify(altered.view)) problems.push('view differs');
  if (JSON.stringify(real.events) !== JSON.stringify(altered.events))
    problems.push('events differ');
  if (mentions(real.view, seed)) problems.push('seed in view');
  if (mentions(real.events, seed)) problems.push('seed in events');
  return problems;
}

/**
 * Two opponents with the same random numbers and the same past: is the decision the same when what is hidden now has
 * changed?
 */
function decidesTheSame(moment: Moment, make: MakeBot, sight: Sight, salt: number): boolean {
  const { seat, state, past } = moment;
  const decide = (now: GameState): Action | null => {
    const bot: BotPlayer = make(seat, seededRandom(`decide|${salt}`));
    for (const step of past) {
      const seen = shown(step, seat);
      bot.notice(seen.events, seen.view);
    }
    return bot.decide(sight.viewOf(projectFor(now, seat)));
  };
  return (
    JSON.stringify(decide(state)) === JSON.stringify(decide(alterHidden(state, seat, true, salt)))
  );
}

const moments = playedMoments(['fair-play-0001', 'fair-play-0002', 'fair-play-0003']);
const inPhase = (phase: string) => moments.filter((m) => m.state.turn.phase === phase);
/** Some of every phase that happens between two players, and free roads. */
const sample: Moment[] = [
  ...['SETUP', 'PRE_ROLL', 'DISCARD', 'ROBBER_MOVE', 'MAIN'].flatMap((phase) => {
    const all = inPhase(phase);
    return all.filter((_, i) => i % Math.ceil(all.length / 30) === 0);
  }),
  ...inPhase('MAIN')
    .filter((m) => m.state.turn.freeRoadsLeft > 0)
    .slice(0, 5),
];

/** Sees the seed if the view still has it. */
const seedReader: MakeBot = () => ({
  notice: () => undefined,
  decide: (view) => {
    const { seed } = view as BotView & { seed?: string };
    return { type: 'MOVE_ROBBER', hex: seed === undefined ? 'h0,0' : `h${seed.length},0` };
  },
});

/** Works out the other hand: all cards, less the bank's and its own. */
const handCounter: MakeBot = () => ({
  notice: () => undefined,
  decide: (view) => {
    const theirs = (r: Resource) =>
      view.config.supplies.bank - view.bankCounts[r] - (view.me?.hand[r] ?? 0);
    const [most = 'ore'] = [...RESOURCES].sort((a, b) => theirs(b) - theirs(a));
    return { type: 'PLAY_MONOPOLY', resource: most };
  },
});

describe('fairness of the computer opponent', () => {
  it('is tried at every kind of moment, and the hidden things really change', () => {
    for (const phase of ['SETUP', 'PRE_ROLL', 'DISCARD', 'ROBBER_MOVE', 'MAIN'])
      expect(
        sample.some((m) => m.state.turn.phase === phase),
        phase,
      ).toBe(true);
    expect(sample.some((m) => m.state.turn.freeRoadsLeft > 0)).toBe(true);
    const otherHand = (s: GameState, seat: SeatId) =>
      JSON.stringify([s.bank, s.seatOrder.filter((i) => i !== seat).map((i) => s.seats[i]?.hand)]);
    const changed = sample.filter(
      (m, i) =>
        otherHand(m.state, m.seat) !== otherHand(alterHidden(m.state, m.seat, true, i), m.seat),
    );
    expect(changed.length).toBeGreaterThan(sample.length / 2);
    for (const [i, m] of sample.entries()) {
      const { bank } = alterHidden(m.state, m.seat, true, i);
      for (const r of RESOURCES)
        if (m.state.bank[r] >= 2) expect(bank[r]).toBeGreaterThanOrEqual(2);
        else expect(bank[r]).toBe(m.state.bank[r]);
    }
  });

  it('shows the opponent nothing that is hidden, and never the seed', () => {
    for (const [i, moment] of sample.entries())
      expect(projectionProblems(moment, REAL, i)).toEqual([]);
    // The start of the game, with its seed, is in what was looked at.
    expect(sample[0]?.past[0]?.events[0]?.type).toBe('GAME_STARTED');
  });

  it.each(OPPONENTS)('%s decides the same whatever is hidden', (_name, make) => {
    for (const [i, moment] of sample.entries())
      expect(decidesTheSame(moment, make, REAL, i), `moment ${i}`).toBe(true);
  });

  it('would catch the seed being left in the view or in the events', () => {
    const leakyView: Sight = { ...REAL, viewOf: (view) => view };
    const leakyEvents: Sight = { ...REAL, eventsOf: (events) => [...events] };
    const [moment] = sample;
    if (moment === undefined) throw new Error('no moments');
    expect(projectionProblems(moment, leakyView, 0)).toEqual(['view differs', 'seed in view']);
    expect(projectionProblems(moment, leakyEvents, 0)).toEqual(['events differ', 'seed in events']);
    expect(sample.some((m, i) => !decidesTheSame(m, seedReader, leakyView, i))).toBe(true);
  });

  it('would catch an opponent that works out the other hand from the bank', () => {
    expect(sample.some((m, i) => !decidesTheSame(m, handCounter, REAL, i))).toBe(true);
  });
});
