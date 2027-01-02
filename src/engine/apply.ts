import { produce, type Draft } from 'immer';
import { topologyOf } from './board/topology';
import { bundleOf, handFrom, pay, requireActive, requireMain, type Ctx } from './context';
import {
  endDuelTurn,
  giveBack,
  oweNeutral,
  placeNeutral,
  retireKnight,
  settledForTokens,
  tokenRobber,
  tokenTrade,
} from './duel/actions';
import { isDuel } from './duel/seats';
import { insertSteps, runFlow } from './flow';
import { foggedHexes } from './fog';
import { COSTS, addHand, canPay, emptyHand, handCards, handTotal, subHand } from './hand';
import {
  RESOURCES,
  TERRAIN_RESOURCE,
  type DevCardType,
  type Hand,
  type Resource,
  type SeatId,
} from './ids';
import {
  bankRate,
  cityIssue,
  factsOf,
  legalRobberHexes,
  legalRoadEdges,
  roadIssue,
  settlementIssue,
  stealVictims,
} from './placement';
import { Rejection, fail, type RejectReason } from './reject';
import { defined } from './util';
import { Rng } from './rng';
import { actionSchema, type Action, type Bundle, type GameEvent } from './schemas';
import { hiddenVpCards, publicVp, resolveLongestRoad, totalVp } from './scoring';
import {
  buildShip,
  chooseGold,
  endShips,
  goldSteps,
  landed,
  launchShip,
  moveShip,
  requirePirate,
} from './seas/actions';
import { legalPirateHexes, legalShipEdges, pirateVictims } from './seas/ships';
import { seatOf } from './seats';
import type { DevCardEntry, GameState, TradeOffer } from './types';

export type ApplyResult =
  { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: RejectReason };

/**
 * The only way state changes. Pure and deterministic: the same (state, action, actor) always gives
 * the same result. A rejected action returns no state, so nothing half-applied can be adopted.
 */
export function applyAction(state: GameState, action: unknown, actor: SeatId): ApplyResult {
  const parsed = actionSchema.safeParse(action);
  if (!parsed.success) return { ok: false, error: 'MALFORMED' };
  const events: GameEvent[] = [];
  const version = state.stateVersion + 1;
  try {
    const next = produce(state, (s) => {
      const ctx: Ctx = {
        s,
        actor,
        rng: new Rng(s.rng.s),
        emit: (event) => {
          events.push({ ...event, version });
        },
        goOn: () => {
          runFlow(ctx);
        },
      };
      dispatch(ctx, parsed.data);
      s.rng.s = ctx.rng.state();
      s.stateVersion = version;
    });
    return { ok: true, state: next, events };
  } catch (error) {
    if (error instanceof Rejection) return { ok: false, error: error.reason };
    throw error;
  }
}

// --- dispatch ---------------------------------------------------------------------------------

