import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { RESOURCES } from '../ids';
import {
  BANK_SUPPLY,
  CONFIG_RANGES,
  defaultGameConfig,
  gameConfigSchema,
  parseGameConfig,
} from './game-config';
import { applyConfigPatch, type GameConfigPatch } from './patch';
import { PRESET_IDS, presetConfig } from './presets';

describe('GameConfig defaults and presets', () => {
  it('the default config is the standard game and is valid', () => {
    const c = defaultGameConfig();
    expect(c.playerCount).toBe(4);
    expect(c.victoryTarget).toBe(10);
    expect(c.discardLimit).toBe(7);
    expect(c.longestRoadMin).toBe(5);
    expect(c.largestArmyMin).toBe(3);
    expect(parseGameConfig(c).ok).toBe(true);
  });

  it('every preset is valid for every player count', () => {
    for (const id of PRESET_IDS) {
      for (const n of [2, 3, 4] as const) {
        const c = presetConfig(id, n);
        expect(gameConfigSchema.safeParse(c).success).toBe(true);
      }
    }
  });

  it('the presets differ from the defaults as documented', () => {
    expect(presetConfig('quick').victoryTarget).toBe(8);
    expect(presetConfig('quick').fixedHand).toEqual({
      brick: 2,
      lumber: 2,
      wool: 2,
      grain: 2,
      ore: 0,
    });
    expect(presetConfig('long').victoryTarget).toBe(12);
    expect(presetConfig('beginner').board.layout).toBe('beginner');
    expect(presetConfig('beginner').friendlyRobber).toBe(true);
    const two = presetConfig('twoPlayer');
    expect(two.playerCount).toBe(2);
    expect(two.tradeMode).toBe('bankOnly');
    expect(two.twoPlayer).toEqual({ neutralSeats: false, bankRate: 3 });
  });
});

describe('GameConfig validation', () => {
  const bad: [string, unknown][] = [
    ['unknown key', { ...defaultGameConfig(), extra: 1 }],
    ['player count 1', { ...defaultGameConfig(), playerCount: 1 }],
    ['player count 5', { ...defaultGameConfig(), playerCount: 5 }],
    ['victory target too low', { ...defaultGameConfig(), victoryTarget: 7 }],
    ['victory target too high', { ...defaultGameConfig(), victoryTarget: 16 }],
    ['discard limit fraction', { ...defaultGameConfig(), discardLimit: 7.5 }],
    ['fixedHand mode without a hand', { ...defaultGameConfig(), startingMode: 'fixedHand' }],
    [
      'fixedHand with standard mode',
      { ...defaultGameConfig(), fixedHand: { brick: 1, lumber: 1, wool: 1, grain: 1, ore: 1 } },
    ],
    ['two players without twoPlayer', { ...defaultGameConfig(), playerCount: 2 }],
    [
      'twoPlayer with four players',
      { ...defaultGameConfig(), twoPlayer: { neutralSeats: false, bankRate: 3 } },
    ],
    ['not an object', 'standard'],
    ['null', null],
  ];
  it.each(bad)('rejects %s', (_name, input) => {
    expect(parseGameConfig(input).ok).toBe(false);
  });

  it('rejects a fixed hand the bank cannot supply', () => {
    const r = applyConfigPatch(defaultGameConfig(), {
      startingMode: 'fixedHand',
      fixedHand: { brick: 5 },
    });
    expect(!r.ok && r.issues.map((i) => i.message)).toContain('fixedHand exceeds the bank'); // 5 x 4 = 20 > 19
    const ok = applyConfigPatch(defaultGameConfig(), {
      startingMode: 'fixedHand',
      fixedHand: { brick: 4 },
    });
    expect(ok.ok).toBe(true);
  });

  it('rejects an empty fixed hand', () => {
    const r = applyConfigPatch(defaultGameConfig(), {
      startingMode: 'fixedHand',
      fixedHand: { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 },
    });
    expect(r.ok).toBe(false);
  });
});

