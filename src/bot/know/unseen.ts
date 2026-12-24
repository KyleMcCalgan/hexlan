// The development cards a seat has not seen: the deck and the other hands together.
import { DEV_CARD_TYPES, deckCounts, type DevCardType } from '../../engine';
import type { BotView } from '../types';

export interface Unseen {
  counts: Record<DevCardType, number>;
  total: number;
  /** The chance that the next card bought is of each kind. */
  chance: Record<DevCardType, number>;
}

export function unseenCards(view: BotView): Unseen {
  const counts = { ...deckCounts(view.config.supplies.deck) };
  const seen: DevCardType[] = view.seatOrder.flatMap((s) => view.seats[s]?.playedDevCards ?? []);
  for (const card of view.me?.devCards ?? []) if (!card.played) seen.push(card.type);
  for (const type of seen) counts[type] = Math.max(0, counts[type] - 1);
  const total = DEV_CARD_TYPES.reduce((n, type) => n + counts[type], 0);
  const chance = { ...counts };
  for (const type of DEV_CARD_TYPES) chance[type] = total === 0 ? 0 : counts[type] / total;
  return { counts, total, chance };
}
