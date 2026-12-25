import { describe, expect, it } from 'vitest';
import { createMemory } from '../../../src/bot/memory';
import { RESOURCES, handTotal, type GameState, type SeatId } from '../../../src/engine';
import { playedMoments, shown } from '../positions';

const SEEDS = ['memory-0001', 'memory-0002', 'memory-0003', 'memory-0004'];
const games = SEEDS.map((seed) => playedMoments([seed]));

/** Follows one seat's memory through a game and hands each moment to `check`. */
function follow(
  check: (guess: Record<string, number>, real: Record<string, number>, discards: number) => void,
): void {
  for (const moments of games) {
    for (const own of ['s0', 's1'] as SeatId[]) {
      const theirs: SeatId = own === 's0' ? 's1' : 's0';
      const last = moments[moments.length - 1];
      if (last === undefined) throw new Error('no moments');
      const memory = createMemory(own);
      let discards = 0;
      for (const step of last.past) {
        const seen = shown(step, own);
        memory.notice(seen.events, seen.view);
        discards += step.events.filter((e) => e.type === 'DISCARDED' && e.seat === theirs).length;
        const real = step.state.seats[theirs]?.hand ?? {};
        check(memory.handOf(seen.view, theirs), real, discards);
      }
    }
  }
}

describe("the count of the other player's cards", () => {
  it('is exact as long as that player has not discarded', () => {
    let checked = 0;
    follow((guess, real, discards) => {
      if (discards > 0) return;
      checked += 1;
      for (const r of RESOURCES) expect(guess[r]).toBeCloseTo(real[r] ?? 0, 6);
    });
    expect(checked).toBeGreaterThan(500);
  });

  it('stays close after discards, never negative and always as many as are held', () => {
    let off = 0;
    let cards = 0;
    let after = 0;
    follow((guess, real, discards) => {
      const hand = real as Parameters<typeof handTotal>[0];
      expect(handTotal(guess as Parameters<typeof handTotal>[0])).toBeCloseTo(handTotal(hand), 6);
      for (const r of RESOURCES) expect(guess[r]).toBeGreaterThanOrEqual(0);
      if (discards === 0) return;
      after += 1;
      cards += handTotal(hand);
      for (const r of RESOURCES) off += Math.abs((guess[r] ?? 0) - (real[r] ?? 0)) / 2;
    });
    expect(after).toBeGreaterThan(100);
    // Of the cards held, the part guessed as the wrong kind.
    expect(off / cards).toBeLessThan(0.25);
  });

  it('starts from the number of cards alone when it has seen nothing', () => {
    const [moments] = games;
    const theirs = (state: GameState) => {
      const hand = state.seats.s1?.hand;
      return hand === undefined ? 0 : handTotal(hand);
    };
    const late = moments?.find((m) => theirs(m.state) > 2 && m.state.turn.turnNumber > 20);
    const step = late?.past[late.past.length - 1];
    if (late === undefined || step === undefined) throw new Error('no such moment');
    const guess = createMemory('s0').handOf(shown(step, 's0').view, 's1');
    expect(handTotal(guess)).toBeCloseTo(theirs(late.state), 6);
    for (const r of RESOURCES) expect(guess[r]).toBeGreaterThanOrEqual(0);
  });
});
