import { COSTS, addHand, canPay, handTotal, subHand } from '../hand';
import { bundleOf, handFrom, pay, requireActive, requireMain, type Ctx } from '../context';
import { answered, ask, asked, type FlowStep, type Question } from '../flow';
import { RESOURCES, type EdgeId, type SeatId, type VertexId } from '../ids';
import { factsOf } from '../placement';
import { fail } from '../reject';
import type { Bundle } from '../schemas';
import { publicVp } from '../scoring';
import { seatOf } from '../seats';
import { regionOf } from './board';
import { SCENARIOS } from './scenarios';
import { shipIssue, shipMoveIssue } from './ships';

/** The actions of the Seas rules. Awards, fog and victory are looked after by apply.ts, which calls these. */
function requireSeas(ctx: Ctx): void {
  if (ctx.s.config.seas === undefined) fail('WRONG_MODE');
}

/** Puts a new ship down; `setup` is the settlement it has to begin at. */
export function launchShip(ctx: Ctx, edge: EdgeId, setup: VertexId | null): void {
  const { s } = ctx;
  requireSeas(ctx);
  const issue = shipIssue(factsOf(s), ctx.actor, edge, setup);
  if (issue !== null) fail(issue);
  (s.pieces.ships ??= {})[edge] = ctx.actor;
  const { remaining } = seatOf(s, ctx.actor);
  remaining.ships = (remaining.ships ?? 0) - 1;
}

export function buildShip(ctx: Ctx, edge: EdgeId): void {
  const { s } = ctx;
  requireSeas(ctx);
  requireMain(ctx, true);
  const free = s.turn.freeRoadsLeft > 0;
  const issue = shipIssue(factsOf(s), ctx.actor, edge);
  if (issue !== null) fail(issue);
  if (!free) pay(ctx, COSTS.ship);
  launchShip(ctx, edge, null);
  (s.turn.shipsBuilt ??= []).push(edge);
  if (free) s.turn.freeRoadsLeft -= 1;
  ctx.emit({
    type: 'BUILT',
    seat: ctx.actor,
    piece: 'ship',
    at: edge,
    ...(free ? { free: true } : {}),
    vp: publicVp(s, seatOf(s, ctx.actor)),
  });
}

export function moveShip(ctx: Ctx, from: EdgeId, to: EdgeId): void {
  const { s } = ctx;
  requireSeas(ctx);
  requireMain(ctx);
  const facts = factsOf(s);
  const stays = shipMoveIssue(facts, ctx.actor, from);
  if (stays !== null) fail(stays);
  if (from === to) fail('INVALID_LOCATION');
  const issue = shipIssue(facts, ctx.actor, to, null, from);
  if (issue !== null) fail(issue);
  const ships = (s.pieces.ships ??= {});
  s.pieces.ships = Object.fromEntries(Object.entries(ships).filter(([e]) => e !== from));
  s.pieces.ships[to] = ctx.actor;
  s.turn.shipMoved = true;
  ctx.emit({ type: 'SHIP_MOVED', seat: ctx.actor, from, to });
}

/** The first settlement of a player on an island where nobody began brings points. */
export function landed(ctx: Ctx, vertex: VertexId): void {
  const { s } = ctx;
  if (s.config.seas === undefined) return;
  const { start, islandBonus } = SCENARIOS[s.config.seas.scenario];
  const island = regionOf(s.config, s.board, vertex);
  const seat = seatOf(s, ctx.actor);
  if (island === null || start.includes(island) || seat.islands?.includes(island) === true) return;
  (seat.islands ??= []).push(island);
  const bonus = (seat.bonusVp ??= {});
  bonus.islands = (bonus.islands ?? 0) + islandBonus;
  ctx.emit({
    type: 'BONUS_POINTS',
    seat: ctx.actor,
    source: 'islands',
    points: islandBonus,
    at: vertex,
    vp: publicVp(s, seat),
  });
}

/** Who chooses how many cards for gold: all at once, or one after the other when the bank is short (XR-01). */
export function goldSteps(ctx: Ctx, owed: Partial<Record<SeatId, number>>): FlowStep[] {
  const { seatOrder, bank, turn } = ctx.s;
  const first = Math.max(0, seatOrder.indexOf(turn.activeSeat));
  const order = [...seatOrder.slice(first), ...seatOrder.slice(0, first)];
  const questions = order.flatMap((seat): Question[] => {
    const count = owed[seat] ?? 0;
    return count === 0 ? [] : [{ kind: 'gold', seat, count }];
  });
  if (questions.length === 0) return [];
  const all = questions.reduce((sum, q) => sum + (owed[q.seat] ?? 0), 0);
  const plenty = RESOURCES.every((r) => bank[r] >= all);
  return plenty ? [ask(ctx, questions)] : questions.map((q) => ask(ctx, [q]));
}

export function chooseGold(ctx: Ctx, cards: Bundle): void {
  const { s } = ctx;
  const question = asked(ctx, 'gold');
  const take = handFrom(cards);
  if (handTotal(take) !== question.count) fail('WRONG_COUNT');
  if (!canPay(s.bank, take)) fail('BANK_EMPTY');
  s.bank = subHand(s.bank, take);
  const seat = seatOf(s, ctx.actor);
  seat.hand = addHand(seat.hand, take);
  ctx.emit({ type: 'GOLD_CHOSEN', seat: ctx.actor, cards: bundleOf(take) });
  answered(ctx, question);
}

/** Forgets what was done with ships in the turn that ends. */
export function endShips(ctx: Ctx): void {
  delete ctx.s.turn.shipsBuilt;
  delete ctx.s.turn.shipMoved;
}

export function requirePirate(ctx: Ctx): void {
  requireSeas(ctx);
  requireActive(ctx);
  if (ctx.s.turn.phase !== 'ROBBER_MOVE') fail('WRONG_PHASE');
}