function dispatch(ctx: Ctx, action: Action): void {
  const { s, actor } = ctx;
  if (s.seats[actor] === undefined) fail('UNKNOWN_SEAT');
  if (s.turn.phase === 'GAME_OVER') fail('GAME_OVER');
  if (s.turn.phase === 'DISCARD' && action.type !== 'DISCARD' && action.type !== 'RESPOND_TRADE') {
    if (actor === s.turn.activeSeat) fail('MUST_DISCARD');
    fail('NOT_YOUR_TURN');
  }
  switch (action.type) {
    case 'SETUP_PLACE_SETTLEMENT':
      setupSettlement(ctx, action.vertex);
      return;
    case 'SETUP_PLACE_ROAD':
      setupWay(ctx, action.edge, 'road');
      return;
    case 'ROLL_DICE':
      rollDice(ctx);
      return;
    case 'DISCARD':
      discard(ctx, handFrom(action.cards));
      return;
    case 'MOVE_ROBBER':
      moveRobber(ctx, action.hex);
      return;
    case 'STEAL_FROM':
      stealFrom(ctx, action.seat);
      return;
    case 'BUILD_ROAD':
      buildRoad(ctx, action.edge);
      return;
    case 'BUILD_SETTLEMENT':
      buildSettlement(ctx, action.vertex);
      return;
    case 'BUILD_CITY':
      buildCity(ctx, action.vertex);
      return;
    case 'BUY_DEV_CARD':
      buyDevCard(ctx);
      return;
    case 'PLAY_KNIGHT':
      playKnight(ctx);
      return;
    case 'PLAY_ROAD_BUILDING':
      playRoadBuilding(ctx);
      return;
    case 'PLAY_YEAR_OF_PLENTY':
      playYearOfPlenty(ctx, action.take);
      return;
    case 'PLAY_MONOPOLY':
      playMonopoly(ctx, action.resource);
      return;
    case 'BANK_TRADE':
      bankTrade(ctx, action.give, action.giveCount, action.take);
      return;
    case 'PROPOSE_TRADE':
      proposeTrade(ctx, handFrom(action.give), handFrom(action.want), action.to);
      return;
    case 'RESPOND_TRADE':
      respondTrade(ctx, action.tradeId, action.accept);
      return;
    case 'CONFIRM_TRADE':
      confirmTrade(ctx, action.tradeId, action.with);
      return;
    case 'CANCEL_TRADE':
      cancelTrade(ctx, action.tradeId);
      return;
    case 'END_TURN':
      endTurn(ctx);
      return;
    case 'SETUP_PLACE_SHIP':
      setupWay(ctx, action.edge, 'ship');
      return;
    case 'BUILD_SHIP':
      buildShip(ctx, action.edge);
      if (s.turn.freeRoadsLeft > 0 && !canLayWay(ctx)) s.turn.freeRoadsLeft = 0;
      updateLongestRoad(ctx);
      finishAction(ctx);
      return;
    case 'MOVE_SHIP':
      moveShip(ctx, action.from, action.to);
      updateLongestRoad(ctx);
      finishAction(ctx);
      return;
    case 'MOVE_PIRATE':
      movePirate(ctx, action.hex);
      return;
    case 'CHOOSE_GOLD':
      chooseGold(ctx, action.cards);
      return;
    case 'PLACE_NEUTRAL':
      found(ctx, () => {
        placeNeutral(ctx, action.owner, action.at);
      });
      if (s.turn.freeRoadsLeft > 0 && !canLayWay(ctx)) s.turn.freeRoadsLeft = 0;
      updateLongestRoad(ctx);
      finishAction(ctx);
      return;
    case 'TOKEN_TRADE':
      tokenTrade(ctx);
      finishAction(ctx);
      return;
    case 'GIVE_BACK':
      giveBack(ctx, action.cards);
      finishAction(ctx);
      return;
    case 'TOKEN_ROBBER':
      tokenRobber(ctx, action.hex);
      return;
    case 'RETIRE_KNIGHT':
      retireKnight(ctx);
      return;
  }
}

// --- setup ------------------------------------------------------------------------------------

function setupActiveSeat(ctx: Ctx, round: 1 | 2, index: number): SeatId {
  const order = ctx.s.seatOrder;
  const at = round === 1 ? index : order.length - 1 - index;
  return order[at] ?? order[0] ?? ctx.actor;
}

/** Places a piece and tells which tiles it brought out of the fog. */
function found(ctx: Ctx, place: () => void): void {
  const { s } = ctx;
  const before = foggedHexes(s);
  place();
  if (before.length === 0) return;
  const still = new Set(foggedHexes(s));
  const tiles = before.flatMap((hex) => {
    const cell = s.board.hexes[hex];
    return still.has(hex) || cell === undefined
      ? []
      : [{ hex, terrain: cell.terrain, token: cell.token }];
  });
  if (tiles.length > 0) ctx.emit({ type: 'TILES_FOUND', seat: ctx.actor, tiles });
}

function setupSettlement(ctx: Ctx, vertex: string): void {
  const { s } = ctx;
  const step = s.turn.setupStep;
  if (s.turn.phase !== 'SETUP' || step?.expecting !== 'settlement') fail('WRONG_PHASE');
  requireActive(ctx);
  const issue = settlementIssue(s, ctx.actor, vertex, true);
  if (issue !== null) fail(issue);
  const seat = seatOf(s, ctx.actor);
  found(ctx, () => {
    s.pieces.buildings[vertex] = { seat: ctx.actor, kind: 'settlement' };
    seat.remaining.settlements -= 1;
    step.expecting = 'road';
    step.lastSettlement = vertex;
    ctx.emit({ type: 'SETUP_PLACED', seat: ctx.actor, piece: 'settlement', at: vertex });
  });
  settledForTokens(ctx, vertex);
  if (step.round === 2 && s.config.startingMode === 'standard') {
    const gained = emptyHand();
    let gold = 0;
    for (const h of topologyOf(s.board).vertexHexes[vertex] ?? []) {
      const terrain = s.board.hexes[h]?.terrain ?? 'desert';
      if (terrain === 'gold') gold += 1;
      const res = TERRAIN_RESOURCE[terrain];
      if (res !== null && s.bank[res] > 0) {
        gained[res] += 1;
        s.bank[res] -= 1;
      }
    }
    seat.hand = addHand(seat.hand, gained);
    ctx.emit({ type: 'STARTING_RESOURCES', seat: ctx.actor, gained: bundleOf(gained) });
    payGold(ctx, { [ctx.actor]: gold }, 'SETUP');
  }
}

