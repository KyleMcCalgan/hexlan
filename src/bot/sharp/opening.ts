// The two first houses, chosen as a pair, and the two first roads.
import {
  RESOURCES,
  factsOfView,
  legalRoadEdges,
  legalSettlementVertices,
  topologyOf,
  type Action,
  type Hand,
  type VertexId,
} from '../../engine';
import { best } from '../shared';
import type { Random } from '../types';
import { cornersOf, type Corner } from './board';
import { valueOf } from './value';
import { after, others, withHand, type World } from './world';
import type { Weights } from './weights';

/** Places looked at for the first and the second house. */
const FIRST = 12;
const SECOND = 24;

/** How many kinds of land to expect: in fog each counts for as much as it is likely. */
function likelyKinds(hexes: readonly { resource: number; cards: number; chance: number }[]) {
  const missing = new Map<number, number>();
  for (const { resource, cards, chance } of hexes)
    if (cards > 0) missing.set(resource, (missing.get(resource) ?? 1) * (1 - chance));
  let kinds = 0;
  for (const none of missing.values()) kinds += 1 - none;
  return kinds;
}

function quick(world: World, vertex: VertexId): number {
  const corner = cornersOf(world.view.board).get(vertex);
  if (corner === undefined) return 0;
  const kinds = likelyKinds(corner.hexes);
  return corner.total * 36 + kinds + (corner.harbour === null ? 0 : 1);
}

const own = (world: World): VertexId[] =>
  Object.entries(world.view.pieces.buildings)
    .filter(([, b]) => b.seat === world.seat)
    .map(([v]) => v);

/** How good the own houses are together; the last one brings its starting cards. */
function worth(world: World, last: VertexId, w: Weights): number {
  const hand: Hand = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
  if (own(world).length > 1 && world.view.config.startingMode === 'standard')
    for (const { resource, chance } of cornersOf(world.view.board).get(last)?.hexes ?? []) {
      const r = RESOURCES[resource];
      if (r !== undefined) hand[r] += chance;
    }
  const all: Corner['hexes'] = [];
  let pips = 0;
  for (const v of own(world)) {
    for (const hex of cornersOf(world.view.board).get(v)?.hexes ?? []) {
      all.push(hex);
      pips += hex.cards * 36;
    }
  }
  const value = valueOf(withHand(world, world.seat, hand), world.seat, w);
  return w.openValue * value + w.openPips * pips + w.openVariety * likelyKinds(all);
}

function place(world: World, vertex: VertexId): World {
  return after(world, [{ type: 'SETUP_PLACE_SETTLEMENT', vertex }], {
    brick: 0,
    lumber: 0,
    wool: 0,
    grain: 0,
    ore: 0,
  });
}

function top(world: World, n: number): VertexId[] {
  return legalSettlementVertices(factsOfView(world.view), world.seat, true)
    .map((v) => ({ v, q: quick(world, v) }))
    .sort((a, b) => b.q - a.q)
    .slice(0, n)
    .map((x) => x.v);
}

function house(world: World, w: Weights, random: Random): VertexId | null {
  const first = own(world).length === 0;
  const spots = top(world, first ? FIRST : SECOND);
  if (spots.length === 0) return null;
  // Between the own two houses the other player takes two places when the own seat begins.
  const taken = first && world.view.seatOrder[0] === world.seat ? 2 * others(world).length : 0;
  const value = (vertex: VertexId): number => {
    const built = place(world, vertex);
    const left = top(built, SECOND);
    const [rival] = left;
    const deny = rival === undefined ? 0 : 2 * quick(built, rival);
    if (!first) return worth(built, vertex, w) - deny;
    // The others take what looks best, then the best partner that is left.
    let later = built;
    for (const gone of left.slice(0, taken)) {
      if (legalSettlementVertices(factsOfView(later.view), world.seat, true).includes(gone))
        later = place(later, gone);
    }
    // Their places must not count as own ones.
    const pieces = { ...later.view.pieces, buildings: { ...later.view.pieces.buildings } };
    for (const v of left.slice(0, taken)) {
      const b = pieces.buildings[v];
      const [other] = others(world);
      if (b !== undefined && other !== undefined) pieces.buildings[v] = { ...b, seat: other };
    }
    const contested: World = { ...built, view: { ...built.view, pieces } };
    let pair = -Infinity;
    for (const second of top(contested, 6))
      pair = Math.max(pair, worth(place(contested, second), second, w));
    return (Number.isFinite(pair) ? pair : worth(built, vertex, w)) - deny;
  };
  return best(spots, value, random);
}

export function opening(world: World, w: Weights, random: Random): Action | null {
  const step = world.view.turn.setupStep;
  if (step === null) return null;
  if (step.expecting === 'settlement') {
    const vertex = house(world, w, random);
    return vertex === null ? null : { type: 'SETUP_PLACE_SETTLEMENT', vertex };
  }
  const facts = factsOfView(world.view);
  const t = topologyOf(world.view.board);
  const corners = cornersOf(world.view.board);
  const open = new Set(legalSettlementVertices(facts, world.seat, true));
  const hand = world.hands[world.seat];
  // Towards the best place two roads away, with the whole position after the road as a second voice.
  const value = (edge: string): number => {
    const end = t.edgeVertices[edge]?.find((v) => v !== step.lastSettlement) ?? '';
    let near = 0;
    for (const v of t.vertexNeighbours[end] ?? []) {
      if (v === step.lastSettlement || !open.has(v)) continue;
      const corner = corners.get(v);
      near = Math.max(near, (corner?.total ?? 0) * 36 + (corner?.harbour === null ? 0 : 2));
    }
    if (hand === undefined) return near;
    const built = after(world, [{ type: 'SETUP_PLACE_ROAD', edge }], hand);
    return near * 3 + valueOf(built, world.seat, w);
  };
  const edge = best(legalRoadEdges(facts, world.seat, step.lastSettlement), value, random);
  return edge === null ? null : { type: 'SETUP_PLACE_ROAD', edge };
}
