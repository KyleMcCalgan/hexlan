import { describe, expect, it } from 'vitest';
import { parseGameConfig, presetConfig } from '../engine';
import { computerGameConfig } from './computer';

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
