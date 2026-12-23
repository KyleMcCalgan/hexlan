import { describe, expect, it } from 'vitest';
import type { TurnPhase } from '@/engine';
import { isWaitedFor, tickMoments } from './ticking';

const NOW = 10_000;
const clock = (leftMs: number) => ({ endsAt: NOW + leftMs, totalMs: 60_000 });
/** The seconds left at each tick to come. */
const ticksAt = (leftMs: number, phase: TurnPhase, waited = true) =>
  tickMoments(clock(leftMs), NOW, phase, waited).map((at) => (NOW + leftMs - at) / 1000);

const mine = { myTurn: true, discardOwed: 0 };
const theirs = { myTurn: false, discardOwed: 0 };

describe('who is ticked at (PF-03)', () => {
  it('is the active player, in the opening, a turn and with the robber', () => {
    for (const phase of ['SETUP', 'PRE_ROLL', 'MAIN', 'ROBBER_MOVE', 'ROBBER_STEAL'] as const) {
      expect(isWaitedFor(phase, mine)).toBe(true);
      expect(isWaitedFor(phase, theirs)).toBe(false);
    }
  });

  it('is whoever still owes cards after a 7, also out of turn, and not the roller who owes none', () => {
    expect(isWaitedFor('DISCARD', { myTurn: false, discardOwed: 4 })).toBe(true);
    expect(isWaitedFor('DISCARD', mine)).toBe(false);
  });

  it('is nobody once somebody has won', () => {
    expect(isWaitedFor('GAME_OVER', mine)).toBe(false);
  });
});

describe('when it ticks (PF-03)', () => {
  it('ticks as the shown number changes to 5, 4, 3, 2 and 1, and not at 0', () => {
    expect(tickMoments(clock(30_000), NOW, 'MAIN', true)).toEqual([
      35_000, 36_000, 37_000, 38_000, 39_000,
    ]);
    for (const phase of ['SETUP', 'DISCARD', 'ROBBER_MOVE', 'ROBBER_STEAL'] as const)
      expect(ticksAt(30_000, phase)).toEqual([5, 4, 3, 2, 1]);
  });

  it('ticks only three times before the roll', () => {
    expect(ticksAt(7_000, 'PRE_ROLL')).toEqual([3, 2, 1]);
  });

  it('leaves out what has passed when the clock starts short', () => {
    expect(ticksAt(3_400, 'MAIN')).toEqual([3, 2, 1]);
    expect(ticksAt(5_000, 'MAIN')).toEqual([5, 4, 3, 2, 1]);
    // The effect can run a few milliseconds after the clock was set.
    expect(ticksAt(4_990, 'MAIN')).toEqual([5, 4, 3, 2, 1]);
    expect(ticksAt(900, 'MAIN')).toEqual([]);
  });

  it('follows the new clock when building gives time back', () => {
    expect(ticksAt(2_500, 'MAIN')).toEqual([2, 1]);
    expect(tickMoments(clock(17_500), NOW, 'MAIN', true)[0]).toBe(NOW + 12_500);
  });

  it('is silent with no clock, as in a pause, and for a player who is not waited for', () => {
    expect(tickMoments(null, NOW, 'MAIN', true)).toEqual([]);
    expect(ticksAt(4_000, 'MAIN', false)).toEqual([]);
  });
});
