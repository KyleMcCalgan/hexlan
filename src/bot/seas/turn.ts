// A turn after the roll: win, then build what brings most, then the way to the goal, then cards and the bank.
import {
  COSTS,
  canPay,
  factsOfView,
  legalCityVertices,
  legalSettlementVertices,
  shipTargetsIn,
  type Action,
  type DevCardType,
  type EdgeId,
  type GameHints,
  type VertexId,
} from '../../engine';
import type { Position } from '../position';
import { best } from '../shared';
import { dumpTrade, lacked, pick, tradeFor, type Cost, type Traded } from './cards';
import { ownLoss } from './robber';
import { cornerValue, newIsland, settleValue, type Goal } from './value';
import { waysFrom, type Step } from './ways';
import { knightTakesArmy, lengthWith, winningMove } from './win';

export interface Turn {
  p: Position;
  hints: GameHints;
  goal: Goal | null;
  traded: Traded;
  /** Where ships have been moved away from: none goes back there. */
  vacated: ReadonlySet<EdgeId>;
}

const legalSpots = (p: Position): VertexId[] => legalSettlementVertices(p.facts, p.seat, false);

/** The first thing still to be built towards the goal. */
const nextStep = ({ goal }: Turn): Step | null => goal?.way.steps[0] ?? null;

/** What it saves for, the most wanted first. */
export function wishes(t: Turn): Cost[] {
  const { p } = t;
  const out: Cost[] = [];
  const open = legalSpots(p);
  const city = legalCityVertices(p.facts, p.seat).length > 0;
  const island = open.some((v) => newIsland(p, v));
  if (island) out.push(COSTS.settlement);
  if (city) out.push(COSTS.city);
  if (!island && open.length > 0) out.push(COSTS.settlement);
  const step = nextStep(t);
  if (step !== null) out.push(COSTS[step.kind === 'settle' ? 'settlement' : step.kind]);
  if (p.view.devDeckCount > 0) out.push(COSTS.devCard);
  return out;
}

function settlement(t: Turn): Action | null {
  const { p, hints } = t;
  const vertex = best(hints.settlementVertices, (v) => settleValue(p, v), p.random);
  return vertex === null ? null : { type: 'BUILD_SETTLEMENT', vertex };
}

function city({ p, hints }: Turn): Action | null {
  const vertex = best(hints.cityVertices, (v) => cornerValue(p, v), p.random);
  return vertex === null ? null : { type: 'BUILD_CITY', vertex };
}

function build(t: Turn): Action | null {
  const landing = t.hints.settlementVertices.some((v) => newIsland(t.p, v));
  return (landing ? settlement(t) : null) ?? city(t) ?? settlement(t);
}

/** The road or ship that makes the own route longest. */
function longer(t: Turn): Action | null {
  const { p, hints } = t;
  const options = [
    ...hints.roadEdges.map((edge) => ({ type: 'BUILD_ROAD' as const, edge })),
    ...hints.shipEdges.map((edge) => ({ type: 'BUILD_SHIP' as const, edge })),
  ];
  const now = p.view.seats[p.seat]?.longestRoadLength ?? 0;
  const length = (a: (typeof options)[number]) =>
    lengthWith(p, a.type === 'BUILD_ROAD' ? 'roads' : 'ships', a.edge);
  const found = best(options, length, p.random);
  return found !== null && length(found) > now ? found : null;
}

/** One piece on the way to the goal, when it can be paid or is free. */
function way(t: Turn): Action | null {
  const step = nextStep(t);
  if (step?.kind === 'road' && t.hints.roadEdges.includes(step.at))
    return { type: 'BUILD_ROAD', edge: step.at };
  if (step?.kind === 'ship' && t.hints.shipEdges.includes(step.at))
    return { type: 'BUILD_SHIP', edge: step.at };
  return null;
}

function freePiece(t: Turn): Action | null {
  const { p, hints } = t;
  const edge = way(t) ?? longer(t);
  if (edge !== null) return edge;
  const road = best(hints.roadEdges, () => 0, p.random);
  if (road !== null) return { type: 'BUILD_ROAD', edge: road };
  const ship = best(hints.shipEdges, () => 0, p.random);
  return ship === null ? null : { type: 'BUILD_SHIP', edge: ship };
}

export function mayPlay(p: Position, type: DevCardType): boolean {
  return (
    !p.view.turn.devCardPlayedThisTurn &&
    (p.view.me?.devCards.some((c) => c.type === type && c.playable) ?? false)
  );
}

