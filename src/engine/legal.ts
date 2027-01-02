import { applyAction } from './apply';
import { COSTS, canPay, handCards } from './hand';
import {
  RESOURCES,
  type DevCardType,
  type EdgeId,
  type HexId,
  type Resource,
  type SeatId,
  type VertexId,
} from './ids';
import {
  bankRate,
  factsOf,
  legalCityVertices,
  legalRoadEdges,
  legalRobberHexes,
  legalSettlementVertices,
} from './placement';
import { neutralPlaces, robberHomes } from './duel/places';
import { isDuel } from './duel/seats';
import { openQuestions, type Question } from './flow';
import { legalPirateHexes, legalShipEdges, movableShips, shipTargets } from './seas/ships';
import { ACTION_TYPES, type Action, type ActionType } from './schemas';
import { seatOf } from './seats';
import type { GameState } from './types';

/** What a seat can do right now: for UI hints and bots. Built on the same predicates as applyAction. */
export interface LegalActions {
  /** Action types for which at least one concrete action would be accepted. */
  actions: ActionType[];
  settlementVertices: VertexId[];
  cityVertices: VertexId[];
  roadEdges: EdgeId[];
  shipEdges: EdgeId[];
  movableShips: EdgeId[];
  pirateHexes: (HexId | null)[];
  questions: Question[];
  robberHexes: HexId[];
  stealTargets: SeatId[];
  bankRates: Record<Resource, number>;
  discardOwed: number;
  playableDevCards: DevCardType[];
}

export function getLegalActions(state: GameState, seat: SeatId): LegalActions {
  const me = state.seats[seat];
  const empty: LegalActions = {
    actions: [],
    settlementVertices: [],
    cityVertices: [],
    roadEdges: [],
    shipEdges: [],
    movableShips: [],
    pirateHexes: [],
    questions: [],
    robberHexes: [],
    stealTargets: [],
    bankRates: { brick: 4, lumber: 4, wool: 4, grain: 4, ore: 4 },
    discardOwed: 0,
    playableDevCards: [],
  };
  if (me === undefined || state.turn.phase === 'GAME_OVER') return empty;
  const t = state.turn;
  const active = t.activeSeat === seat;
  const step = t.setupStep;

  const out: LegalActions = { ...empty };
  const facts = factsOf(state);
  out.questions = openQuestions(state).filter((q) => q.seat === seat);
  out.bankRates = Object.fromEntries(RESOURCES.map((r) => [r, bankRate(state, seat, r)])) as Record<
    Resource,
    number
  >;
  out.discardOwed = t.discardsOwed[seat] ?? 0;
  if (active && t.phase === 'SETUP' && step !== null) {
    if (step.expecting === 'settlement')
      out.settlementVertices = legalSettlementVertices(state, seat, true);
    else {
      out.roadEdges = legalRoadEdges(state, seat, step.lastSettlement);
      out.shipEdges = legalShipEdges(facts, seat, step.lastSettlement);
    }
  }
  if (active && t.phase === 'MAIN') {
    if (t.freeRoadsLeft > 0 || canPay(me.hand, COSTS.road))
      out.roadEdges = legalRoadEdges(state, seat);
    if (t.freeRoadsLeft > 0 || canPay(me.hand, COSTS.ship))
      out.shipEdges = legalShipEdges(facts, seat);
    if (t.freeRoadsLeft === 0) {
      out.movableShips = movableShips(facts, seat);
      if (canPay(me.hand, COSTS.settlement))
        out.settlementVertices = legalSettlementVertices(state, seat, false);
      if (canPay(me.hand, COSTS.city)) out.cityVertices = legalCityVertices(state, seat);
    }
  }
  if (active && t.phase === 'ROBBER_MOVE') {
    out.robberHexes = legalRobberHexes(state, seat);
    out.pirateHexes = legalPirateHexes(facts, seat);
  }
  if (active && t.phase === 'ROBBER_STEAL') out.stealTargets = [...t.stealTargets];

  const tries = candidates(state, seat, out);
  const ok = new Set<ActionType>();
  for (const action of tries) {
    if (ok.has(action.type)) continue;
    if (applyAction(state, action, seat).ok) ok.add(action.type);
  }
  out.actions = ACTION_TYPES.filter((a) => ok.has(a));
  out.playableDevCards = (
    ['knight', 'road_building', 'year_of_plenty', 'monopoly'] as const
  ).filter((c) => ok.has(devAction(c)));
  return out;
}

function devAction(card: Exclude<DevCardType, 'victory_point'>): ActionType {
  switch (card) {
    case 'knight':
      return 'PLAY_KNIGHT';
    case 'road_building':
      return 'PLAY_ROAD_BUILDING';
    case 'year_of_plenty':
      return 'PLAY_YEAR_OF_PLENTY';
    case 'monopoly':
      return 'PLAY_MONOPOLY';
  }
}