/** The road or, with the Seas rules, the ship that goes with a settlement of the opening. */
function setupWay(ctx: Ctx, edge: string, piece: 'road' | 'ship'): void {
  const { s } = ctx;
  const step = s.turn.setupStep;
  if (s.turn.phase !== 'SETUP' || step?.expecting !== 'road') fail('WRONG_PHASE');
  requireActive(ctx);
  const issue = piece === 'road' ? roadIssue(s, ctx.actor, edge, step.lastSettlement) : null;
  if (issue !== null) fail(issue);
  found(ctx, () => {
    if (piece === 'ship') launchShip(ctx, edge, step.lastSettlement);
    else {
      s.pieces.roads[edge] = ctx.actor;
      seatOf(s, ctx.actor).remaining.roads -= 1;
    }
    ctx.emit({ type: 'SETUP_PLACED', seat: ctx.actor, piece, at: edge });
  });
  updateLongestRoad(ctx);

  const n = s.seatOrder.length;
  step.expecting = 'settlement';
  step.lastSettlement = null;
  if (step.index + 1 < n) {
    step.index += 1;
  } else if (step.round === 1) {
    step.round = 2;
    step.index = 0;
  } else {
    s.turn.setupStep = null;
    s.turn.phase = 'PRE_ROLL';
    s.turn.turnNumber = 1;
    s.turn.activeSeat = s.seatOrder[0] ?? ctx.actor;
    ctx.emit({ type: 'TURN_STARTED', seat: s.turn.activeSeat, turn: 1 });
    return;
  }
  s.turn.activeSeat = setupActiveSeat(ctx, step.round, step.index);
}

// --- dice, production, robber -----------------------------------------------------------------

function rollDice(ctx: Ctx): void {
  const { s } = ctx;
  requireActive(ctx);
  if (s.turn.phase === 'MAIN' && s.turn.diceRolled) fail('ALREADY_ROLLED');
  if (s.turn.phase !== 'PRE_ROLL') fail('WRONG_PHASE');
  // With the published rules for two a turn has two rolls, and the second is never the same number as the first.
  const { firstRoll } = s.turn;
  const before = firstRoll === undefined ? null : firstRoll[0] + firstRoll[1];
  let dice: [number, number];
  do dice = [ctx.rng.die(), ctx.rng.die()];
  while (dice[0] + dice[1] === before);
  const total = dice[0] + dice[1];
  const again = isDuel(s) && firstRoll === undefined;
  const then = again ? 'PRE_ROLL' : 'MAIN';
  if (again) s.turn.firstRoll = dice;
  s.turn.lastRoll = dice;
  s.turn.diceRolled = !again;
  ctx.emit({ type: 'DICE_ROLLED', seat: ctx.actor, dice, total });
  if (total === 7) {
    const owed: Partial<Record<SeatId, number>> = {};
    for (const id of s.seatOrder) {
      const n = handTotal(seatOf(s, id).hand);
      if (n > s.config.discardLimit) owed[id] = Math.floor(n / 2);
    }
    s.turn.resumePhase = then;
    if (Object.keys(owed).length > 0) {
      s.turn.discardsOwed = owed;
      s.turn.phase = 'DISCARD';
      ctx.emit({ type: 'DISCARD_REQUIRED', owed });
    } else {
      s.turn.phase = 'ROBBER_MOVE';
    }
    return;
  }
  s.turn.phase = then;
  payGold(ctx, produce_(ctx, total), then);
}

/** Whoever has cards to choose for gold does so before the turn goes on. */
function payGold(
  ctx: Ctx,
  gold: Partial<Record<SeatId, number>>,
  then: 'SETUP' | 'PRE_ROLL' | 'MAIN',
): void {
  const owed = Object.fromEntries(
    ctx.s.seatOrder.flatMap((id) => ((gold[id] ?? 0) > 0 ? [[id, gold[id]]] : [])),
  );
  const steps = goldSteps(ctx, owed);
  if (steps.length === 0) return;
  ctx.emit({ type: 'GOLD_FOUND', owed });
  insertSteps(ctx, ...steps, { do: 'phase', phase: then });
  ctx.goOn();
}

