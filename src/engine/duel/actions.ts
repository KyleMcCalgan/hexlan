import { bundleOf, handFrom, requireActive, type Ctx } from '../context';
import { answered, ask, asked, insertSteps } from '../flow';
import { seenBoard } from '../fog';
import { addHand, canPay, emptyHand, handCards, handTotal, subHand } from '../hand';
import type { HexId, SeatId, VertexId } from '../ids';
import { factsOf, roadIssue, settlementIssue, type Facts } from '../placement';
import { fail } from '../reject';
import type { Bundle } from '../schemas';
import { seatOf } from '../seats';
import { defined } from '../util';
import { neutralPieceNow, robberHomes, tokenCost, tokensAt, type NeutralPiece } from './places';
import { isDuel, neutralsOf } from './seats';

/** The actions of the published rules for two. Awards and victory are looked after by apply.ts, which calls these. */
export const ALL_TOKENS = 20;
export const START_TOKENS = 5;

function requireDuel(ctx: Ctx): void {
  if (!isDuel(ctx.s)) fail('WRONG_MODE');
}

/** In the own turn before a roll or after it, with nothing else to be done first. */
function requireFree(ctx: Ctx): void {
  requireDuel(ctx);
  requireActive(ctx);
  const { phase, freeRoadsLeft } = ctx.s.turn;
  if (phase !== 'PRE_ROLL' && phase !== 'MAIN') fail('WRONG_PHASE');
  if (freeRoadsLeft > 0) fail('FREE_ROADS_PENDING');
}

/** As many of these tokens as the supply still has. */
function gain(ctx: Ctx, count: number, from: 'settlement' | 'knight'): void {
  const { s } = ctx;
  const out = s.seatOrder.reduce((sum, id) => sum + (seatOf(s, id).tokens ?? 0), 0);
  const got = Math.min(count, ALL_TOKENS - out);
  if (got <= 0) return;
  const seat = seatOf(s, ctx.actor);
  seat.tokens = (seat.tokens ?? 0) + got;
  ctx.emit({ type: 'TOKENS_GAINED', seat: ctx.actor, count: got, from });
}

export function settledForTokens(ctx: Ctx, vertex: VertexId): void {
  if (isDuel(ctx.s)) gain(ctx, tokensAt(ctx.s, vertex), 'settlement');
}

/** For each road and settlement a player builds, one of a neutral colour has to be placed. */
export function oweNeutral(ctx: Ctx, piece: NeutralPiece): void {
  const { s } = ctx;
  if (!isDuel(s) || s.turn.phase !== 'MAIN' || neutralPieceNow(factsOf(s), piece) === null) return;
  insertSteps(ctx, ask(ctx, [{ kind: 'neutral', seat: ctx.actor, piece }]), {
    do: 'phase',
    phase: 'MAIN',
  });
  ctx.goOn();
}

export function placeNeutral(ctx: Ctx, owner: SeatId, at: string): void {
  const { s } = ctx;
  const question = asked(ctx, 'neutral');
  if (!neutralsOf(s).includes(owner)) fail('INVALID_LOCATION');
  const { piece } = question;
  const issue =
    piece === 'road' ? roadIssue(s, owner, at, null) : settlementIssue(s, owner, at, false);
  if (issue !== null) fail(issue);
  if (piece === 'road') s.pieces.roads[at] = owner;
  else s.pieces.buildings[at] = { seat: owner, kind: 'settlement' };
  ctx.emit({ type: 'NEUTRAL_PLACED', seat: ctx.actor, owner, piece, at });
  answered(ctx, question);
}

function seenFacts(ctx: Ctx): Facts {
  return { ...factsOf(ctx.s), board: seenBoard(ctx.s) };
}

function spend(ctx: Ctx, on: 'trade' | 'robber'): void {
  const { s } = ctx;
  if (s.turn.tokenUsed === true) fail('ONCE_PER_TURN');
  const cost = tokenCost(factsOf(s), ctx.actor);
  const seat = seatOf(s, ctx.actor);
  const have = seat.tokens ?? 0;
  if (have < cost) fail('NO_TOKENS');
  seat.tokens = have - cost;
  s.turn.tokenUsed = true;
  ctx.emit({ type: 'TOKENS_SPENT', seat: ctx.actor, count: cost, on });
}

