// Everything the seat could do in its turn, each with the state it leads to.
import {
  COSTS,
  RESOURCES,
  addHand,
  factsOfView,
  legalRoadEdges,
  subHand,
  type Action,
  type Hand,
  type Resource,
} from '../../engine';
import { goalsOf, type Goal } from '../know/goals';
import { turnPlans } from '../know/plans';
import { tradesFor } from '../know/spend';
import type { Memory } from '../memory';
import { cornersOf } from './board';
import { after, ratesIn, type World } from './world';

export interface Option {
  /** The first move of it. */
  action: Action;
  world: World;
}

const handIn = (world: World): Hand =>
  world.hands[world.seat] ?? { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };

/** No trade of this turn is undone: that keeps a turn finite, whatever the rates. */
function allowed(memory: Memory, actions: readonly Action[]): boolean {
  return actions.every(
    (a) => a.type !== 'BANK_TRADE' || (!memory.given.has(a.take) && !memory.taken.has(a.give)),
  );
}

/** Goals that can be paid now or with trades. */
export function planOptions(world: World, memory: Memory, goals: readonly Goal[]): Option[] {
  return turnPlans(world.view, world.seat, handIn(world), goals).flatMap((plan) => {
    const [action] = plan.actions;
    return action === undefined || !allowed(memory, plan.actions)
      ? []
      : [{ action, world: after(world, plan.actions, plan.left) }];
  });
}

/** A single road, towards a place or an award that cannot be paid for yet. */
export function roadOptions(world: World, memory: Memory): Option[] {
  const { view, seat } = world;
  const rates = Object.fromEntries(
    ratesIn(world, seat).map((rate, i) => [RESOURCES[i], rate]),
  ) as Record<Resource, number>;
  const trades = tradesFor(handIn(world), COSTS.road, rates, view.bankCounts);
  if (trades === null || !allowed(memory, trades)) return [];
  let hand = handIn(world);
  for (const t of trades) hand = addHand(subHand(hand, { [t.give]: t.giveCount }), { [t.take]: 1 });
  const left = subHand(hand, COSTS.road);
  return legalRoadEdges(factsOfView(view), seat).map((edge) => {
    const road: Action = { type: 'BUILD_ROAD', edge };
    return { action: trades[0] ?? road, world: after(world, [road], left) };
  });
}

/** With too many cards for a 7: any trade that makes the hand smaller. */
export function thinningOptions(world: World, memory: Memory): Option[] {
  const hand = handIn(world);
  const rates = ratesIn(world, world.seat);
  if (RESOURCES.reduce((n, r) => n + hand[r], 0) <= world.view.config.discardLimit) return [];
  return RESOURCES.flatMap((give, i) => {
    const giveCount = rates[i] ?? 4;
    if (giveCount < 2 || hand[give] < giveCount) return [];
    return RESOURCES.flatMap((take) => {
      if (take === give || world.view.bankCounts[take] < 1) return [];
      const action: Action = { type: 'BANK_TRADE', give, giveCount, take };
      if (!allowed(memory, [action])) return [];
      const left = addHand(subHand(hand, { [give]: giveCount }), { [take]: 1 });
      return [{ action, world: after(world, [], left) }];
    });
  });
}

/** More places than this are not combined: the far and poor ones hardly ever matter, and each costs time. */
const MOST_HOUSES = 5;

function likelyGoals(world: World): Goal[] {
  const corners = cornersOf(world.view.board);
  const rank = (g: Goal) => (corners.get(g.at ?? '')?.total ?? 0) / (1 + g.roads.length);
  const goals = goalsOf(world.view, world.seat);
  const houses = goals.filter((g) => g.kind === 'settlement').sort((a, b) => rank(b) - rank(a));
  return [...goals.filter((g) => g.kind !== 'settlement'), ...houses.slice(0, MOST_HOUSES)];
}

export function buildOptions(world: World, memory: Memory): Option[] {
  const goals = likelyGoals(world);
  return [
    ...planOptions(world, memory, goals),
    ...roadOptions(world, memory),
    ...thinningOptions(world, memory),
  ];
}