/** Pays out what a roll brings. Gives back how many cards players may choose for their gold fields. */
function produce_(ctx: Ctx, total: number): Partial<Record<SeatId, number>> {
  const { s } = ctx;
  const t = topologyOf(s.board);
  const demand: Record<Resource, Partial<Record<SeatId, number>>> = {
    brick: {},
    lumber: {},
    wool: {},
    grain: {},
    ore: {},
  };
  const gold: Partial<Record<SeatId, number>> = {};
  for (const h of t.hexes) {
    const cell = s.board.hexes[h];
    if (cell?.token !== total || h === s.robberHex) continue;
    const res = TERRAIN_RESOURCE[cell.terrain];
    const to = cell.terrain === 'gold' ? gold : res === null ? null : demand[res];
    if (to === null) continue;
    for (const v of t.hexVertices[h] ?? []) {
      const b = s.pieces.buildings[v];
      if (b === undefined) continue;
      to[b.seat] = (to[b.seat] ?? 0) + (b.kind === 'city' ? 2 : 1);
    }
  }
  const gains: Partial<Record<SeatId, Hand>> = {};
  for (const res of RESOURCES) {
    const owed = demand[res];
    const seats = s.seatOrder.filter((id) => (owed[id] ?? 0) > 0);
    if (seats.length === 0) continue;
    const sum = seats.reduce((a, id) => a + (owed[id] ?? 0), 0);
    let grant: Partial<Record<SeatId, number>> = owed;
    if (sum > s.bank[res]) {
      ctx.emit({ type: 'PRODUCTION_SHORTAGE', resource: res, seats });
      // One entitled seat gets what is left; two or more get nothing of this resource.
      const only = seats.length === 1 ? seats[0] : undefined;
      grant = only === undefined ? {} : { [only]: s.bank[res] };
    }
    for (const id of seats) {
      const n = grant[id] ?? 0;
      if (n === 0) continue;
      const seat = seatOf(s, id);
      seat.hand[res] += n;
      s.bank[res] -= n;
      const g = (gains[id] ??= emptyHand());
      g[res] += n;
    }
  }
  const out: Partial<Record<SeatId, Bundle>> = {};
  for (const id of s.seatOrder) {
    const g = gains[id];
    if (g !== undefined) out[id] = bundleOf(g);
  }
  if (Object.keys(out).length > 0) ctx.emit({ type: 'RESOURCES_PRODUCED', gains: out });
  return gold;
}

function discard(ctx: Ctx, cards: Hand): void {
  const { s } = ctx;
  if (s.turn.phase !== 'DISCARD') fail('WRONG_PHASE');
  const owed = s.turn.discardsOwed[ctx.actor];
  if (owed === undefined) fail('DISCARD_NOT_OWED');
  if (handTotal(cards) !== owed) fail('WRONG_DISCARD_COUNT');
  const seat = seatOf(s, ctx.actor);
  if (!canPay(seat.hand, cards)) fail('INSUFFICIENT_RESOURCES');
  seat.hand = subHand(seat.hand, cards);
  s.bank = addHand(s.bank, cards);
  s.turn.discardsOwed = Object.fromEntries(
    Object.entries(s.turn.discardsOwed).filter(([id]) => id !== ctx.actor),
  );
  ctx.emit({ type: 'DISCARDED', seat: ctx.actor, count: owed, cards: bundleOf(cards) });
  if (Object.keys(s.turn.discardsOwed).length === 0) s.turn.phase = 'ROBBER_MOVE';
}

function resumeAfterRobber(ctx: Ctx): void {
  const { s } = ctx;
  s.turn.phase = s.turn.resumePhase ?? 'MAIN';
  s.turn.resumePhase = null;
  s.turn.stealTargets = [];
  if (s.turn.flow !== undefined) ctx.goOn();
}

function moveRobber(ctx: Ctx, hex: string): void {
  const { s } = ctx;
  requireActive(ctx);
  if (s.turn.phase !== 'ROBBER_MOVE') fail('WRONG_PHASE');
  if (topologyOf(s.board).isLand[hex] !== true) fail('INVALID_LOCATION');
  if (hex === s.robberHex) fail('ROBBER_SAME_HEX');
  if (!legalRobberHexes(s, ctx.actor).includes(hex)) fail('FRIENDLY_ROBBER');
  s.robberHex = hex;
  ctx.emit({ type: 'ROBBER_MOVED', seat: ctx.actor, hex });
  robFrom(ctx, stealVictims(s, hex, ctx.actor));
}

