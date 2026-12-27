import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { RESOURCES } from '../ids';
import {
  CONFIG_RANGES,
  defaultGameConfig,
  gameConfigSchema,
  parseGameConfig,
  type GameConfig,
} from './game-config';
import { applyConfigPatch, type GameConfigPatch } from './patch';
import { PRESET_IDS, configForPlayers, matchingPreset, presetConfig } from './presets';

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
    expect(presetConfig('standard', 4).friendlyRobber).toBe(false);
    expect(presetConfig('twoPlayer')).toEqual({
      ...presetConfig('standard', 2),
      victoryTarget: 15,
      discardLimit: 9,
      turnSeconds: 30,
    });
    expect(presetConfig('twoPlayer')).toMatchObject({
      playerCount: 2,
      tradeMode: 'standard',
      turnTimer: true,
      rollSeconds: 7,
      portRates: { generic: 3, specific: 2 },
      twoPlayer: { neutralSeats: false, bankRate: 4 },
    });
  });

  it('keeps equal numbers apart in every preset, lets terrain fall anywhere (D-122), and has the friendly robber for two (D-120)', () => {
    for (const id of PRESET_IDS)
      for (const n of [2, 3, 4] as const) {
        const c = presetConfig(id, n);
        expect(c.board.balance, id).toBe('strict');
        expect('terrainApart' in c.board, id).toBe(false);
        expect(c.friendlyRobber, `${id} ${String(n)}`).toBe(
          c.playerCount === 2 || id === 'beginner',
        );
      }
  });

  it('busy harbours only change the harbour rates of the usual rules for that many players', () => {
    const portRates = { generic: 2, specific: 1 };
    expect(presetConfig('busyPorts', 2)).toEqual({ ...presetConfig('twoPlayer'), portRates });
    for (const n of [3, 4] as const)
      expect(presetConfig('busyPorts', n)).toEqual({ ...presetConfig('standard', n), portRates });
  });
});

describe('matchingPreset', () => {
  it('recognises every preset, whatever the number of players', () => {
    for (const id of PRESET_IDS) {
      for (const players of [2, 3, 4] as const) {
        expect(matchingPreset(presetConfig(id, players)), `${id} ${String(players)}`).toBe(id);
      }
    }
  });
  it('does not depend on the order of the keys', () => {
    const quick = presetConfig('quick', 3);
    const reversed = Object.fromEntries(Object.entries(quick).reverse()) as typeof quick;
    expect(matchingPreset(reversed)).toBe('quick');
  });
  it('gives nothing once an option differs, the turn timer included', () => {
    const standard = presetConfig('standard', 4);
    expect(matchingPreset({ ...standard, victoryTarget: 9 })).toBeNull();
    const board = { ...standard.board, balance: 'standard' } as const;
    expect(matchingPreset({ ...standard, board })).toBeNull();
    expect(matchingPreset({ ...standard, turnSeconds: 90 })).toBeNull();
    expect(matchingPreset({ ...standard, turnTimer: false })).toBeNull();
    expect(matchingPreset({ ...standard, portRates: { generic: 3, specific: 1 } })).toBeNull();
  });
});

describe('configForPlayers', () => {
  it('goes between the two-player and the standard rules while nothing was changed', () => {
    const two = presetConfig('twoPlayer');
    expect(configForPlayers(two, 3)).toEqual(presetConfig('standard', 3));
    expect(configForPlayers(presetConfig('standard', 4), 2)).toEqual(two);
    expect(configForPlayers(presetConfig('standard', 4), 3)).toEqual(presetConfig('standard', 3));
  });
  it('keeps another preset, and the same number of players changes nothing', () => {
    expect(configForPlayers(presetConfig('long', 4), 2)).toEqual(presetConfig('long', 2));
    expect(configForPlayers(presetConfig('busyPorts', 2), 4)).toEqual(presetConfig('busyPorts', 4));
    const standardForTwo = presetConfig('standard', 2);
    expect(configForPlayers(standardForTwo, 2)).toEqual(standardForTwo);
  });
  it('leaves rules alone that the host has changed', () => {
    expect(configForPlayers({ ...presetConfig('twoPlayer'), victoryTarget: 12 }, 4)).toBeNull();
  });
});

