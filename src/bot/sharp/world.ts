// A supposed state of the game: what the seat can see, changed by the moves it is thinking about.
import {
  bankRate,
  factsOfView,
  longestRoadLength,
  topologyOf,
  type Action,
  type Hand,
  type HexId,
  type SeatId,
} from '../../engine';
import { unseenCards, type Unseen } from '../know/unseen';
import type { BotView } from '../types';

export interface World {
  /** The view with the supposed pieces, robber and piece counts. */
  view: BotView;
  seat: SeatId;
  hands: Partial<Record<SeatId, Hand>>;
  /** Knights played, and knights in hand (a guess for the others). */
  played: Partial<Record<SeatId, number>>;
  held: Partial<Record<SeatId, number>>;
  /** Points not to be seen on the board: cards, expected ones included. */
  hidden: Partial<Record<SeatId, number>>;
  road: SeatId | null;
  army: SeatId | null;
  /** Roads built when the decision was made, and other development cards in hand. */
  base: Partial<Record<SeatId, number>>;
  extra: Partial<Record<SeatId, number>>;
  unseen: Unseen;
  cardsLeft: number;
}

export function worldOf(view: BotView, seat: SeatId, handOf: (seat: SeatId) => Hand): World {
  const unseen = unseenCards(view);
  const world: World = {
    view,
    seat,
    hands: {},
    played: {},
    held: {},
    hidden: {},
    base: {},
    extra: {},
    road: view.awards.longestRoad.holder,
    army: view.awards.largestArmy.holder,
    unseen,
    cardsLeft: view.devDeckCount,
  };
  for (const id of view.seatOrder) {
    const pub = view.seats[id];
    const own = id === view.forSeat ? view.me : undefined;
    const cards = own?.devCards.filter((c) => !c.played) ?? [];
    const guess = pub?.devCardCount ?? 0;
    world.hands[id] = handOf(id);
    world.base[id] = view.config.supplies.roads - (pub?.remaining.roads ?? 0);
    const kinds =
      unseen.chance.monopoly + unseen.chance.road_building + unseen.chance.year_of_plenty;
    world.extra[id] = own
      ? cards.filter((c) => c.type !== 'knight' && c.type !== 'victory_point').length
      : guess * kinds;
    world.played[id] = pub?.playedKnights ?? 0;
    world.held[id] = own
      ? cards.filter((c) => c.type === 'knight').length
      : guess * unseen.chance.knight;
    world.hidden[id] = own
      ? cards.filter((c) => c.type === 'victory_point').length
      : guess * unseen.chance.victory_point;
  }
  return world;
}

export function pointsOf(world: World, seat: SeatId): number {
  let points = world.hidden[seat] ?? 0;
  for (const b of Object.values(world.view.pieces.buildings))
    if (b.seat === seat) points += b.kind === 'city' ? 2 : 1;
  return points + (world.road === seat ? 2 : 0) + (world.army === seat ? 2 : 0);
}

function roadAward(world: World): SeatId | null {
  const { view } = world;
  const lengths = view.seatOrder.map((s) => [s, longestRoadLength(view, s)] as const);
  const most = Math.max(0, ...lengths.map(([, n]) => n));
  if (most < view.config.longestRoadMin) return null;
  const leaders = lengths.filter(([, n]) => n === most).map(([s]) => s);
  if (leaders.length === 1) return leaders[0] ?? null;
  return world.road !== null && leaders.includes(world.road) ? world.road : null;
}

/** A knight of the own seat is played. */
export function withKnight(world: World): World {
  const { seat } = world;
  const mine = (world.played[seat] ?? 0) + 1;
  const theirs = world.army === null ? 0 : (world.played[world.army] ?? 0);
  return {
    ...world,
    played: { ...world.played, [seat]: mine },
    held: { ...world.held, [seat]: Math.max(0, (world.held[seat] ?? 0) - 1) },
    army: mine >= world.view.config.largestArmyMin && mine > theirs ? seat : world.army,
  };
}

export function withRobber(world: World, hex: HexId): World {
  return { ...world, view: { ...world.view, robberHex: hex } };
}

export function withHand(world: World, seat: SeatId, hand: Hand): World {
  return { ...world, hands: { ...world.hands, [seat]: hand } };
}

/** The world after the own seat's builds and purchases; `left` is the hand afterwards. */
export function after(world: World, actions: readonly Action[], left: Hand): World {
  const { seat, view } = world;
  if (actions.every((a) => a.type === 'BANK_TRADE'))
    return { ...world, hands: { ...world.hands, [seat]: left } };
  const roads = { ...view.pieces.roads };
  const buildings = { ...view.pieces.buildings };
  const own = view.seats[seat];
  if (own === undefined) return world;
  const remaining = { ...own.remaining };
  let bought = 0;
  let built = false;
  for (const action of actions) {
    if (action.type === 'BUILD_ROAD' || action.type === 'SETUP_PLACE_ROAD') {
      roads[action.edge] = seat;
      remaining.roads -= 1;
      built = true;
    } else if (action.type === 'BUILD_SETTLEMENT' || action.type === 'SETUP_PLACE_SETTLEMENT') {
      buildings[action.vertex] = { seat, kind: 'settlement' };
      remaining.settlements -= 1;
      built = true;
    } else if (action.type === 'BUILD_CITY') {
      buildings[action.vertex] = { seat, kind: 'city' };
      remaining.cities -= 1;
      remaining.settlements += 1;
    } else if (action.type === 'BUY_DEV_CARD') bought += 1;
  }
  const next: World = {
    ...world,
    view: {
      ...view,
      pieces: { roads, buildings },
      seats: { ...view.seats, [seat]: { ...own, remaining } },
    },
    hands: { ...world.hands, [seat]: left },
    cardsLeft: Math.max(0, world.cardsLeft - bought),
  };
  if (bought > 0) {
    const { chance } = world.unseen;
    next.held = { ...next.held, [seat]: (next.held[seat] ?? 0) + bought * chance.knight };
    next.hidden = {
      ...next.hidden,
      [seat]: (next.hidden[seat] ?? 0) + bought * chance.victory_point,
    };
    const kinds = chance.monopoly + chance.road_building + chance.year_of_plenty;
    next.extra = { ...next.extra, [seat]: (next.extra[seat] ?? 0) + bought * kinds };
  }
  if (built) next.road = roadAward(next);
  return next;
}

/** The bank rates of a seat in this world. */
export function ratesIn(world: World, seat: SeatId): number[] {
  const facts = factsOfView(world.view);
  return ['brick', 'lumber', 'wool', 'grain', 'ore'].map((r) => bankRate(facts, seat, r));
}

export const others = (world: World): SeatId[] =>
  world.view.seatOrder.filter((s) => s !== world.seat);

export const neighbours = (world: World, vertex: string): readonly string[] =>
  topologyOf(world.view.board).vertexNeighbours[vertex] ?? [];