function movePirate(ctx: Ctx, hex: string | null): void {
  const { s } = ctx;
  requirePirate(ctx);
  if (hex !== null && s.board.sea?.includes(hex) !== true) fail('INVALID_LOCATION');
  if (hex === s.pirateHex) fail('ROBBER_SAME_HEX');
  const facts = factsOf(s);
  if (!legalPirateHexes(facts, ctx.actor).includes(hex)) fail('FRIENDLY_ROBBER');
  const victims = pirateVictims(facts, hex, ctx.actor);
  s.pirateHex = hex;
  ctx.emit({ type: 'PIRATE_MOVED', seat: ctx.actor, hex });
  robFrom(ctx, victims);
}

function robFrom(ctx: Ctx, victims: SeatId[]): void {
  const { s } = ctx;
  const only = victims[0];
  if (victims.length === 0) {
    resumeAfterRobber(ctx);
  } else if (victims.length === 1 && only !== undefined) {
    stealRandomCard(ctx, only); // one victim: resolved automatically (robber-rules.md)
    resumeAfterRobber(ctx);
  } else {
    s.turn.stealTargets = victims;
    s.turn.phase = 'ROBBER_STEAL';
  }
}

function stealRandomCard(ctx: Ctx, from: SeatId): void {
  const victim = seatOf(ctx.s, from);
  const cards = handCards(victim.hand);
  const card = cards[ctx.rng.int(cards.length)];
  if (card === undefined) return;
  victim.hand[card] -= 1;
  seatOf(ctx.s, ctx.actor).hand[card] += 1;
  ctx.emit({ type: 'STOLEN', from, to: ctx.actor, card });
}

function stealFrom(ctx: Ctx, target: SeatId): void {
  const { s } = ctx;
  requireActive(ctx);
  if (s.turn.phase !== 'ROBBER_STEAL') fail('WRONG_PHASE');
  if (!s.turn.stealTargets.includes(target)) fail('INVALID_STEAL_TARGET');
  stealRandomCard(ctx, target);
  resumeAfterRobber(ctx);
}

// --- building ---------------------------------------------------------------------------------

/** Whether there is a place for one more road or ship. */
const canLayWay = (ctx: Ctx): boolean =>
  legalRoadEdges(ctx.s, ctx.actor).length > 0 ||
  legalShipEdges(factsOf(ctx.s), ctx.actor).length > 0;

function buildRoad(ctx: Ctx, edge: string): void {
  const { s } = ctx;
  requireMain(ctx, true);
  const free = s.turn.freeRoadsLeft > 0;
  const issue = roadIssue(s, ctx.actor, edge, null);
  if (issue !== null) fail(issue);
  if (!free) pay(ctx, COSTS.road);
  found(ctx, () => {
    s.pieces.roads[edge] = ctx.actor;
    seatOf(s, ctx.actor).remaining.roads -= 1;
    if (free) {
      s.turn.freeRoadsLeft -= 1;
      if (s.turn.freeRoadsLeft > 0 && !canLayWay(ctx)) s.turn.freeRoadsLeft = 0;
    }
    ctx.emit({
      type: 'BUILT',
      seat: ctx.actor,
      piece: 'road',
      at: edge,
      ...(free ? { free: true } : {}),
      vp: publicVp(s, seatOf(s, ctx.actor)),
    });
  });
  updateLongestRoad(ctx);
  finishAction(ctx);
  oweNeutral(ctx, 'road');
}

function buildSettlement(ctx: Ctx, vertex: string): void {
  const { s } = ctx;
  requireMain(ctx);
  const issue = settlementIssue(s, ctx.actor, vertex, false);
  if (issue !== null) fail(issue);
  pay(ctx, COSTS.settlement);
  found(ctx, () => {
    s.pieces.buildings[vertex] = { seat: ctx.actor, kind: 'settlement' };
    seatOf(s, ctx.actor).remaining.settlements -= 1;
    ctx.emit({
      type: 'BUILT',
      seat: ctx.actor,
      piece: 'settlement',
      at: vertex,
      vp: publicVp(s, seatOf(s, ctx.actor)),
    });
  });
  landed(ctx, vertex);
  settledForTokens(ctx, vertex);
  updateLongestRoad(ctx); // a settlement can cut an opponent's chain
  finishAction(ctx);
  oweNeutral(ctx, 'settlement');
}

