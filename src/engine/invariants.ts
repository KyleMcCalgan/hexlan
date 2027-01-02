import { topologyOf } from './board/topology';
import { ALL_TOKENS } from './duel/actions';
import { isDuel, neutralRemaining, neutralsOf } from './duel/seats';
import { openQuestions } from './flow';
import { RESOURCES } from './ids';
import { publicVp, resolveLongestRoad } from './scoring';
import { seatOf } from './seats';
import type { GameState } from './types';

/**
 * The invariants of engine-overview.md (I-1 to I-9). Returns what is wrong; empty means healthy.
 * Used by tests and the simulation, and cheap enough to call after every action.
 */
export function checkInvariants(state: GameState): string[] {
  const bad: string[] = [];
  const { supplies } = state.config;
  const t = topologyOf(state.board);
  for (const r of RESOURCES) {
    const held = state.seatOrder.reduce((n, id) => n + seatOf(state, id).hand[r], 0);
    if (held + state.bank[r] !== supplies.bank) bad.push(`I-1 ${r}: ${held} + ${state.bank[r]}`);
    if (state.bank[r] < 0) bad.push(`I-3 bank ${r}`);
    for (const id of state.seatOrder) if (seatOf(state, id).hand[r] < 0) bad.push(`I-3 ${id} ${r}`);
  }
  const cards =
    state.devDeck.length +
    state.seatOrder.reduce(
      (n, id) => n + seatOf(state, id).devCards.length + (seatOf(state, id).knightsRetired ?? 0),
      0,
    );
  if (cards !== supplies.deck) bad.push(`I-2 dev cards ${cards}`);

  for (const id of state.seatOrder) {
    const seat = seatOf(state, id);
    const roads = Object.values(state.pieces.roads).filter((s) => s === id).length;
    const buildings = Object.values(state.pieces.buildings).filter((b) => b.seat === id);
    const settlements = buildings.filter((b) => b.kind === 'settlement').length;
    const cities = buildings.length - settlements;
    if (roads !== supplies.roads - seat.remaining.roads) bad.push(`I-4 ${id} roads`);
    if (settlements !== supplies.settlements - seat.remaining.settlements)
      bad.push(`I-4 ${id} settlements`);
    if (cities !== supplies.cities - seat.remaining.cities) bad.push(`I-4 ${id} cities`);
    const ships = Object.values(state.pieces.ships ?? {}).filter((s) => s === id).length;
    if (ships !== (state.config.seas?.ships ?? 0) - (seat.remaining.ships ?? 0))
      bad.push(`I-4 ${id} ships`);
    if (Object.values(seat.remaining).some((n) => n < 0)) bad.push(`I-4 ${id} negative pieces`);
  }
  for (const [v, b] of Object.entries(state.pieces.buildings)) {
    if (t.vertexHexes[v]?.some((h) => t.isLand[h] === true) !== true) bad.push(`I-6 vertex ${v}`);
    for (const n of t.vertexNeighbours[v] ?? [])
      if (state.pieces.buildings[n] !== undefined) bad.push(`I-5 ${v} next to ${n} (${b.seat})`);
  }
  for (const e of Object.keys(state.pieces.roads))
    if (!t.landEdges.has(e)) bad.push(`I-6 edge ${e}`);
  for (const e of Object.keys(state.pieces.ships ?? {}))
    if (!t.seaEdges.has(e) || state.pieces.roads[e] !== undefined) bad.push(`I-6 ship ${e}`);
  if (state.robberHex === null ? state.config.seas === undefined : !t.isLand[state.robberHex])
    bad.push('I-7 robber');
  if (state.pirateHex != null && t.isLand[state.pirateHex] !== false) bad.push('I-7 pirate');
  // I-11: a question is open exactly in the phase that waits for it.
  if ((state.turn.phase === 'DECIDE') !== openQuestions(state).length > 0)
    bad.push('I-11 questions');
  if (state.turn.phase === 'MAIN' && state.turn.flow !== undefined) bad.push('I-11 flow');

  // I-12: the published rules for two.
  const tokens = state.seatOrder.reduce((n, id) => n + (seatOf(state, id).tokens ?? 0), 0);
  if (tokens > (isDuel(state) ? ALL_TOKENS : 0)) bad.push(`I-12 tokens ${tokens}`);
  const owners = new Set([...state.seatOrder, ...neutralsOf(state)]);
  const placed = [
    ...Object.values(state.pieces.roads),
    ...Object.values(state.pieces.buildings).map((b) => b.seat),
  ];
  if (placed.some((id) => !owners.has(id))) bad.push('I-12 owner');
  for (const id of neutralsOf(state)) {
    const { roads, settlements } = neutralRemaining(state, id);
    if (roads < 0 || settlements < 0) bad.push(`I-12 ${id} pieces`);
  }

  const lr = resolveLongestRoad(state);
  if (lr.holder !== state.awards.longestRoad.holder) bad.push('I-9 longest road holder');
  const army = state.awards.largestArmy;
  const knights = state.seatOrder.map((id) => seatOf(state, id).playedKnights);
  if (army.holder === null) {
    if (knights.some((k) => k >= state.config.largestArmyMin)) bad.push('I-9 army unclaimed');
  } else {
    const k = seatOf(state, army.holder).playedKnights;
    if (k < state.config.largestArmyMin || knights.some((o) => o > k)) bad.push('I-9 army holder');
  }
  for (const id of state.seatOrder) {
    const seat = seatOf(state, id);
    if (publicVp(state, seat) < 0) bad.push(`I-8 ${id}`);
  }
  return bad;
}
