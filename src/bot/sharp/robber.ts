// The robber, whom to rob and which cards to give up.
import {
  RESOURCES,
  legalRobberHexes,
  factsOfView,
  topologyOf,
  type Action,
  type Bundle,
  type HexId,
} from '../../engine';
import { best } from '../shared';
import type { Random } from '../types';
import { score, type Judge } from './score';
import { others, withHand, withRobber, type World } from './world';

/** The state after the robber moved there: the others' income less, the own perhaps free again. */
function hexValue(judge: Judge, hex: HexId): number {
  const moved = withRobber(judge.world, hex);
  let value = score(judge, moved);
  const t = topologyOf(moved.view.board);
  const here = new Set((t.hexVertices[hex] ?? []).map((v) => moved.view.pieces.buildings[v]?.seat));
  // A card to steal is worth something in itself.
  for (const seat of others(moved))
    if (here.has(seat) && (moved.view.seats[seat]?.handCount ?? 0) > 0) value += 15;
  return value;
}

/** The hexes worth looking at: never an own one if it can be helped. */
function targets(world: World): HexId[] {
  const { view, seat } = world;
  const t = topologyOf(view.board);
  const all = legalRobberHexes(factsOfView(view), seat);
  const clean = all.filter((h) =>
    (t.hexVertices[h] ?? []).every((v) => view.pieces.buildings[v]?.seat !== seat),
  );
  return clean.length > 0 ? clean : all;
}

export function bestHex(judge: Judge, random: Random): { hex: HexId; value: number } | null {
  let found: { hex: HexId; value: number } | null = null;
  for (const hex of targets(judge.world)) {
    const value = hexValue(judge, hex) + random() * 1e-6;
    if (found === null || value > found.value) found = { hex, value };
  }
  return found;
}

export function moveRobber(judge: Judge, random: Random): Action | null {
  const found = bestHex(judge, random);
  return found === null ? null : { type: 'MOVE_ROBBER', hex: found.hex };
}

export function steal(world: World, random: Random): Action | null {
  const { view } = world;
  const target = best(view.turn.stealTargets, (s) => view.seats[s]?.handCount ?? 0, random);
  return target === null ? null : { type: 'STEAL_FROM', seat: target };
}

/** One card after the other: the one that is missed least. */
export function discard(judge: Judge, owed: number, random: Random): Action {
  const { world } = judge;
  const hand = {
    ...(world.hands[world.seat] ?? { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 }),
  };
  const cards: Bundle = {};
  for (let n = 0; n < owed; n += 1) {
    const held = RESOURCES.filter((r) => hand[r] > 0);
    const give = best(
      held,
      (r) => score(judge, withHand(world, world.seat, { ...hand, [r]: hand[r] - 1 })),
      random,
    );
    if (give === null) break;
    hand[give] -= 1;
    cards[give] = (cards[give] ?? 0) + 1;
  }
  return { type: 'DISCARD', cards };
}
