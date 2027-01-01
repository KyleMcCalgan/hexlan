import { describe, expect, it } from 'vitest';
import type { GameConfig, GameConfigPatch, PresetId } from '../../src/engine';
import { PRESET_IDS, applyConfigPatch, presetConfig, withPreset } from '../../src/engine';
import { changedRules, inGroup, nearestStyle, styleForPlayers } from '../../src/ui/rules/compare';
import { groupNow } from '../../src/ui/rules/now';
import { SHAPES, gameMap } from '../kit/board-map-kit';

const change = (config: GameConfig, patch: GameConfigPatch): GameConfig => {
  const r = applyConfigPatch(config, patch);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.config;
};
const two = presetConfig('twoPlayer', 2);

describe('what differs from a game style', () => {
  it('is nothing for every style as it is', () => {
    for (const n of [2, 3, 4] as const)
      for (const id of PRESET_IDS) expect(changedRules(presetConfig(id, n), id)).toEqual([]);
  });

  it('counts each rule once, in its group', () => {
    const own = change(two, {
      victoryTarget: 12,
      portRates: { generic: 2, specific: 1 },
      friendlyRobber: false,
      board: { balance: 'standard', terrainApart: true },
      seatOrderMode: 'lobby',
      twoPlayer: { bankRate: 3 },
    });
    const changed = changedRules(own, 'twoPlayer');
    expect(changed).toHaveLength(8);
    expect(inGroup(changed, 'board')).toEqual(['terrainApart', 'boardBalance']);
    expect(inGroup(changed, 'trade')).toEqual(['bankRate', 'genericPort', 'specificPort']);
    expect(inGroup(changed, 'robber')).toEqual(['friendlyRobber']);
    expect(inGroup(changed, 'supplies')).toEqual([]);
  });

  it('is one rule when the timer goes off or everybody gets a hand', () => {
    expect(changedRules(change(two, { turnTimer: false, turnSeconds: 90 }), 'twoPlayer')).toEqual([
      'turnTimer',
    ]);
    expect(changedRules(change(two, { startingMode: 'fixedHand' }), 'twoPlayer')).toEqual([
      'startingMode',
    ]);
    const quick = change(presetConfig('quick', 2), { fixedHand: { ore: 1 } });
    expect(changedRules(quick, 'quick')).toEqual(['fixedHand']);
  });

  it('is never the map or the supplies, and a preset keeps both', () => {
    const roads = change(two, { supplies: { roads: 20 } });
    expect(changedRules(roads, 'twoPlayer')).toEqual([]);
    expect(withPreset(roads, 'quick').supplies.roads).toBe(20);
    const map = change(roads, { board: { map: gameMap(SHAPES.islands) }, supplies: { roads: 30 } });
    expect(changedRules(map, 'twoPlayer')).toEqual([]);
    expect(withPreset(map, 'long').supplies.roads).toBe(30);
    // The beginner's island takes the place of the map, and of what came with it.
    expect(withPreset(map, 'beginner').board.map).toBeUndefined();
    expect(withPreset(map, 'beginner').supplies.roads).toBe(15);
  });

  it('counts fog the host chose, and not fog that came with the map (D-129)', () => {
    const own = change(two, { board: { fog: { tiles: true, numbers: true } } });
    expect(changedRules(own, 'twoPlayer')).toEqual(['fogTiles', 'fogNumbers']);
    expect(groupNow('board', own)).toBe('Random island, hidden tiles and numbers');
    const misty = { ...gameMap(SHAPES.islands, 'Misty'), fog: { tiles: true as const } };
    const map = change(two, { board: { map: misty } });
    expect(changedRules(map, 'twoPlayer')).toEqual([]);
    expect(groupNow('board', map)).toBe('Misty, hidden tiles');
    expect(changedRules(change(map, { board: { fog: { tiles: false } } }), 'twoPlayer')).toEqual([
      'fogTiles',
    ]);
  });
});

describe('the game style', () => {
  it('is the closest one for somebody who did not pick it', () => {
    for (const n of [2, 3, 4] as const)
      for (const id of PRESET_IDS) {
        const config = presetConfig(id, n);
        expect(changedRules(config, nearestStyle(config))).toEqual([]);
      }
    expect(nearestStyle(change(two, { friendlyRobber: false, turnSeconds: 60 }))).toBe('twoPlayer');
    expect(nearestStyle(change(two, { portRates: { generic: 2 } }))).toBe('twoPlayer');
  });

  it('goes along with the number of players', () => {
    const cases: [PresetId, number, PresetId][] = [
      ['twoPlayer', 4, 'standard'],
      ['standard', 2, 'twoPlayer'],
      ['quick', 2, 'quick'],
    ];
    for (const [from, n, to] of cases) expect(styleForPlayers(from, n)).toBe(to);
  });
});

it('says in a few words what every group is set to', () => {
  expect(groupNow('board', two)).toBe('Random island');
  expect(groupNow('board', change(two, { board: { balance: 'standard' } }))).toContain('may touch');
  expect(groupNow('time', two)).toBe('7 s to roll, 30 s a turn');
  expect(groupNow('trade', change(two, { tradeMode: 'bankOnly' }))).toContain('Bank only');
  const full = change(two, { board: { map: gameMap(SHAPES.full, 'Big one') } });
  expect(groupNow('board', full)).toBe('Big one');
  expect(groupNow('supplies', full)).toBe('Standard amounts');
  expect(groupNow('supplies', change(full, { supplies: { roads: 33 } }))).toBe('Your own amounts');
});

describe('the rules of a game against the computer', () => {
  const alone = change(two, { tradeMode: 'bankOnly', turnTimer: false });

  it('do not count missing trading and timer as changes', () => {
    expect(changedRules(alone, 'twoPlayer', true)).toEqual([]);
    expect(changedRules(alone, 'twoPlayer')).not.toEqual([]);
    expect(nearestStyle(alone, true)).toBe('twoPlayer');
  });

  it('do not speak of trading between players', () => {
    expect(groupNow('trade', alone, true)).not.toBe(groupNow('trade', alone));
    expect(groupNow('trade', alone, true)).not.toMatch(/bank only/i);
  });
});