describe('GameConfig validation', () => {
  const bad: [string, unknown][] = [
    ['unknown key', { ...defaultGameConfig(), extra: 1 }],
    ['player count 1', { ...defaultGameConfig(), playerCount: 1 }],
    ['player count 5', { ...defaultGameConfig(), playerCount: 5 }],
    ['victory target too low', { ...defaultGameConfig(), victoryTarget: 2 }],
    ['victory target too high', { ...defaultGameConfig(), victoryTarget: 21 }],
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
    [
      'a harbour worse than the bank',
      {
        ...presetConfig('twoPlayer'),
        twoPlayer: { neutralSeats: false, bankRate: 3 },
        portRates: { generic: 4, specific: 2 },
      },
    ],
    [
      'a resource harbour worse than a generic one',
      { ...defaultGameConfig(), portRates: { generic: 2, specific: 3 } },
    ],
    [
      'a harbour that gives for nothing',
      { ...defaultGameConfig(), portRates: { generic: 3, specific: 0 } },
    ],
    ['a harbour rate of 5', { ...defaultGameConfig(), portRates: { generic: 5, specific: 2 } }],
    ['no harbour rates', { ...defaultGameConfig(), portRates: undefined }],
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
      balance: 'strict',
      harbours: 'frame',
    });
    expect(JSON.stringify(base)).toBe(before);
  });

  it('switches the same terrain apart on and off; off is no field at all, as in older games', () => {
    const base = defaultGameConfig();
    const on = applyConfigPatch(base, { board: { terrainApart: true } });
    if (!on.ok) throw new Error('refused');
    expect(on.config.board).toEqual({ ...base.board, terrainApart: true });
    expect(matchingPreset(on.config)).toBeNull();
    const other = applyConfigPatch(on.config, { board: { balance: 'standard' } });
    expect(other.ok && other.config.board.terrainApart).toBe(true);
    const off = applyConfigPatch(on.config, { board: { terrainApart: false } });
    expect(off.ok && off.config).toEqual(base);
    expect(off.ok && 'terrainApart' in off.config.board).toBe(false);
  });

  it('adds twoPlayer when switching to 2 players and removes it when leaving', () => {
    const two = applyConfigPatch(defaultGameConfig(), { playerCount: 2 });
    expect(two.ok && two.config.twoPlayer).toEqual({ neutralSeats: false, bankRate: 4 });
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

  it('brings the harbour rates down with the rate they may not be above', () => {
    const rates = (base: GameConfig, patch: GameConfigPatch) => {
      const r = applyConfigPatch(base, patch);
      return r.ok ? r.config.portRates : null;
    };
    const base = { ...presetConfig('twoPlayer'), portRates: { generic: 4, specific: 4 } };
    expect(rates(base, { twoPlayer: { bankRate: 3 } })).toEqual({ generic: 3, specific: 3 });
    expect(rates(base, { portRates: { generic: 1 } })).toEqual({ generic: 1, specific: 1 });
    expect(rates(base, { portRates: { specific: 2 } })).toEqual({ generic: 4, specific: 2 });
    // What the host asks for by name is refused, not quietly changed.
    expect(rates(base, { portRates: { generic: 2, specific: 3 } })).toBeNull();
    expect(rates(defaultGameConfig(), { portRates: { specific: 4 } })).toBeNull();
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
        terrainApart: fc.boolean(),
      },
      { requiredKeys: [] },
    ),
    victoryTarget: fc.integer({ min: 0, max: 25 }),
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
    portRates: fc.record(
      { generic: fc.integer({ min: 0, max: 5 }), specific: fc.integer({ min: 0, max: 5 }) },
      { requiredKeys: [] },
    ),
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
        expect(c.portRates.specific).toBeLessThanOrEqual(c.portRates.generic);
        expect(c.portRates.generic).toBeLessThanOrEqual(c.twoPlayer?.bankRate ?? 4);
        expect(c.playerCount === 2).toBe(c.twoPlayer !== undefined);
        expect(c.startingMode === 'fixedHand').toBe(c.fixedHand !== undefined);
        if (c.fixedHand) {
          for (const res of RESOURCES) {
            expect(c.fixedHand[res] * c.playerCount).toBeLessThanOrEqual(c.supplies.bank);
          }
        }
      }),
    );
  });
});
