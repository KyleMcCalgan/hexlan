import { describe, expect, it } from 'vitest';
import { SCENARIO_IDS, presetConfig, seasConfig } from '../../src/engine';
import { seasEn } from '../../src/i18n';
import { changedRules } from '../../src/ui/rules/compare';
import { scenarioPicture } from '../../src/ui/seas/scenario-picture';

describe('choosing a scenario', () => {
  it('has a name, a sentence and a picture for every scenario', () => {
    for (const id of SCENARIO_IDS) {
      expect(seasEn).toHaveProperty(id);
      expect(seasEn).toHaveProperty([`${id}.about`]);
      for (const n of [2, 3, 4]) {
        const { land, away } = scenarioPicture(id, n);
        expect(land.join('')).not.toBe('');
        expect(away).not.toBe('');
        expect(away.length).toBeLessThan(land.join('').length / 2);
      }
    }
  });

  it('compares the rules with those of the scenario', () => {
    const config = seasConfig('shores', 3);
    expect(changedRules(config, 'standard')).toEqual([]);
    expect(changedRules({ ...config, discardLimit: 9, victoryTarget: 12 }, 'standard')).toEqual([
      'victoryTarget',
      'discardLimit',
    ]);
    expect(changedRules(presetConfig('standard', 3), 'standard')).toEqual([]);
  });
});
