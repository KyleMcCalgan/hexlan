// What an attentive player can know of the other hands, from the events alone (never from the bank).
import {
  COSTS,
  RESOURCES,
  TERRAIN_RESOURCE,
  emptyHand,
  handTotal,
  topologyOf,
  type Hand,
  type Resource,
  type SeatId,
} from '../engine';
import { pips } from './shared';
import type { BotEvent, BotView } from './types';

export interface Memory {
  notice(events: readonly BotEvent[], view: BotView): void;
  /** Expected cards of each resource; never negative, and as many in all as the seat holds. */
  handOf(view: BotView, seat: SeatId): Hand;
  /** What the own seat has given to and taken from the bank in this turn, so that no trade is undone. */
  given: ReadonlySet<Resource>;
  taken: ReadonlySet<Resource>;
}

/** Makes sure of `n` cards of one resource, at the cost of the guesses about the others. */
function sure(hand: Hand, resource: Resource, n: number): void {
  const short = n - hand[resource];
  if (short <= 0) return;
  const others = handTotal(hand) - hand[resource];
  const keep = others <= short ? 0 : (others - short) / others;
  for (const r of RESOURCES) if (r !== resource) hand[r] *= keep;
  hand[resource] = n;
}

function pay(hand: Hand, cost: Partial<Hand>): void {
  for (const r of RESOURCES) sure(hand, r, cost[r] ?? 0);
  for (const r of RESOURCES) hand[r] = Math.max(0, hand[r] - (cost[r] ?? 0));
}

function gain(hand: Hand, cards: Partial<Hand>): void {
  for (const r of RESOURCES) hand[r] += cards[r] ?? 0;
}

/** Where cards of unknown kind most likely came from: the seat's own dice income. */
function likely(view: BotView, seat: SeatId): Hand {
  const ways = emptyHand();
  const t = topologyOf(view.board);
  for (const [vertex, b] of Object.entries(view.pieces.buildings)) {
    if (b.seat !== seat) continue;
    for (const h of t.vertexHexes[vertex] ?? []) {
      const cell = view.board.hexes[h];
      const resource = cell === undefined ? null : TERRAIN_RESOURCE[cell.terrain];
      if (resource !== null) ways[resource] += pips(cell?.token) * (b.kind === 'city' ? 2 : 1);
    }
  }
  const total = handTotal(ways);
  for (const r of RESOURCES) ways[r] = total === 0 ? 0.2 : ways[r] / total;
  return ways;
}

/** Holds the guess to the number of cards that can be seen. */
function reconcile(hand: Hand, count: number, view: BotView, seat: SeatId): void {
  const total = handTotal(hand);
  if (total > count) for (const r of RESOURCES) hand[r] *= count / total;
  else if (count - total > 1e-9) {
    const spread = likely(view, seat);
    for (const r of RESOURCES) hand[r] += (count - total) * spread[r];
  }
}

export function createMemory(own: SeatId): Memory {
  const hands = new Map<SeatId, Hand>();
  const given = new Set<Resource>();
  const taken = new Set<Resource>();
  const of = (seat: SeatId): Hand => {
    let hand = hands.get(seat);
    if (hand === undefined) hands.set(seat, (hand = emptyHand()));
    return hand;
  };
  const total = (seat: SeatId) => handTotal(of(seat));
  const lose = (seat: SeatId, n: number) => {
    const all = total(seat);
    const keep = all <= n ? 0 : (all - n) / all;
    for (const r of RESOURCES) of(seat)[r] *= keep;
  };

  const take = (event: BotEvent, view: BotView): void => {
    switch (event.type) {
      case 'GAME_STARTED':
        hands.clear();
        for (const seat of view.seatOrder)
          hands.set(seat, {
            ...emptyHand(),
            ...(view.config.startingMode === 'fixedHand' ? view.config.fixedHand : {}),
          });
        return;
      case 'TURN_STARTED':
        given.clear();
        taken.clear();
        return;
      case 'STARTING_RESOURCES':
        gain(of(event.seat), event.gained);
        return;
      case 'RESOURCES_PRODUCED':
        for (const seat of view.seatOrder) gain(of(seat), event.gains[seat] ?? {});
        return;
      case 'BUILT':
        if (event.free !== true) pay(of(event.seat), COSTS[event.piece]);
        return;
      case 'DEV_CARD_BOUGHT':
        pay(of(event.seat), COSTS.devCard);
        return;
      case 'BANK_TRADED':
        pay(of(event.seat), { [event.give]: event.giveCount });
        gain(of(event.seat), { [event.take]: 1 });
        if (event.seat === own) {
          given.add(event.give);
          taken.add(event.take);
        }
        return;
      case 'TRADE_COMPLETED':
        pay(of(event.from), event.give);
        gain(of(event.from), event.want);
        pay(of(event.with), event.want);
        gain(of(event.with), event.give);
        return;
      case 'DISCARDED':
        if (event.cards !== undefined) pay(of(event.seat), event.cards);
        else lose(event.seat, event.count);
        return;
      case 'STOLEN':
        if (event.card !== undefined) {
          pay(of(event.from), { [event.card]: 1 });
          gain(of(event.to), { [event.card]: 1 });
        } else {
          const all = total(event.from);
          if (all <= 0) return;
          for (const r of RESOURCES) of(event.to)[r] += of(event.from)[r] / all;
          lose(event.from, 1);
        }
        return;
      case 'DEV_CARD_PLAYED': {
        for (const r of event.take ?? []) of(event.seat)[r] += 1;
        const { resource } = event;
        if (resource === undefined) return;
        for (const seat of view.seatOrder) {
          const n = event.taken?.[seat];
          if (seat === event.seat || n === undefined) continue;
          const hand = of(seat);
          // It held exactly this many: what was guessed beyond that was something else.
          sure(hand, resource, n);
          const extra = hand[resource] - n;
          const others = handTotal(hand) - hand[resource];
          for (const r of RESOURCES)
            if (r !== resource) hand[r] += extra * (others > 0 ? hand[r] / others : 0.25);
          hand[resource] = 0;
          of(event.seat)[resource] += n;
        }
        return;
      }
      default:
        return;
    }
  };

  return {
    given,
    taken,
    notice(events, view) {
      for (const event of events) take(event, view);
      for (const seat of view.seatOrder)
        reconcile(of(seat), view.seats[seat]?.handCount ?? 0, view, seat);
    },
    handOf(view, seat) {
      if (seat === view.forSeat && view.me !== undefined) return { ...view.me.hand };
      const hand = { ...(hands.get(seat) ?? emptyHand()) };
      reconcile(hand, view.seats[seat]?.handCount ?? 0, view, seat);
      return hand;
    },
  };
}