/** Two cards of the other player by chance, for two of one's own choice. */
export function tokenTrade(ctx: Ctx): void {
  const { s } = ctx;
  requireFree(ctx);
  const other = defined(s.seatOrder.find((id) => id !== ctx.actor));
  const victim = seatOf(s, other);
  if (handTotal(victim.hand) === 0) fail('NO_STEAL_TARGET');
  spend(ctx, 'trade');
  const taken = emptyHand();
  for (const card of ctx.rng.shuffle(handCards(victim.hand)).slice(0, 2)) taken[card] += 1;
  victim.hand = subHand(victim.hand, taken);
  const me = seatOf(s, ctx.actor);
  me.hand = addHand(me.hand, taken);
  const cards = bundleOf(taken);
  const count = handTotal(taken);
  ctx.emit({ type: 'CARDS_MOVED', from: other, to: ctx.actor, count, cards });
  const { phase } = s.turn;
  insertSteps(ctx, ask(ctx, [{ kind: 'giveBack', seat: ctx.actor, count: 2 }]), {
    do: 'phase',
    phase: phase === 'PRE_ROLL' ? 'PRE_ROLL' : 'MAIN',
  });
  ctx.goOn();
}

export function giveBack(ctx: Ctx, cards: Bundle): void {
  const { s } = ctx;
  const question = asked(ctx, 'giveBack');
  const give = handFrom(cards);
  const count = handTotal(give);
  if (count !== question.count) fail('WRONG_COUNT');
  const me = seatOf(s, ctx.actor);
  if (!canPay(me.hand, give)) fail('INSUFFICIENT_RESOURCES');
  const other = defined(s.seatOrder.find((id) => id !== ctx.actor));
  me.hand = subHand(me.hand, give);
  seatOf(s, other).hand = addHand(seatOf(s, other).hand, give);
  ctx.emit({ type: 'CARDS_MOVED', from: ctx.actor, to: other, count, cards: bundleOf(give) });
  answered(ctx, question);
}

/** Sends the robber home. Nobody loses a card. */
export function tokenRobber(ctx: Ctx, hex: HexId | null): void {
  const { s } = ctx;
  requireFree(ctx);
  if (hex === s.robberHex) fail('ROBBER_SAME_HEX');
  if (!robberHomes(seenFacts(ctx)).includes(hex)) fail('INVALID_LOCATION');
  spend(ctx, 'robber');
  s.robberHex = hex;
  ctx.emit({ type: 'ROBBER_SENT_HOME', seat: ctx.actor, hex });
}

/** Gives a played Knight away for two tokens. */
export function retireKnight(ctx: Ctx): void {
  const { s } = ctx;
  requireFree(ctx);
  if (s.turn.knightRetired === true) fail('ONCE_PER_TURN');
  const seat = seatOf(s, ctx.actor);
  const at = seat.devCards.findIndex((c) => c.type === 'knight' && c.played);
  if (at < 0) fail('DEV_CARD_NOT_OWNED');
  seat.devCards.splice(at, 1);
  seat.playedKnights -= 1;
  seat.knightsRetired = (seat.knightsRetired ?? 0) + 1;
  s.turn.knightRetired = true;
  ctx.emit({ type: 'KNIGHT_RETIRED', seat: ctx.actor });
  gain(ctx, 2, 'knight');
  const { largestArmy } = s.awards;
  const before = largestArmy.holder;
  if (before !== ctx.actor) return;
  // Only the holder can have lost it: to somebody with more Knights now, or to nobody below the least number.
  const rival = s.seatOrder
    .map((id) => seatOf(s, id))
    .find(
      (o) => o.playedKnights >= s.config.largestArmyMin && o.playedKnights > seat.playedKnights,
    );
  const to = rival?.id ?? (seat.playedKnights >= s.config.largestArmyMin ? ctx.actor : null);
  const size = to === null ? 0 : seatOf(s, to).playedKnights;
  s.awards.largestArmy = { holder: to, size };
  if (to !== before)
    ctx.emit({ type: 'AWARD_CHANGED', award: 'largestArmy', from: before, to, size });
}

/** Forgets what may be done once in a turn. */
export function endDuelTurn(ctx: Ctx): void {
  const { turn } = ctx.s;
  delete turn.firstRoll;
  delete turn.tokenUsed;
  delete turn.knightRetired;
}
