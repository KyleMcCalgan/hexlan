import { describe, expect, it } from 'vitest';
import type { GameEvent, GameView } from '@/engine';
import { justBegun, soundsFor } from '../../src/ui/game/sounds';

const view = (over: Partial<GameView['turn']> = {}, winner: GameView['winner'] = null) =>
  ({ forSeat: 's0', winner, turn: { phase: 'MAIN', activeSeat: 's0', ...over } }) as GameView;
const names = (events: object[], v = view()) =>
  soundsFor(
    events.map((e) => ({ version: 1, ...e }) as GameEvent),
    v,
  ).map((c) => c.name);

describe('justBegun', () => {
  const at = (phase: string, buildings = {}, roads = {}) =>
    justBegun({ turn: { phase }, pieces: { buildings, roads } } as unknown as GameView);
  it('is true until the first piece, and never in a resumed game', () => {
    expect(at('SETUP')).toBe(true);
    expect(at('SETUP', { 'v0,0N': { seat: 's0', kind: 'settlement' } })).toBe(false);
    expect(at('SETUP', {}, { x: 's0' })).toBe(false);
    expect(at('MAIN')).toBe(false);
  });
});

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
  it('tells a player about lost cards, an offer and a robber next door, and nobody else', () => {
    const near = {
      ...view(),
      pieces: { roads: {}, buildings: { 'v0,0N': { seat: 's0', kind: 'city' } } },
    } as GameView;
    expect(names([{ type: 'DISCARDED', seat: 's0', count: 4 }])).toEqual(['discard']);
    expect(names([{ type: 'DISCARDED', seat: 's1', count: 4 }])).toEqual([]);
    const robber = (hex: string) => names([{ type: 'ROBBER_MOVED', seat: 's1', hex }], near);
    // Everybody hears it touch the ground; the growl is for who lives there.
    expect(robber('h0,-1')).toEqual(['thud', 'robber']);
    expect(robber('h0,1')).toEqual(['thud']);
    // The same tile, but the house is somebody else's.
    expect(
      names([{ type: 'ROBBER_MOVED', seat: 's1', hex: 'h0,-1' }], { ...near, forSeat: 's2' }),
    ).toEqual(['thud']);
    const offer = { type: 'TRADE_PROPOSED', tradeId: 1, from: 's1', give: {}, want: {} };
    expect(names([{ ...offer, to: ['s0', 's2'] }])).toEqual(['offer']);
    expect(names([{ ...offer, to: ['s2'] }])).toEqual([]);
  });
  it('plays each sound once, and the fanfare instead of an award at the end', () => {
    const built = { type: 'BUILT', seat: 's1', piece: 'road', at: 'x', vp: 9 };
    const award = { type: 'AWARD_CHANGED', award: 'longestRoad', from: null, to: 's1', size: 5 };
    expect(names([built, built, award])).toEqual(['build', 'award']);
    const won = { type: 'GAME_WON', winner: 's1', scores: {}, hiddenVp: {} };
    expect(names([built, award, won], view({}, 's1'))).toEqual(['build', 'win']);
  });
});
