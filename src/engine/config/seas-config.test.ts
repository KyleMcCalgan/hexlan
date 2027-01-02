import { describe, expect, it } from 'vitest';
import {
  applyConfigPatch,
  configForPlayers,
  defaultGameConfig,
  gameConfigSchema,
  matchingPreset,
  presetConfig,
  seasConfig,
  withPreset,
} from '.';

describe('the rules of a Seas scenario', () => {
  it.each([2, 3, 4] as const)('are valid for %i players and the published ones', (n) => {
    const c = seasConfig('shores', n);
    expect(gameConfigSchema.safeParse(c).success).toBe(true);
    expect(c).toMatchObject({
      playerCount: n,
      victoryTarget: 14,
      discardLimit: 7,
      friendlyRobber: false,
      seas: { scenario: 'shores', ships: 15 },
    });
    expect(c.twoPlayer).toEqual(n === 2 ? { neutralSeats: true, bankRate: 4 } : undefined);
  });

  it('follow the number of players as long as nobody has changed them', () => {
    const three = seasConfig('shores', 3, { turnTimer: true, turnSeconds: 60 });
    expect(configForPlayers(three, 2)).toEqual(
      seasConfig('shores', 2, { turnTimer: true, turnSeconds: 60 }),
    );
    expect(configForPlayers({ ...three, victoryTarget: 10 }, 2)).toBeNull();
  });

  it('give two players the neutral colours when only the number changes', () => {
    const r = applyConfigPatch(seasConfig('shores', 3), { playerCount: 2, victoryTarget: 12 });
    expect(r.ok && r.config.twoPlayer?.neutralSeats).toBe(true);
  });

  it('are left again with a preset, with null, or with a drawn map', () => {
    const c = seasConfig('shores', 3);
    expect(matchingPreset(c)).toBeNull();
    expect(withPreset(c, 'standard')).toEqual(presetConfig('standard', 3));
    const off = applyConfigPatch(c, { seas: null });
    expect(off.ok && off.config.seas).toBeUndefined();
    expect(off.ok && 'seas' in off.config).toBe(false);
  });

  it('put fog away, and stay through other changes', () => {
    const fog = applyConfigPatch(defaultGameConfig(), { board: { fog: { tiles: true } } });
    if (!fog.ok) throw new Error('fog');
    const seas = applyConfigPatch(fog.config, { seas: { scenario: 'shores' } });
    if (!seas.ok) throw new Error(JSON.stringify(seas.issues));
    expect(seas.config.board.fog).toBeUndefined();
    const later = applyConfigPatch(seas.config, { discardLimit: 9, board: { layout: 'beginner' } });
    expect(later.ok && later.config.seas).toEqual({ scenario: 'shores', ships: 15 });
  });
});