function playCard(t: Turn): Action | null {
  const { p } = t;
  const held = p.view.me?.devCards.filter((c) => c.type === 'knight' && !c.played).length ?? 0;
  if (mayPlay(p, 'knight') && (ownLoss(p, p.view.robberHex) > 0 || knightTakesArmy(p) || held > 1))
    return { type: 'PLAY_KNIGHT' };
  if (mayPlay(p, 'road_building') && t.goal !== null && t.goal.way.cost > 0)
    return { type: 'PLAY_ROAD_BUILDING' };
  const wanted = wishes(t);
  if (mayPlay(p, 'year_of_plenty') && wanted.some((c) => lacked(p.hand, c).length > 0)) {
    const [a, b] = pick(p, 2, wanted);
    if (a !== undefined && b !== undefined) return { type: 'PLAY_YEAR_OF_PLENTY', take: [a, b] };
  }
  const full = p.view.seatOrder.some((s) => s !== p.seat && (p.view.seats[s]?.handCount ?? 0) >= 5);
  if (mayPlay(p, 'monopoly') && full) {
    const [resource] = wanted.flatMap((c) => lacked(p.hand, c));
    return { type: 'PLAY_MONOPOLY', resource: resource ?? 'ore' };
  }
  return null;
}

/** A ship that is of no use where it is, to where it is the next piece of the way. */
function moveShip(t: Turn): Action | null {
  const { p, hints, goal } = t;
  const step = nextStep(t);
  if (goal === null || step?.kind !== 'ship' || t.vacated.has(step.at)) return null;
  if (p.view.awards.longestRoad.holder === p.seat) return null;
  const on = new Set<string>(goal.way.steps.map((s) => s.at));
  for (const from of hints.movableShips) {
    if (on.has(from) || !shipTargetsIn(p.view, from).includes(step.at)) continue;
    const ships = Object.fromEntries(
      Object.entries(p.view.pieces.ships ?? {}).filter(([e]) => e !== from),
    );
    ships[step.at] = p.seat;
    const moved = factsOfView({ ...p.view, pieces: { ...p.view.pieces, ships } });
    const after = waysFrom(moved, p.seat).get(goal.vertex);
    // Only when the way gets shorter and no settlement that can be built now is lost.
    const kept = hints.settlementVertices.length === 0;
    if (kept && after !== undefined && after.cost < goal.way.cost)
      return { type: 'MOVE_SHIP', from, to: step.at };
  }
  return null;
}

/** A card when nothing better waits for these cards. */
function buyCard(t: Turn): Action | null {
  const { p, hints } = t;
  if (!hints.canBuyDevCard) return null;
  const [first] = wishes(t);
  const after = { ...p.hand };
  for (const [r, n] of Object.entries(COSTS.devCard)) after[r as keyof typeof after] -= n;
  const total = Object.values(p.hand).reduce((sum, n) => sum + n, 0);
  const spare = first === undefined || lacked(after, first).length === lacked(p.hand, first).length;
  return spare || total >= 7 ? { type: 'BUY_DEV_CARD' } : null;
}

function bank(t: Turn): Action | null {
  const { p, traded } = t;
  const wanted = wishes(t);
  for (const cost of wanted) {
    // Ready to be paid: trading on would only break it up.
    if (canPay(p.hand, cost)) break;
    const trade = tradeFor(p, cost, traded);
    if (trade !== null) return trade;
  }
  return dumpTrade(p, wanted, traded);
}

/** Cards for tokens, while the other player has more of them and the price is low. */
function tokens(t: Turn): Action | null {
  const { p, hints } = t;
  const { duel } = hints;
  if (duel === null) return null;
  const other = p.view.seatOrder.find((s) => s !== p.seat);
  const theirs = other === undefined ? 0 : (p.view.seats[other]?.handCount ?? 0);
  const mine = Object.values(p.hand).reduce((sum, n) => sum + n, 0);
  if (duel.canTrade && duel.cost === 1 && theirs >= 3 && theirs > mine)
    return { type: 'TOKEN_TRADE' };
  return retire(p, hints);
}

/** A Knight for tokens, rarely: only with no token left and no army to be had with it. */
export function retire(p: Position, hints: GameHints): Action | null {
  if (hints.duel?.canRetireKnight !== true) return null;
  const me = p.view.seats[p.seat];
  const held = p.view.awards.largestArmy.holder === p.seat;
  return !held && (me?.tokens ?? 0) === 0 && (me?.playedKnights ?? 0) === 1
    ? { type: 'RETIRE_KNIGHT' }
    : null;
}

export function mainMove(t: Turn): Action | null {
  const { p, traded } = t;
  if (p.view.turn.freeRoadsLeft > 0) return freePiece(t);
  const win = winningMove(p, traded, false);
  if (win !== null) return win;
  // Ways only while no place is ready for a settlement.
  const ready = legalSpots(p).length > 0;
  return (
    build(t) ??
    (ready ? null : way(t)) ??
    (ready ? null : moveShip(t)) ??
    playCard(t) ??
    (t.goal === null && p.view.awards.longestRoad.holder !== p.seat ? longer(t) : null) ??
    buyCard(t) ??
    bank(t) ??
    tokens(t) ?? { type: 'END_TURN' }
  );
}
