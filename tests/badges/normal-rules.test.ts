import { expect, it } from 'vitest';
import { FEWEST_POINTS, NORMAL_SUPPLIES } from '../../src/badges/count';
import { DEFAULT_SUPPLIES, presetConfig } from '../../src/engine';

// The badge rules may not use the engine's values, so they hold their own (ADR-013).
it('knows the normal supplies and points of the engine', () => {
  expect(NORMAL_SUPPLIES).toEqual(DEFAULT_SUPPLIES);
  expect(FEWEST_POINTS).toEqual({
    two: presetConfig('twoPlayer', 2).victoryTarget,
    more: presetConfig('standard', 3).victoryTarget,
  });
});
