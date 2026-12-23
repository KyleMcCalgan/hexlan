import { z } from 'zod';
import { DEV_CARD_TYPES, type DevCardType } from '../ids';
import { apportion } from '../util';

/**
 * How much of everything there is (D-084): cards of each resource in the bank, pieces for each player, and
 * development cards. The standard amounts belong to 19 tiles; a bigger map may need more.
 */
export const SUPPLY_RANGES = {
  bank: { min: 10, max: 60, default: 19 },
  roads: { min: 10, max: 50, default: 15 },
  settlements: { min: 3, max: 15, default: 5 },
  cities: { min: 2, max: 15, default: 4 },
  /** Development cards. */
  deck: { min: 15, max: 75, default: 25 },
} as const;

const within = (r: { min: number; max: number }) => z.number().int().min(r.min).max(r.max);
export const suppliesSchema = z.strictObject({
  bank: within(SUPPLY_RANGES.bank),
  roads: within(SUPPLY_RANGES.roads),
  settlements: within(SUPPLY_RANGES.settlements),
  cities: within(SUPPLY_RANGES.cities),
  deck: within(SUPPLY_RANGES.deck),
});
export type Supplies = z.infer<typeof suppliesSchema>;

export const DEFAULT_SUPPLIES: Readonly<Supplies> = {
  bank: SUPPLY_RANGES.bank.default,
  roads: SUPPLY_RANGES.roads.default,
  settlements: SUPPLY_RANGES.settlements.default,
  cities: SUPPLY_RANGES.cities.default,
  deck: SUPPLY_RANGES.deck.default,
};

const DECK: Record<DevCardType, number> = {
  knight: 14,
  victory_point: 5,
  road_building: 2,
  year_of_plenty: 2,
  monopoly: 2,
};

/** How many of each kind a deck of this size holds: the shares of the standard deck. */
export function deckCounts(size: number): Record<DevCardType, number> {
  const counts = apportion(
    size,
    DEV_CARD_TYPES.map((t) => DECK[t]),
  );
  return Object.fromEntries(DEV_CARD_TYPES.map((t, i) => [t, counts[i] ?? 0])) as Record<
    DevCardType,
    number
  >;
}

/**
 * The most points a host may ask for: what one player can reach with all pieces, both awards and every point card,
 * less 2 so that nobody needs all of it. 20 with the standard supplies.
 */
export function maxVictoryTarget(supplies: Supplies): number {
  const all = supplies.settlements + 2 * supplies.cities + 4;
  return Math.min(30, all + deckCounts(supplies.deck).victory_point - 2);
}

/**
 * Amounts that fit a map of this many tiles, as a start for trying out. Cards and roads grow with the map; houses and
 * cities slower, because they bring the points. Never less than the standard amounts.
 */
export function suggestSupplies(tiles: number): Supplies {
  const grow = Math.max(1, tiles / 19);
  const fit = (key: keyof Supplies, by: number) =>
    Math.min(SUPPLY_RANGES[key].max, Math.round(SUPPLY_RANGES[key].default * by));
  return {
    bank: fit('bank', grow),
    roads: fit('roads', grow),
    settlements: fit('settlements', Math.sqrt(grow)),
    cities: fit('cities', Math.sqrt(grow)),
    deck: fit('deck', grow),
  };
}