function buildCity(ctx: Ctx, vertex: string): void {
  const { s } = ctx;
  requireMain(ctx);
  const issue = cityIssue(s, ctx.actor, vertex);
  if (issue !== null) fail(issue);
  pay(ctx, COSTS.city);
  s.pieces.buildings[vertex] = { seat: ctx.actor, kind: 'city' };
  const seat = seatOf(s, ctx.actor);
  seat.remaining.cities -= 1;
  seat.remaining.settlements += 1;
  ctx.emit({
    type: 'BUILT',
    seat: ctx.actor,
    piece: 'city',
    at: vertex,
    vp: publicVp(s, seat),
  });
  finishAction(ctx);
}

function updateLongestRoad(ctx: Ctx): void {
  const { s } = ctx;
  const update = resolveLongestRoad(s);
  for (const id of s.seatOrder) seatOf(s, id).longestRoadLength = update.lengths[id] ?? 0;
  const from = s.awards.longestRoad.holder;
  s.awards.longestRoad = { holder: update.holder, length: update.length };
  if (from !== update.holder) {
    ctx.emit({
      type: 'AWARD_CHANGED',
      award: 'longestRoad',
      from,
      to: update.holder,
      size: update.length,
    });
  }
}

function updateLargestArmy(ctx: Ctx): void {
  const { s } = ctx;
  const seat = seatOf(s, ctx.actor);
  const min = s.config.largestArmyMin;
  const holder = s.awards.largestArmy.holder;
  if (seat.playedKnights < min || holder === ctx.actor) {
    if (holder === ctx.actor) s.awards.largestArmy.size = seat.playedKnights;
    return;
  }
  const holderSize = holder === null ? 0 : seatOf(s, holder).playedKnights;
  if (seat.playedKnights > holderSize) {
    s.awards.largestArmy = { holder: ctx.actor, size: seat.playedKnights };
    ctx.emit({
      type: 'AWARD_CHANGED',
      award: 'largestArmy',
      from: holder,
      to: ctx.actor,
      size: seat.playedKnights,
    });
  }
}

// --- development cards ------------------------------------------------------------------------

function buyDevCard(ctx: Ctx): void {
  const { s } = ctx;
  requireMain(ctx);
  if (s.devDeck.length === 0) fail('DEV_DECK_EMPTY');
  pay(ctx, COSTS.devCard);
  const card = defined(s.devDeck.pop());
  seatOf(s, ctx.actor).devCards.push({
    type: card,
    boughtOnTurn: s.turn.turnNumber,
    played: false,
  });
  ctx.emit({ type: 'DEV_CARD_BOUGHT', seat: ctx.actor, card, deckCount: s.devDeck.length });
  finishAction(ctx);
}

function takePlayable(ctx: Ctx, type: DevCardType): DevCardEntry {
  const { s } = ctx;
  const seat = seatOf(s, ctx.actor);
  const entry = seat.devCards.find(
    (c) => c.type === type && !c.played && c.boughtOnTurn < s.turn.turnNumber,
  );
  if (entry === undefined) {
    const held = seat.devCards.some((c) => c.type === type && !c.played);
    fail(held ? 'DEV_CARD_BOUGHT_THIS_TURN' : 'DEV_CARD_NOT_OWNED');
  }
  if (s.turn.devCardPlayedThisTurn) fail('DEV_CARD_ALREADY_PLAYED_THIS_TURN');
  return entry;
}

function markPlayed(ctx: Ctx, entry: Draft<DevCardEntry>): void {
  entry.played = true;
  ctx.s.devDiscard.push(entry.type);
  ctx.s.turn.devCardPlayedThisTurn = true;
}

function playKnight(ctx: Ctx): void {
  const { s } = ctx;
  requireActive(ctx);
  const phase = s.turn.phase;
  if (phase !== 'PRE_ROLL' && phase !== 'MAIN') fail('WRONG_PHASE');
  if (s.turn.freeRoadsLeft > 0) fail('FREE_ROADS_PENDING');
  const entry = takePlayable(ctx, 'knight');
  markPlayed(ctx, entry);
  seatOf(s, ctx.actor).playedKnights += 1;
  ctx.emit({ type: 'DEV_CARD_PLAYED', seat: ctx.actor, card: 'knight' });
  updateLargestArmy(ctx);
  s.turn.resumePhase = phase;
  s.turn.phase = 'ROBBER_MOVE';
  finishAction(ctx);
}

