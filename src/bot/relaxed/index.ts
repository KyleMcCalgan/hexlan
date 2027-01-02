// The relaxed opponent: it expands. It builds what it can pay, keeps to open land and leaves the player alone.
// It remembers nothing of the other player's cards.
import {
  COSTS,
  canPay,
  legalCityVertices,
  legalSettlementVertices,
  type Action,
  type SeatId,
} from '../../engine';
import { positionOf, spotValue, type Position } from '../position';
import { best } from '../shared';
import { cardsToDiscard } from '../spending';
import type { BotPlayer, BotView, Random } from '../types';
import { mayPlay, playCard, robbed } from './cards';
import { finishing, finishMove } from './finish';
import { opening } from './opening';
import { moveRobber } from './robber';
import { freeRoad, openRoad, placeWaiting } from './roads';
import { surplusTrade, type Traded } from './trade';
import { RELAXED_WEIGHTS, type RelaxedWeights } from './weights';

export function createRelaxedBot(
  seat: SeatId,
  random: Random,
  weights: RelaxedWeights = RELAXED_WEIGHTS,
): BotPlayer {
  // Only the trades of this turn, so that none is undone.
  const traded: Traded = { turn: -1, given: new Set(), taken: new Set() };
  return {
    notice: () => undefined,
    decide: (view) => {
      if (view.turn.turnNumber !== traded.turn) {
        traded.turn = view.turn.turnNumber;
        traded.given.clear();
        traded.taken.clear();
      }
      const action = decide(view, seat, random, weights, traded);
      if (action?.type === 'BANK_TRADE') {
        traded.given.add(action.give);
        traded.taken.add(action.take);
      }
      return action;
    },
  };
}

function decide(
  view: BotView,
  seat: SeatId,
  random: Random,
  w: RelaxedWeights,
  traded: Traded,
): Action | null {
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
      return opening(p, w);
    case 'PRE_ROLL':
      return mayPlay(p, 'knight') && robbed(p) ? { type: 'PLAY_KNIGHT' } : { type: 'ROLL_DICE' };
    case 'ROBBER_MOVE':
      return moveRobber(p);
    case 'ROBBER_STEAL': {
      const target = best(turn.stealTargets, () => 0, random);
      return target === null ? null : { type: 'STEAL_FROM', seat: target };
    }
    case 'MAIN': {
      if (turn.freeRoadsLeft <= 0) return main(p, w, traded);
      const edge = freeRoad(p, w);
      return edge === null ? null : { type: 'BUILD_ROAD', edge };
    }
  }
}

function main(p: Position, w: RelaxedWeights, traded: Traded): Action {
  if (finishing(p, w)) {
    const last = finishMove(p, traded);
    if (last !== undefined)
      return last ?? playCard(p, w) ?? surplusTrade(p, w, traded) ?? { type: 'END_TURN' };
  }
  return (
    build(p) ??
    road(p, w) ??
    playCard(p, w) ??
    surplusTrade(p, w, traded) ??
    buyCard(p) ?? { type: 'END_TURN' }
  );
}

/** A house before a city. */
function build(p: Position): Action | null {
  if (canPay(p.hand, COSTS.settlement)) {
    const spots = legalSettlementVertices(p.facts, p.seat, false);
    const vertex = best(spots, (v) => spotValue(p, v), p.random);
    if (vertex !== null) return { type: 'BUILD_SETTLEMENT', vertex };
  }
  if (canPay(p.hand, COSTS.city)) {
    const vertex = best(legalCityVertices(p.facts, p.seat), (v) => spotValue(p, v), p.random);
    if (vertex !== null) return { type: 'BUILD_CITY', vertex };
  }
  return null;
}

/** Only while no place for a house is waiting. */
function road(p: Position, w: RelaxedWeights): Action | null {
  if (!canPay(p.hand, COSTS.road) || placeWaiting(p)) return null;
  const edge = openRoad(p, w);
  return edge === null ? null : { type: 'BUILD_ROAD', edge };
}

function buyCard(p: Position): Action | null {
  return canPay(p.hand, COSTS.devCard) && p.view.devDeckCount > 0 ? { type: 'BUY_DEV_CARD' } : null;
}
