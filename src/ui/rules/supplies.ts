import type { GameConfig, GameMap, Supplies } from '@/engine';
import { DEFAULT_SUPPLIES, maxVictoryTarget, suggestSupplies } from '@/session';

// What the supplies rule works out for itself, without React, so it can be tested. The engine checks every change.

export const SUPPLY_KEYS = [
  'bank',
  'roads',
  'settlements',
  'cities',
  'deck',
] as const satisfies readonly (keyof Supplies)[];

export const sameSupplies = (a: Supplies, b: Supplies): boolean =>
  SUPPLY_KEYS.every((key) => a[key] === b[key]);

/** The amounts a map brings along when somebody picks it. */
export const suppliesOf = (map: GameMap): Supplies => map.supplies ?? DEFAULT_SUPPLIES;

export type Amounts = 'standard' | 'fit';

/** Ready-made amounts for these rules. A drawn map has its own when it is larger than the standard island. */
export function readyMade({ board }: GameConfig): { id: Amounts; supplies: Supplies }[] {
  const standard = { id: 'standard' as const, supplies: { ...DEFAULT_SUPPLIES } };
  if (board.map === undefined) return [standard];
  const fit = suggestSupplies(board.map.tiles.length);
  return sameSupplies(fit, DEFAULT_SUPPLIES)
    ? [standard]
    : [standard, { id: 'fit' as const, supplies: fit }];
}

/** The target after these amounts: it comes down when it would be out of reach. */
export const targetWith = (config: GameConfig, supplies: Supplies): number =>
  Math.min(config.victoryTarget, maxVictoryTarget(supplies));
