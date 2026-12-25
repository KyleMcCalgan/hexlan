// Playing a development card: what it leads to, compared with keeping it.
import {
  RESOURCES,
  addHand,
  factsOfView,
  legalRoadEdges,
  type Action,
  type DevCardType,
  type EdgeId,
  type Hand,
  type Resource,
} from '../../engine';
import { goalsOf } from '../know/goals';
import type { Memory } from '../memory';
import type { Random } from '../types';
import { planOptions } from './options';
import { bestHex } from './robber';
import { score, type Judge } from './score';
import { after, others, withHand, withKnight, withRobber, type World } from './world';

export interface Play {
  action: Action;
  /** How good it is, with the price of giving the card up taken off. */
  value: number;
}

export function mayPlay(world: World, type: DevCardType): boolean {
  const { view } = world;
  return (
    !view.turn.devCardPlayedThisTurn &&
    (view.me?.devCards.some((c) => c.type === type && c.playable) ?? false)
  );
}

/** The best that can be done from a state: stop there, or go on to build. */
function reach(judge: Judge, world: World, memory: Memory): number {
  let top = score(judge, world);
  for (const option of planOptions(world, memory, goalsOf(world.view, world.seat)))
    top = Math.max(top, score(judge, option.world));
  return top;
}

export function knightPlay(judge: Judge, random: Random): Play | null {
  const { world, w } = judge;
  if (!mayPlay(world, 'knight')) return null;
  const target = bestHex(judge, random);
  if (target === null) return null;
  const moved = withRobber(withKnight(world), target.hex);
  return { action: { type: 'PLAY_KNIGHT' }, value: score(judge, moved) - w.keepKnight };
}

/** The best one or two free roads from here. */
export function freeRoads(
  judge: Judge,
  world: World,
  count: number,
): { edge: EdgeId; value: number } | null {
  let found: { edge: EdgeId; value: number } | null = null;
  const hand = world.hands[world.seat];
  if (hand === undefined) return null;
  for (const edge of legalRoadEdges(factsOfView(world.view), world.seat)) {
    const built = after(world, [{ type: 'BUILD_ROAD', edge }], hand);
    let value = score(judge, built);
    if (count > 1) value = Math.max(value, freeRoads(judge, built, count - 1)?.value ?? value);
    if (found === null || value > found.value) found = { edge, value };
  }
  return found;
}

function roadBuildingPlay(judge: Judge): Play | null {
  const { world, w } = judge;
  if (!mayPlay(world, 'road_building')) return null;
  const count = Math.min(2, world.view.seats[world.seat]?.remaining.roads ?? 0);
  const found = count > 0 ? freeRoads(judge, world, count) : null;
  return found === null
    ? null
    : { action: { type: 'PLAY_ROAD_BUILDING' }, value: found.value - w.keepCard };
}

function plentyPlay(judge: Judge, memory: Memory): Play | null {
  const { world, w } = judge;
  const hand = world.hands[world.seat];
  if (!mayPlay(world, 'year_of_plenty') || hand === undefined) return null;
  const bank = world.view.bankCounts;
  let found: Play | null = null;
  for (const [i, a] of RESOURCES.entries()) {
    for (const b of RESOURCES.slice(i)) {
      if (bank[a] < (a === b ? 2 : 1) || bank[b] < 1) continue;
      const more: Partial<Hand> = { [a]: 1 };
      more[b] = (more[b] ?? 0) + 1;
      const value = score(judge, withHand(world, world.seat, addHand(hand, more))) - w.keepCard;
      if (found === null || value > found.value)
        found = { action: { type: 'PLAY_YEAR_OF_PLENTY', take: [a, b] }, value };
    }
  }
  if (found?.action.type !== 'PLAY_YEAR_OF_PLENTY') return found;
  // Building with the cards may be better still; look at that for the pairs that fill a goal.
  const pairs = new Map<string, [Resource, Resource]>([['best', found.action.take]]);
  for (const goal of goalsOf(world.view, world.seat)) {
    const missing = RESOURCES.flatMap((r) =>
      Array<Resource>(Math.max(0, goal.cost[r] - hand[r])).fill(r),
    );
    const [a, b = a] = missing;
    if (a === undefined || b === undefined || missing.length > 2) continue;
    if (bank[a] >= (a === b ? 2 : 1) && bank[b] >= 1) pairs.set(`${a}+${b}`, [a, b]);
  }
  for (const take of pairs.values()) {
    const more: Partial<Hand> = { [take[0]]: 1 };
    more[take[1]] = (more[take[1]] ?? 0) + 1;
    const value =
      reach(judge, withHand(world, world.seat, addHand(hand, more)), memory) - w.keepCard;
    if (value > found.value) found = { action: { type: 'PLAY_YEAR_OF_PLENTY', take }, value };
  }
  return found;
}

function monopolyPlay(judge: Judge, memory: Memory): Play | null {
  const { world, w } = judge;
  const hand = world.hands[world.seat];
  if (!mayPlay(world, 'monopoly') || hand === undefined) return null;
  const counted = RESOURCES.map((resource) => {
    let next = world;
    let taken = 0;
    for (const seat of others(world)) {
      const theirs = next.hands[seat];
      if (theirs === undefined) continue;
      taken += theirs[resource];
      next = withHand(next, seat, { ...theirs, [resource]: 0 });
    }
    // Whole cards only: a guess of a fraction of a card must not pay for anything.
    const got = Math.floor(taken + 0.25);
    next = withHand(next, world.seat, { ...hand, [resource]: hand[resource] + got });
    return { resource, got, next };
  });
  let found: Play | null = null;
  for (const { resource, got, next } of counted) {
    if (got < 1) continue;
    const value = reach(judge, next, memory) - w.keepCard;
    if (found === null || value > found.value)
      found = { action: { type: 'PLAY_MONOPOLY', resource }, value };
  }
  return found;
}

/** Every card but victory points that could be played in the main phase. */
export function cardPlays(judge: Judge, memory: Memory, random: Random): Play[] {
  return [
    knightPlay(judge, random),
    roadBuildingPlay(judge),
    plentyPlay(judge, memory),
    monopolyPlay(judge, memory),
  ].filter((p): p is Play => p !== null);
}
