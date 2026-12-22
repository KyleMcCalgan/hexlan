import { describe, expect, it } from 'vitest';
import type { GameEvent, GameView } from '@/engine';
import { soundsFor } from '../../src/ui/game/sounds';

const view = (over: Partial<GameView['turn']> = {}, winner: GameView['winner'] = null) =>
  ({ forSeat: 's0', winner, turn: { phase: 'MAIN', activeSeat: 's0', ...over } }) as GameView;
const names = (events: object[], v = view()) =>
  soundsFor(
    events.map((e) => ({ version: 1, ...e }) as GameEvent),
    v,
  ).map((c) => c.name);

describe('soundsFor', () => {
  it('rolls the dice, and rings the bells on a 7 once they lie still', () => {
    expect(names([{ type: 'DICE_ROLLED', seat: 's1', dice: [2, 3], total: 5 }])).toEqual(['dice']);
    const seven = soundsFor(
      [{ type: 'DICE_ROLLED', version: 1, seat: 's1', dice: [3, 4], total: 7 }],
      view(),
    );
    expect(seven.map((c) => c.name)).toEqual(['dice', 'seven']);
    expect(seven[1]?.at).toBeGreaterThan(seven[0]?.at ?? 0);
  });
  it('calls only the player whose turn begins', () => {
    const start = (seat: string) => [
      { type: 'TURN_ENDED', seat: 's2' },
      { type: 'TURN_STARTED', seat, turn: 4 },
    ];
    expect(names(start('s0'))).toEqual(['turn']);
    expect(names(start('s1'))).toEqual([]);
  });
  it('calls the next player in the opening, but not one who goes twice', () => {
    const road = (seat: string) => [{ type: 'SETUP_PLACED', seat, piece: 'road', at: 'x' }];
    expect(names(road('s2'), view({ phase: 'SETUP' }))).toEqual(['build', 'turn']);
    expect(names(road('s0'), view({ phase: 'SETUP' }))).toEqual(['build']);
    expect(names(road('s2'), view({ phase: 'SETUP', activeSeat: 's1' }))).toEqual(['build']);
  });
  it('plays each sound once, and the fanfare instead of an award at the end', () => {
    const built = { type: 'BUILT', seat: 's1', piece: 'road', at: 'x', vp: 9 };
    const award = { type: 'AWARD_CHANGED', award: 'longestRoad', from: null, to: 's1', size: 5 };
    expect(names([built, built, award])).toEqual(['build', 'award']);
    const won = { type: 'GAME_WON', winner: 's1', scores: {}, hiddenVp: {} };
    expect(names([built, award, won], view({}, 's1'))).toEqual(['build', 'win']);
  });
});