describe('applyConfigPatch', () => {
  it('merges nested board fields and does not change its input', () => {
    const base = defaultGameConfig();
    const before = JSON.stringify(base);
    const r = applyConfigPatch(base, { board: { layout: 'beginner' } });
    expect(r.ok && r.config.board).toEqual({
      layout: 'beginner',
      balance: 'standard',
      harbours: 'frame',
    });
    expect(JSON.stringify(base)).toBe(before);
  });

  it('adds twoPlayer when switching to 2 players and removes it when leaving', () => {
    const two = applyConfigPatch(defaultGameConfig(), { playerCount: 2 });
    expect(two.ok && two.config.twoPlayer).toEqual({ neutralSeats: false, bankRate: 3 });
    if (!two.ok) throw new Error('expected ok');
    const three = applyConfigPatch(two.config, { playerCount: 3 });
    expect(three.ok && 'twoPlayer' in three.config).toBe(false);
  });

  it('adds and removes fixedHand with the starting mode', () => {
    const fixed = applyConfigPatch(defaultGameConfig(), { startingMode: 'fixedHand' });
    if (!fixed.ok) throw new Error('expected ok');
    expect(fixed.config.fixedHand).toBeDefined();
    const std = applyConfigPatch(fixed.config, { startingMode: 'standard' });
    expect(std.ok && 'fixedHand' in std.config).toBe(false);
  });

  it('rejects out-of-range values and unknown keys with an issue path', () => {
    const r = applyConfigPatch(defaultGameConfig(), { victoryTarget: 99 });
    expect(!r.ok && r.issues[0]?.path).toBe('victoryTarget');
    expect(applyConfigPatch(defaultGameConfig(), { nonsense: true }).ok).toBe(false);
    expect(applyConfigPatch(defaultGameConfig(), 'x').ok).toBe(false);
  });
});

const patchArb: fc.Arbitrary<GameConfigPatch> = fc.record(
  {
    playerCount: fc.constantFrom(2, 3, 4),
    seatOrderMode: fc.constantFrom('lobby', 'random'),
    board: fc.record(
      {
        layout: fc.constantFrom('random', 'beginner'),
        balance: fc.constantFrom('standard', 'strict'),
      },
      { requiredKeys: [] },
    ),
    victoryTarget: fc.integer({ min: 0, max: 20 }),
    discardLimit: fc.integer({ min: 0, max: 20 }),
    startingMode: fc.constantFrom('standard', 'fixedHand'),
    fixedHand: fc.record(
      Object.fromEntries(RESOURCES.map((r) => [r, fc.integer({ min: -1, max: 25 })])),
      { requiredKeys: [] },
    ),
    friendlyRobber: fc.boolean(),
    tradeMode: fc.constantFrom('standard', 'bankOnly'),
    longestRoadMin: fc.integer({ min: 0, max: 12 }),
    largestArmyMin: fc.integer({ min: 0, max: 12 }),
    twoPlayer: fc.record(
      { neutralSeats: fc.boolean(), bankRate: fc.constantFrom(3, 4) },
      { requiredKeys: [] },
    ),
  },
  { requiredKeys: [] },
);

describe('GameConfig properties', () => {
  it('any sequence of patches yields only valid configs, and a failed patch leaves the base usable', async () => {
    await fc.assert(
      fc.property(fc.array(patchArb, { maxLength: 12 }), (patches) => {
        let config = defaultGameConfig();
        for (const p of patches) {
          const r = applyConfigPatch(config, p);
          if (r.ok) {
            expect(gameConfigSchema.safeParse(r.config).success).toBe(true);
            // JSON round trip is lossless (configs travel in messages and saves).
            expect(parseGameConfig(JSON.parse(JSON.stringify(r.config)) as unknown)).toEqual(r);
            config = r.config;
          }
          expect(gameConfigSchema.safeParse(config).success).toBe(true);
        }
      }),
    );
  });

  it('a valid config always keeps ranges and the fixed-hand bank limit', async () => {
    await fc.assert(
      fc.property(patchArb, (p) => {
        const r = applyConfigPatch(defaultGameConfig(), p);
        if (!r.ok) return;
        const c = r.config;
        expect(c.victoryTarget).toBeGreaterThanOrEqual(CONFIG_RANGES.victoryTarget.min);
        expect(c.victoryTarget).toBeLessThanOrEqual(CONFIG_RANGES.victoryTarget.max);
        expect(c.playerCount === 2).toBe(c.twoPlayer !== undefined);
        expect(c.startingMode === 'fixedHand').toBe(c.fixedHand !== undefined);
        if (c.fixedHand) {
          for (const res of RESOURCES) {
            expect(c.fixedHand[res] * c.playerCount).toBeLessThanOrEqual(BANK_SUPPLY);
          }
        }
      }),
    );
  });
});
