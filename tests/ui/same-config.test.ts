import { describe, expect, it } from 'vitest';
import { PRESET_IDS, presetConfig } from '@/session';
import { matchingPreset } from '../../src/ui/same-config';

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
  it('gives nothing once an option differs', () => {
    expect(matchingPreset({ ...presetConfig('standard', 4), victoryTarget: 9 })).toBeNull();
    const board = { layout: 'random', balance: 'strict', harbours: 'frame' } as const;
    expect(matchingPreset({ ...presetConfig('standard', 4), board })).toBeNull();
  });
});