function playRoadBuilding(ctx: Ctx): void {
  const { s } = ctx;
  requireMain(ctx);
  const entry = takePlayable(ctx, 'road_building');
  markPlayed(ctx, entry);
  const { roads, ships = 0 } = seatOf(s, ctx.actor).remaining;
  s.turn.freeRoadsLeft = canLayWay(ctx) ? Math.min(2, roads + ships) : 0;
  ctx.emit({ type: 'DEV_CARD_PLAYED', seat: ctx.actor, card: 'road_building' });
  finishAction(ctx);
}

function playYearOfPlenty(ctx: Ctx, take: [Resource, Resource]): void {
  const { s } = ctx;
  requireMain(ctx);
  const entry = takePlayable(ctx, 'year_of_plenty');
  const need = emptyHand();
  for (const r of take) need[r] += 1;
  let granted: Hand = need;
  if (!canPay(s.bank, need)) {
    // Proposed rule: with exactly one card left in the whole bank, take what exists.
    const bankCards = handTotal(s.bank);
    const wanted = take.find((r) => s.bank[r] > 0);
    if (bankCards === 1 && wanted !== undefined) {
      granted = emptyHand();
      granted[wanted] = 1;
    } else fail('BANK_EMPTY');
  }
  markPlayed(ctx, entry);
  s.bank = subHand(s.bank, granted);
  const seat = seatOf(s, ctx.actor);
  seat.hand = addHand(seat.hand, granted);
  ctx.emit({
    type: 'DEV_CARD_PLAYED',
    seat: ctx.actor,
    card: 'year_of_plenty',
    take: handCards(granted),
  });
  finishAction(ctx);
}

function playMonopoly(ctx: Ctx, resource: Resource): void {
  const { s } = ctx;
  requireMain(ctx);
  const entry = takePlayable(ctx, 'monopoly');
  markPlayed(ctx, entry);
  const taken: Partial<Record<SeatId, number>> = {};
  const me = seatOf(s, ctx.actor);
  for (const id of s.seatOrder) {
    if (id === ctx.actor) continue;
    const other = seatOf(s, id);
    const n = other.hand[resource];
    if (n > 0) {
      other.hand[resource] = 0;
      me.hand[resource] += n;
    }
    taken[id] = n;
  }
  ctx.emit({ type: 'DEV_CARD_PLAYED', seat: ctx.actor, card: 'monopoly', resource, taken });
  finishAction(ctx);
}

// --- trading ----------------------------------------------------------------------------------

function bankTrade(ctx: Ctx, give: Resource, giveCount: number, take: Resource): void {
  const { s } = ctx;
  requireMain(ctx);
  if (give === take) fail('INVALID_TRADE');
  if (giveCount !== bankRate(s, ctx.actor, give)) fail('BANK_RATE_UNAVAILABLE');
  const seat = seatOf(s, ctx.actor);
  if (seat.hand[give] < giveCount) fail('INSUFFICIENT_RESOURCES');
  if (s.bank[take] < 1) fail('BANK_EMPTY');
  seat.hand[give] -= giveCount;
  seat.hand[take] += 1;
  s.bank[give] += giveCount;
  s.bank[take] -= 1;
  ctx.emit({ type: 'BANK_TRADED', seat: ctx.actor, give, giveCount, take });
  finishAction(ctx);
}

function cancelPending(ctx: Ctx, reason: 'cancelled' | 'turn_ended' | 'unaffordable' | 'replaced') {
  const trade = ctx.s.pendingTrade;
  if (trade === null) return;
  ctx.s.pendingTrade = null;
  ctx.emit({ type: 'TRADE_CANCELLED', tradeId: trade.id, reason });
}

function proposeTrade(ctx: Ctx, give: Hand, want: Hand, to: SeatId[]): void {
  const { s } = ctx;
  requireMain(ctx);
  if (s.config.tradeMode === 'bankOnly') fail('INVALID_TRADE');
  if (handTotal(give) < 1 || handTotal(want) < 1) fail('INVALID_TRADE');
  if (RESOURCES.some((r) => give[r] > 0 && want[r] > 0)) fail('INVALID_TRADE');
  if (new Set(to).size !== to.length) fail('INVALID_TRADE');
  for (const id of to) if (id === ctx.actor || s.seats[id] === undefined) fail('INVALID_TRADE');
  if (!canPay(seatOf(s, ctx.actor).hand, give)) fail('INSUFFICIENT_RESOURCES');
  cancelPending(ctx, 'replaced');
  const offer: TradeOffer = {
    id: `t${s.stateVersion + 1}`,
    from: ctx.actor,
    give,
    want,
    to,
    responses: {},
  };
  s.pendingTrade = offer;
  ctx.emit({
    type: 'TRADE_PROPOSED',
    tradeId: offer.id,
    from: ctx.actor,
    give: bundleOf(give),
    want: bundleOf(want),
    to,
  });
}

