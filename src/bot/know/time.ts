// How many rolls until something can be paid, trading included. 7s, theft, the robber's moves and an empty bank are
// left out.
import { RESOURCES, type Hand } from '../../engine';
import { NEVER, SEQUENCES, STRIDE, diceTable } from './dice';
import type { Income, Rates } from './income';

export { NEVER };

// Scratch space, so that a call allocates nothing. The income is listed resource by resource: entries
// ends[r - 1] to ends[r] belong to resource r.
const numberAt = new Int32Array(55);
const amount = new Int32Array(55);
const ends = new Int32Array(5);
const need = new Int32Array(5);
const rate = new Int32Array(5);
const start = new Int32Array(5);

/** Whether the cost can be paid with the hand and what the dice counted at `at` have brought. */
function payable(table: Uint8Array, at: number): boolean {
  let missing = 0;
  let lots = 0;
  let e = 0;
  for (let r = 0; r < 5; r += 1) {
    let spare = (start[r] ?? 0) - (need[r] ?? 0);
    for (const end = ends[r] ?? 0; e < end; e += 1)
      spare += (table[at + (numberAt[e] ?? 0)] ?? 0) * (amount[e] ?? 0);
    if (spare < 0) missing -= spare;
    else lots += (spare / (rate[r] ?? 1)) | 0;
  }
  return lots >= missing;
}

/** The expected number of dice rolls until the cost can be paid: 0 when it can now, NEVER at most. */
export function rollsUntil(hand: Hand, income: Income, rates: Rates, cost: Partial<Hand>): number {
  let entries = 0;
  for (let r = 0; r < 5; r += 1) {
    const resource = RESOURCES[r] ?? 'brick';
    start[r] = hand[resource];
    need[r] = cost[resource] ?? 0;
    rate[r] = rates[resource];
    for (let n = 0; n < 11; n += 1) {
      const cards = income.byRoll[n * 5 + r] ?? 0;
      if (cards === 0) continue;
      numberAt[entries] = n;
      amount[entries] = cards;
      entries += 1;
    }
    ends[r] = entries;
  }
  const table = diceTable();
  // The first row of the table holds no rolls at all.
  if (payable(table, 0)) return 0;
  if (entries === 0) return NEVER;
  let total = 0;
  for (let s = 0; s < SEQUENCES; s += 1) {
    // Cards only come in, so "can pay after t rolls" never turns back: search for the first such t.
    let low = 1;
    let high = NEVER;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (payable(table, s * STRIDE + mid * 11)) high = mid;
      else low = mid + 1;
    }
    total += low;
  }
  return total / SEQUENCES;
}
