import { produce } from 'immer';
import { applyAction } from '../apply';
import { topologyOf } from '../board/topology';
import { handCards, handTotal } from '../hand';
import { RESOURCES, type Resource, type SeatId } from '../ids';
import {
  bankRate,
  factsOf,
  legalCityVertices,
  legalRoadEdges,
  legalRobberHexes,
  legalSettlementVertices,
} from '../placement';
import { robberHomes } from '../duel/places';
import { isDuel } from '../duel/seats';
import { openQuestions } from '../flow';
import { answersTo } from '../legal';
import { legalPirateHexes, legalShipEdges, movableShips, shipTargets } from '../seas/ships';
import type { Rng } from '../rng';
import type { Action } from '../schemas';
import { seatOf } from '../seats';
import type { GameState } from '../types';
import { defined } from '../util';

export interface Move {
  seat: SeatId;
  action: Action;
}

const pick = <T>(rng: Rng, items: readonly T[]): T | undefined => items[rng.int(items.length)];

/**
 * A random player for property tests: mostly plausible moves, sometimes silly ones. It does not
 * consult the engine's legality, so it also feeds the engine rejections.
 */
export function randomMove(state: GameState, rng: Rng): Move {
  const t = state.turn;
  const seat = t.activeSeat;
  const me = seatOf(state, seat);
  const others = state.seatOrder.filter((s) => s !== seat);

  if (t.phase === 'SETUP' && t.setupStep !== null) {
    if (t.setupStep.expecting === 'settlement') {
      const v = pick(rng, legalSettlementVertices(state, seat, true));
      return { seat, action: { type: 'SETUP_PLACE_SETTLEMENT', vertex: defined(v) } };
    }
    const ships = legalShipEdges(factsOf(state), seat, t.setupStep.lastSettlement);
    const ship = ships.length > 0 && rng.int(2) === 0 ? pick(rng, ships) : undefined;
    if (ship !== undefined) return { seat, action: { type: 'SETUP_PLACE_SHIP', edge: ship } };
    const e = pick(rng, legalRoadEdges(state, seat, t.setupStep.lastSettlement));
    return { seat, action: { type: 'SETUP_PLACE_ROAD', edge: defined(e) } };
  }
  if (t.phase === 'DECIDE') {
    const q = defined(pick(rng, openQuestions(state)));
    const answers = answersTo(state, q, (cards) => rng.shuffle(cards));
    return { seat: q.seat, action: defined(pick(rng, answers)) };
  }
  if (t.phase === 'DISCARD') {
    const owing = Object.keys(t.discardsOwed) as SeatId[];
    const who = defined(pick(rng, owing));
    const owed = t.discardsOwed[who] ?? 0;
    const cards = rng.shuffle(handCards(seatOf(state, who).hand)).slice(0, owed);
    const bundle: Partial<Record<Resource, number>> = {};
    for (const c of cards) bundle[c] = (bundle[c] ?? 0) + 1;
    return { seat: who, action: { type: 'DISCARD', cards: bundle } };
  }
  if (t.phase === 'ROBBER_MOVE') {
    const waters = legalPirateHexes(factsOf(state), seat);
    if (waters.length > 0 && rng.int(2) === 0)
      return { seat, action: { type: 'MOVE_PIRATE', hex: pick(rng, waters) ?? null } };
    const hex =
      pick(rng, legalRobberHexes(state, seat)) ?? defined(topologyOf(state.board).hexes[0]);
    return { seat, action: { type: 'MOVE_ROBBER', hex } };
  }
  if (t.phase === 'ROBBER_STEAL') {
    return { seat, action: { type: 'STEAL_FROM', seat: defined(pick(rng, t.stealTargets)) } };
  }
  if (isDuel(state) && (t.phase === 'PRE_ROLL' || t.phase === 'MAIN') && rng.int(6) === 0) {
    const home = pick(rng, robberHomes(factsOf(state))) ?? null;
    const action = pick<Action>(rng, [
      { type: 'TOKEN_TRADE' },
      { type: 'TOKEN_ROBBER', hex: home },
      { type: 'RETIRE_KNIGHT' },
    ]);
    return { seat, action: defined(action) };
  }
  if (t.phase === 'PRE_ROLL') {
    return { seat, action: rng.int(8) === 0 ? { type: 'PLAY_KNIGHT' } : { type: 'ROLL_DICE' } };
  }

  // MAIN: answer an open trade first, now and then.
  const trade = state.pendingTrade;
  if (trade !== null && rng.int(2) === 0) {
    const open = trade.to.filter((s) => trade.responses[s] === undefined);
    const responder = pick(rng, open);
    if (responder !== undefined) {
      return {
        seat: responder,
        action: { type: 'RESPOND_TRADE', tradeId: trade.id, accept: rng.int(3) > 0 },
      };
    }
    const accepted = trade.to.filter((s) => trade.responses[s] === 'accept');
    const partner = pick(rng, accepted);
    if (partner !== undefined) {
      return { seat, action: { type: 'CONFIRM_TRADE', tradeId: trade.id, with: partner } };
    }
    return { seat, action: { type: 'CANCEL_TRADE', tradeId: trade.id } };
  }
  const choices: Action[] = [];
  const road = pick(rng, legalRoadEdges(state, seat));
  if (road !== undefined) choices.push({ type: 'BUILD_ROAD', edge: road });
  if (state.config.seas !== undefined) {
    const facts = factsOf(state);
    const ship = pick(rng, legalShipEdges(facts, seat));
    if (ship !== undefined) choices.push({ type: 'BUILD_SHIP', edge: ship });
    const from = pick(rng, movableShips(facts, seat));
    const to = from === undefined ? undefined : pick(rng, shipTargets(facts, seat, from));
    if (from !== undefined && to !== undefined) choices.push({ type: 'MOVE_SHIP', from, to });
  }
  if (t.freeRoadsLeft === 0) {
    const sv = pick(rng, legalSettlementVertices(state, seat, false));
    if (sv !== undefined) choices.push({ type: 'BUILD_SETTLEMENT', vertex: sv });
    const cv = pick(rng, legalCityVertices(state, seat));
    if (cv !== undefined) choices.push({ type: 'BUILD_CITY', vertex: cv });
  }
  const give = pick(rng, RESOURCES);
  const take = pick(rng, RESOURCES);
  if (give !== undefined && take !== undefined) {
    choices.push({
      type: 'BANK_TRADE',
      give,
      giveCount: rng.int(6) === 0 ? 2 : bankRate(state, seat, give),
      take,
    });
  }
  choices.push(
    { type: 'BUY_DEV_CARD' },
    { type: 'PLAY_KNIGHT' },
    { type: 'PLAY_ROAD_BUILDING' },
    { type: 'PLAY_MONOPOLY', resource: defined(pick(rng, RESOURCES)) },
    {
      type: 'PLAY_YEAR_OF_PLENTY',
      take: [defined(pick(rng, RESOURCES)), defined(pick(rng, RESOURCES))],
    },
  );
  const mine = RESOURCES.filter((r) => me.hand[r] > 0);
  const giveR = pick(rng, mine);
  const wantR = pick(
    rng,
    RESOURCES.filter((r) => r !== giveR),
  );
  if (giveR !== undefined && wantR !== undefined && others.length > 0) {
    choices.push({
      type: 'PROPOSE_TRADE',
      give: { [giveR]: 1 },
      want: { [wantR]: 1 },
      to: others.slice(0, 1 + rng.int(others.length)),
    });
  }
  // Progress matters: ending the turn is the fallback, taken more often the less there is to do.
  if (rng.int(4) === 0 || choices.length < 6) choices.push({ type: 'END_TURN' });
  const action = defined(pick(rng, choices));
  return { seat: rng.int(20) === 0 ? defined(pick(rng, state.seatOrder)) : seat, action };
}

/** Test-level boost: gives the active seat some cards (keeping 19 of each overall). */
export function boost(state: GameState, rng: Rng): GameState {
  const seat = seatOf(state, state.turn.activeSeat);
  if (handTotal(seat.hand) > 10) return state;
  return produce(state, (next) => {
    const target = seatOf(next, state.turn.activeSeat);
    for (let i = 0; i < 6; i += 1) {
      const r = defined(pick(rng, RESOURCES));
      if (next.bank[r] > 0) {
        next.bank[r] -= 1;
        target.hand[r] += 1;
      }
    }
  });
}

export { applyAction };
