import { describe, expect, it } from 'vitest';
import { applyConfigPatch, presetConfig, type GameConfigPatch } from '../../src/engine';
import { readyMade, sameSupplies, suppliesOf, targetWith } from '../../src/ui/rules/supplies';
import { SHAPES, gameMap } from '../kit/board-map-kit';

const rules = (patch: GameConfigPatch = {}) => {
  const r = applyConfigPatch(presetConfig('standard', 4), patch);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.config;
};

describe('the supplies rule', () => {
  it('offers amounts for a drawn map when it is bigger than the standard island', () => {
    expect(readyMade(rules()).map((r) => r.id)).toEqual(['standard']);
    const [standard, fit] = readyMade(rules({ board: { map: gameMap(SHAPES.full) } }));
    expect(standard?.supplies.bank).toBe(19);
    expect(fit?.id).toBe('fit');
    expect(fit?.supplies.bank).toBe(60);
    const small = { tiles: SHAPES.full.tiles.slice(0, 12), ports: [] };
    expect(readyMade(rules({ board: { map: gameMap(small) } })).map((r) => r.id)).toEqual([
      'standard',
    ]);
  });

  it('only offers amounts the engine accepts, and says where the target ends up', () => {
    const base = rules({ board: { map: gameMap(SHAPES.full) }, victoryTarget: 18 });
    for (const { supplies } of [
      ...readyMade(base),
      { supplies: { ...base.supplies, settlements: 3, cities: 2 } },
    ]) {
      const after = applyConfigPatch(base, { supplies });
      expect(after.ok && after.config.supplies).toEqual(supplies);
      expect(after.ok && after.config.victoryTarget).toBe(targetWith(base, supplies));
    }
    expect(targetWith(base, { ...base.supplies, settlements: 3, cities: 2 })).toBeLessThan(18);
  });

  it('compares with what a map brings along', () => {
    const map = gameMap(SHAPES.full);
    expect(sameSupplies(suppliesOf(map), rules().supplies)).toBe(true);
    const own = { ...rules().supplies, roads: 30 };
    expect(suppliesOf({ ...map, supplies: own })).toEqual(own);
    expect(sameSupplies(own, rules().supplies)).toBe(false);
  });
});
