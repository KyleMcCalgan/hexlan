import { describe, expect, it } from 'vitest';
import { parseGameConfig, presetConfig, type GameEvent } from '../engine';
import { CLASSIC_PAINT, isPaintFree } from '../protocol';
import { COMPUTER_PAINT, computerGameConfig, computerRules } from './computer';
import { waitAfter } from './computer-seat';

describe('the rules of a computer game', () => {
  it('are the rules for two, with the bank as the only trading partner and no timer', () => {
    const config = computerGameConfig();
    expect(parseGameConfig(config)).toEqual({ ok: true, config });
    expect(config).toEqual({
      ...presetConfig('twoPlayer', 2),
      tradeMode: 'bankOnly',
      turnTimer: false,
    });
    expect(config).toMatchObject({ playerCount: 2, victoryTarget: 15 });
  });
});

describe('what a computer game does not offer', () => {
  it('accepts changes of other rules on top of its own', () => {
    expect(computerRules({ victoryTarget: 8 })).toEqual({
      ok: true,
      config: { ...computerGameConfig(), victoryTarget: 8 },
    });
  });

  it.each([
    ['tradeMode', { tradeMode: 'standard' as const }],
    ['turnTimer', { turnTimer: true }],
    ['playerCount', { playerCount: 3 as const }],
  ])('refuses %s', (path, wanted) => {
    expect(computerRules(wanted)).toMatchObject({ ok: false, issues: [{ path }] });
  });
});

describe('the wait before the computer moves', () => {
  const roll = (total: number): GameEvent => ({
    type: 'DICE_ROLLED',
    version: 1,
    seat: 's0',
    dice: [1, total - 1],
    total,
  });
  const ended = (seat: 's0' | 's1'): GameEvent => ({ type: 'TURN_ENDED', version: 1, seat });
  const built: GameEvent = { type: 'BUILT', version: 1, seat: 's0', piece: 'road', at: 'e', vp: 2 };
  const award: GameEvent = {
    type: 'AWARD_CHANGED',
    version: 1,
    award: 'longestRoad',
    from: null,
    to: 's0',
    size: 5,
  };
  const both = (events: GameEvent[]) => [
    waitAfter(events, 's0', 'normal'),
    waitAfter(events, 's0', 'fast'),
  ];

  it('follows the table of the plan', () => {
    expect(both([ended('s0')])).toEqual([700, 300]);
    expect(both([roll(6)])).toEqual([2600, 1600]);
    expect(both([roll(7)])).toEqual([3200, 2400]);
    for (const type of ['ROBBER_MOVED', 'STOLEN', 'DEV_CARD_PLAYED'] as const)
      expect(both([{ type } as GameEvent])).toEqual([2800, 1600]);
    expect(both([award])).toEqual([2800, 1600]);
    for (const event of [built, { type: 'DEV_CARD_BOUGHT' }, { type: 'BANK_TRADED' }])
      expect(both([event as GameEvent])).toEqual([1000, 400]);
    expect(both([{ type: 'SETUP_PLACED' } as GameEvent])).toEqual([1000, 500]);
  });

  it('takes the longest of what happened together', () => {
    expect(both([built, award])).toEqual([2800, 1600]);
    expect(both([ended('s0'), roll(6)])).toEqual([2600, 1600]);
  });
});

describe('the colours of the opponents', () => {
  // Forest and its trees, pasture, hills, fields, mountains and the sea, as they look on the board.
  const LAND = ['#0b6b4f', '#1a8f69', '#7fae1a', '#b0502a', '#e3c063', '#4a4b50', '#1b6fd0'];
  it.each(Object.values(COMPUTER_PAINT))(
    '%s stands out from the land and the ready colours',
    (c) => {
      expect(isPaintFree(c, [...LAND, ...Object.values(CLASSIC_PAINT)])).toBe(true);
    },
  );
});
