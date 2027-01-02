import { RESOURCES, type Hand, type Resource } from './ids';

/** Small helpers on resource bundles. All return new objects. */
export function emptyHand(): Hand {
  return { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
}

export function handOf(partial: Partial<Hand>): Hand {
  return { ...emptyHand(), ...partial };
}

export function handTotal(hand: Hand): number {
  return RESOURCES.reduce((sum, r) => sum + hand[r], 0);
}

export function canPay(hand: Hand, cost: Partial<Hand>): boolean {
  return RESOURCES.every((r) => hand[r] >= (cost[r] ?? 0));
}

export function addHand(a: Hand, b: Partial<Hand>): Hand {
  const out = emptyHand();
  for (const r of RESOURCES) out[r] = a[r] + (b[r] ?? 0);
  return out;
}

export function subHand(a: Hand, b: Partial<Hand>): Hand {
  const out = emptyHand();
  for (const r of RESOURCES) out[r] = a[r] - (b[r] ?? 0);
  return out;
}

/** The cards of a hand as a list ordered by resource id (for uniform random picks). */
export function handCards(hand: Hand): Resource[] {
  const cards: Resource[] = [];
  for (const r of RESOURCES) for (let i = 0; i < hand[r]; i += 1) cards.push(r);
  return cards;
}

export const COSTS = {
  road: { brick: 1, lumber: 1 },
  ship: { lumber: 1, wool: 1 },
  settlement: { brick: 1, lumber: 1, wool: 1, grain: 1 },
  city: { ore: 3, grain: 2 },
  devCard: { ore: 1, wool: 1, grain: 1 },
} as const satisfies Record<string, Partial<Hand>>;