/** The first answer the rules allow, for hints, tests and players whose time is up. */
export function anyAnswer(state: GameState, question: Question): Action {
  const [first] = answersTo(state, question, (cards) => cards);
  return first ?? { type: 'GIVE_BACK', cards: {} };
}

/** Answers the rules allow: every place, or the first cards after `mix` has put them in some order. */
export function answersTo(
  state: GameState,
  question: Question,
  mix: (cards: Resource[]) => Resource[],
): Action[] {
  if (question.kind === 'neutral')
    return neutralPlaces(factsOf(state), question.piece).map((place) => ({
      type: 'PLACE_NEUTRAL',
      ...place,
    }));
  const gold = question.kind === 'gold';
  const cards: Partial<Record<Resource, number>> = {};
  const from = gold ? state.bank : seatOf(state, question.seat).hand;
  for (const r of mix(handCards(from)).slice(0, question.count)) cards[r] = (cards[r] ?? 0) + 1;
  return [{ type: gold ? 'CHOOSE_GOLD' : 'GIVE_BACK', cards }];
}

/** One concrete candidate per action shape; the engine itself decides which are legal. */
function candidates(state: GameState, seat: SeatId, legal: LegalActions): Action[] {
  const me = seatOf(state, seat);
  const list: Action[] = [];
  const v = legal.settlementVertices[0];
  const e = legal.roadEdges[0];
  if (v !== undefined) {
    list.push(
      { type: 'SETUP_PLACE_SETTLEMENT', vertex: v },
      { type: 'BUILD_SETTLEMENT', vertex: v },
    );
  }
  if (e !== undefined)
    list.push({ type: 'SETUP_PLACE_ROAD', edge: e }, { type: 'BUILD_ROAD', edge: e });
  const c = legal.cityVertices[0];
  if (c !== undefined) list.push({ type: 'BUILD_CITY', vertex: c });
  const h = legal.robberHexes[0];
  if (h !== undefined) list.push({ type: 'MOVE_ROBBER', hex: h });
  const ship = legal.shipEdges[0];
  if (ship !== undefined)
    list.push({ type: 'SETUP_PLACE_SHIP', edge: ship }, { type: 'BUILD_SHIP', edge: ship });
  const from = legal.movableShips[0];
  const to = from === undefined ? undefined : shipTargets(factsOf(state), seat, from)[0];
  if (from !== undefined && to !== undefined) list.push({ type: 'MOVE_SHIP', from, to });
  const p = legal.pirateHexes[0];
  if (p !== undefined) list.push({ type: 'MOVE_PIRATE', hex: p });
  for (const q of legal.questions) list.push(anyAnswer(state, q));
  if (isDuel(state)) {
    list.push({ type: 'TOKEN_TRADE' }, { type: 'RETIRE_KNIGHT' });
    for (const hex of robberHomes(factsOf(state))) list.push({ type: 'TOKEN_ROBBER', hex });
  }
  const s = legal.stealTargets[0];
  if (s !== undefined) list.push({ type: 'STEAL_FROM', seat: s });
  list.push(
    { type: 'ROLL_DICE' },
    { type: 'BUY_DEV_CARD' },
    { type: 'PLAY_KNIGHT' },
    { type: 'PLAY_ROAD_BUILDING' },
    { type: 'END_TURN' },
  );
  for (const a of RESOURCES) {
    list.push({ type: 'PLAY_MONOPOLY', resource: a });
    for (const b of RESOURCES) list.push({ type: 'PLAY_YEAR_OF_PLENTY', take: [a, b] });
    for (const g of RESOURCES) {
      if (g !== a) {
        list.push({ type: 'BANK_TRADE', give: g, giveCount: legal.bankRates[g], take: a });
      }
    }
  }
  if (legal.discardOwed > 0) {
    const cards = handCards(me.hand).slice(0, legal.discardOwed);
    const bundle: Partial<Record<Resource, number>> = {};
    for (const r of cards) bundle[r] = (bundle[r] ?? 0) + 1;
    list.push({ type: 'DISCARD', cards: bundle });
  }
  const give = RESOURCES.find((r) => me.hand[r] > 0);
  const want = RESOURCES.find((r) => r !== give);
  const others = state.seatOrder.filter((id) => id !== seat);
  if (give !== undefined && want !== undefined && others.length > 0) {
    list.push({ type: 'PROPOSE_TRADE', give: { [give]: 1 }, want: { [want]: 1 }, to: others });
  }
  const trade = state.pendingTrade;
  if (trade !== null) {
    list.push(
      { type: 'RESPOND_TRADE', tradeId: trade.id, accept: true },
      { type: 'CANCEL_TRADE', tradeId: trade.id },
    );
    for (const who of trade.to) list.push({ type: 'CONFIRM_TRADE', tradeId: trade.id, with: who });
  }
  return list;
}
