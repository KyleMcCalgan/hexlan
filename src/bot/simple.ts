import {
  COSTS,
  canPay,
  legalCityVertices,
  legalRoadEdges,
  legalRobberHexes,
  legalSettlementVertices,
  topologyOf,
  type Action,
  type HexId,
  type SeatId,
} from '../engine';
import { positionOf, roadTowardsSpot, spotValue, type Position } from './position';
import { best, pips } from './shared';
import { cardsToDiscard, completingTrade, monopoly, yearOfPlenty } from './spending';
import type { BotPlayer, BotView, Random } from './types';

/**
 * The measuring stick of the simulation and the tests: it builds the best thing it can pay. It does not plan, and it
 * remembers nothing.
 */
export function createSimpleBot(seat: SeatId, random: Random): BotPlayer {
  return {
    notice: () => undefined,
    decide: (view) => decide(view, seat, random),
  };
}

function decide(view: BotView, seat: SeatId, random: Random): Action | null {
  const { turn, me } = view;
  if (me === undefined || turn.phase === 'GAME_OVER') return null;
  if (turn.phase === 'DISCARD') {
    const owed = turn.discardsOwed[seat] ?? 0;
    return owed === 0 ? null : { type: 'DISCARD', cards: cardsToDiscard(me.hand, owed, random) };
  }
  if (turn.activeSeat !== seat) return null;
  const p = positionOf(view, seat, me.hand, random);
  switch (turn.phase) {
    // Only the expansions ask anything, and this player does not know them.
    case 'DECIDE':
      return null;
    case 'SETUP':
      return opening(p);
    case 'PRE_ROLL':
      return knight(p) ?? { type: 'ROLL_DICE' };
    case 'ROBBER_MOVE': {
      const hex = best(legalRobberHexes(p.facts, seat), (h) => robberValue(p, h), random);
      return hex === null ? null : { type: 'MOVE_ROBBER', hex };
    }
    case 'ROBBER_STEAL': {
      const target = best(turn.stealTargets, (s) => view.seats[s]?.handCount ?? 0, random);
      return target === null ? null : { type: 'STEAL_FROM', seat: target };
    }
    case 'MAIN':
      return turn.freeRoadsLeft > 0 ? freeRoad(p) : main(p);
  }
}

function opening(p: Position): Action | null {
  const step = p.view.turn.setupStep;
  if (step === null) return null;
  if (step.expecting === 'settlement') {
    const spots = legalSettlementVertices(p.facts, p.seat, true);
    const vertex = best(spots, (v) => spotValue(p, v), p.random);
    return vertex === null ? null : { type: 'SETUP_PLACE_SETTLEMENT', vertex };
  }
  const t = topologyOf(p.view.board);
  // Towards the best free place two roads away.
  const value = (edge: string) => {
    const end = t.edgeVertices[edge]?.find((v) => v !== step.lastSettlement) ?? '';
    const beyond = (t.vertexNeighbours[end] ?? []).filter(
      (v) =>
        v !== step.lastSettlement && legalSettlementVertices(p.facts, p.seat, true).includes(v),
    );
    return Math.max(0, ...beyond.map((v) => spotValue(p, v)));
  };
  const edge = best(legalRoadEdges(p.facts, p.seat, step.lastSettlement), value, p.random);
  return edge === null ? null : { type: 'SETUP_PLACE_ROAD', edge };
}

function freeRoad(p: Position): Action | null {
  const edge = roadTowardsSpot(p) ?? best(legalRoadEdges(p.facts, p.seat), () => 0, p.random);
  return edge === null ? null : { type: 'BUILD_ROAD', edge };
}

function main(p: Position): Action {
  return build(p) ?? playCard(p) ?? completingTrade(p) ?? spendRest(p) ?? { type: 'END_TURN' };
}

/** A city before a house. */
function build(p: Position): Action | null {
  if (canPay(p.hand, COSTS.city)) {
    const vertex = best(legalCityVertices(p.facts, p.seat), (v) => spotValue(p, v), p.random);
    if (vertex !== null) return { type: 'BUILD_CITY', vertex };
  }
  if (canPay(p.hand, COSTS.settlement)) {
    const spots = legalSettlementVertices(p.facts, p.seat, false);
    const vertex = best(spots, (v) => spotValue(p, v), p.random);
    if (vertex !== null) return { type: 'BUILD_SETTLEMENT', vertex };
  }
  return null;
}

/** A road only towards a place for a house, and none while a place is waiting; then a development card. */
function spendRest(p: Position): Action | null {
  if (canPay(p.hand, COSTS.road) && legalSettlementVertices(p.facts, p.seat, false).length === 0) {
    const edge = roadTowardsSpot(p);
    if (edge !== null) return { type: 'BUILD_ROAD', edge };
  }
  if (canPay(p.hand, COSTS.devCard) && p.view.devDeckCount > 0) return { type: 'BUY_DEV_CARD' };
  return null;
}

function mayPlay(p: Position, type: string): boolean {
  return (
    !p.view.turn.devCardPlayedThisTurn &&
    (p.view.me?.devCards.some((c) => c.type === type && c.playable) ?? false)
  );
}

/** When the robber is on an own tile, or while somebody else holds or nobody holds the army. */
function knight(p: Position): Action | null {
  if (!mayPlay(p, 'knight')) return null;
  const corners = topologyOf(p.view.board).hexVertices[p.view.robberHex ?? ''] ?? [];
  const robbed = corners.some((v) => p.view.pieces.buildings[v]?.seat === p.seat);
  return robbed || p.view.awards.largestArmy.holder !== p.seat ? { type: 'PLAY_KNIGHT' } : null;
}

function playCard(p: Position): Action | null {
  const army = knight(p);
  if (army !== null) return army;
  if (mayPlay(p, 'road_building') && roadTowardsSpot(p) !== null)
    return { type: 'PLAY_ROAD_BUILDING' };
  const plenty = mayPlay(p, 'year_of_plenty') ? yearOfPlenty(p) : null;
  if (plenty !== null) return plenty;
  return mayPlay(p, 'monopoly') ? monopoly(p) : null;
}

/** The other player's best tile, and never an own one if it can be helped. */
function robberValue(p: Position, hex: HexId): number {
  const worth = pips(p.view.board.hexes[hex]?.token);
  return (topologyOf(p.view.board).hexVertices[hex] ?? []).reduce((sum, v) => {
    const b = p.view.pieces.buildings[v];
    if (b === undefined) return sum;
    const size = b.kind === 'city' ? 2 : 1;
    return sum + worth * size * (b.seat === p.seat ? -3 : 1);
  }, 0);
}
