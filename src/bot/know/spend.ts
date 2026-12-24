// Bank and harbour trades that make a cost payable.
import { RESOURCES, type Action, type Hand, type Resource } from '../../engine';
import type { Rates } from './income';

export type Trade = Extract<Action, { type: 'BANK_TRADE' }>;

/**
 * The trades that make `cost` payable while giving away the fewest cards, or null when there are none. What the cost
 * and `keep` need is never given away, so no trade undoes another, whatever the rates. The bank is read only to see
 * whether it can hand the cards out.
 */
export function tradesFor(
  hand: Hand,
  cost: Partial<Hand>,
  rates: Rates,
  bank: Hand,
  keep: Partial<Hand> = {},
): Trade[] | null {
  const missing: Resource[] = [];
  const lots: Resource[] = [];
  for (const r of RESOURCES) {
    const short = (cost[r] ?? 0) - hand[r];
    if (short > bank[r]) return null;
    for (let i = 0; i < short; i += 1) missing.push(r);
  }
  if (missing.length === 0) return [];
  const spare = RESOURCES.map((r) => ({ r, cards: hand[r] - (cost[r] ?? 0) - (keep[r] ?? 0) }));
  // Cheapest rate first, and of those the resource there is most of.
  spare.sort((a, b) => rates[a.r] - rates[b.r] || b.cards - a.cards);
  for (const { r, cards } of spare) {
    for (let left = cards; left >= rates[r] && lots.length < missing.length; left -= rates[r])
      lots.push(r);
  }
  if (lots.length < missing.length) return null;
  return missing.map((take, i) => {
    const give = lots[i] ?? 'brick';
    return { type: 'BANK_TRADE', give, giveCount: rates[give], take };
  });
}