function respondTrade(ctx: Ctx, tradeId: string, accept: boolean): void {
  const { s } = ctx;
  const trade = s.pendingTrade;
  if (trade?.id !== tradeId) fail('TRADE_NOT_PENDING');
  if (s.turn.phase !== 'MAIN') fail('WRONG_PHASE');
  if (!trade.to.includes(ctx.actor)) fail('INVALID_TRADE');
  if (accept && !canPay(seatOf(s, ctx.actor).hand, trade.want)) fail('INSUFFICIENT_RESOURCES');
  trade.responses[ctx.actor] = accept ? 'accept' : 'decline';
  ctx.emit({ type: 'TRADE_RESPONDED', tradeId, seat: ctx.actor, accept });
}

function confirmTrade(ctx: Ctx, tradeId: string, partner: SeatId): void {
  const { s } = ctx;
  requireMain(ctx);
  const trade = s.pendingTrade;
  if (trade?.id !== tradeId) fail('TRADE_NOT_PENDING');
  if (trade.responses[partner] !== 'accept') fail('TRADE_NOT_ACCEPTED');
  const me = seatOf(s, ctx.actor);
  const them = seatOf(s, partner);
  if (!canPay(me.hand, trade.give) || !canPay(them.hand, trade.want)) {
    // Cards changed since the offer: the trade is dropped (a normal outcome, not a rejection).
    cancelPending(ctx, 'unaffordable');
    return;
  }
  me.hand = addHand(subHand(me.hand, trade.give), trade.want);
  them.hand = addHand(subHand(them.hand, trade.want), trade.give);
  s.pendingTrade = null;
  ctx.emit({
    type: 'TRADE_COMPLETED',
    tradeId,
    from: ctx.actor,
    with: partner,
    give: bundleOf(trade.give),
    want: bundleOf(trade.want),
  });
}

function cancelTrade(ctx: Ctx, tradeId: string): void {
  requireMain(ctx);
  if (ctx.s.pendingTrade?.id !== tradeId) fail('TRADE_NOT_PENDING');
  cancelPending(ctx, 'cancelled');
}

// --- end of turn and victory ------------------------------------------------------------------

function endTurn(ctx: Ctx): void {
  const { s } = ctx;
  requireMain(ctx);
  cancelPending(ctx, 'turn_ended');
  ctx.emit({ type: 'TURN_ENDED', seat: ctx.actor });
  const order = s.seatOrder;
  const next = order[(order.indexOf(ctx.actor) + 1) % order.length] ?? ctx.actor;
  s.turn.activeSeat = next;
  s.turn.turnNumber += 1;
  s.turn.phase = 'PRE_ROLL';
  s.turn.diceRolled = false;
  s.turn.lastRoll = null;
  s.turn.devCardPlayedThisTurn = false;
  s.turn.freeRoadsLeft = 0;
  endShips(ctx);
  endDuelTurn(ctx);
  ctx.emit({ type: 'TURN_STARTED', seat: next, turn: s.turn.turnNumber });
  // Points can change on another seat's turn (an award passing), so the new active seat is checked.
  checkVictory({ ...ctx, actor: next });
}

/** After every active-seat action: drop a trade that is no longer affordable, then check victory. */
function finishAction(ctx: Ctx): void {
  const trade = ctx.s.pendingTrade;
  if (trade !== null && !canPay(seatOf(ctx.s, trade.from).hand, trade.give))
    cancelPending(ctx, 'unaffordable');
  checkVictory(ctx);
}

function checkVictory(ctx: Ctx): void {
  const { s } = ctx;
  if (s.turn.phase === 'GAME_OVER' || s.turn.phase === 'SETUP') return;
  const active = seatOf(s, s.turn.activeSeat);
  if (totalVp(s, active) < s.config.victoryTarget) return;
  s.turn.phase = 'GAME_OVER';
  s.turn.resumePhase = null;
  s.turn.stealTargets = [];
  delete s.turn.flow;
  s.pendingTrade = null;
  s.winner = active.id;
  const scores: Partial<Record<SeatId, number>> = {};
  const hiddenVp: Partial<Record<SeatId, number>> = {};
  for (const id of s.seatOrder) {
    scores[id] = totalVp(s, seatOf(s, id));
    hiddenVp[id] = hiddenVpCards(seatOf(s, id));
  }
  ctx.emit({ type: 'GAME_WON', winner: active.id, scores, hiddenVp });
}
