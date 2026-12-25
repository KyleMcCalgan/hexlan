// How good a supposed state is: the own value less that of the strongest other player.
import { handTotal } from '../../engine';
import { valueOf } from './value';
import { others, pointsOf, type World } from './world';
import type { Weights } from './weights';

export const WIN = 1e9;

export interface Judge {
  world: World;
  w: Weights;
  /** How much the others' value counts now. */
  harm: number;
}

export function judgeOf(world: World, w: Weights): Judge {
  const { victoryTarget } = world.view.config;
  let most = 0;
  for (const seat of others(world)) most = Math.max(most, pointsOf(world, seat));
  // From two thirds of the way on the other player counts more and more.
  const near = Math.max(0, Math.min(1, (most / victoryTarget - 0.6) / 0.3));
  return { world, w, harm: w.harm + w.harmNear * near };
}

export function score(judge: Judge, world: World): number {
  const { w, harm } = judge;
  const { seat } = world;
  if (pointsOf(world, seat) >= world.view.config.victoryTarget) return WIN;
  let theirs = -Infinity;
  for (const other of others(world)) {
    // A card to lose or to take is worth something, whatever its kind.
    const count = handTotal(
      world.hands[other] ?? { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 },
    );
    theirs = Math.max(theirs, valueOf(world, other, w) + 3 * count);
  }
  return valueOf(world, seat, w) - (Number.isFinite(theirs) ? harm * theirs : 0);
}
