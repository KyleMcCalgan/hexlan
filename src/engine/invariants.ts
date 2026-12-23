import { topologyOf } from './board/topology';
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
    state.seatOrder.reduce((n, id) => n + seatOf(state, id).devCards.length, 0);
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
    if (Object.values(seat.remaining).some((n) => n < 0)) bad.push(`I-4 ${id} negative pieces`);
  }
  for (const [v, b] of Object.entries(state.pieces.buildings)) {
    if (t.vertexHexes[v] === undefined) bad.push(`I-6 vertex ${v}`);
    for (const n of t.vertexNeighbours[v] ?? [])
      if (state.pieces.buildings[n] !== undefined) bad.push(`I-5 ${v} next to ${n} (${b.seat})`);
  }
  for (const e of Object.keys(state.pieces.roads))
    if (t.edgeVertices[e] === undefined) bad.push(`I-6 edge ${e}`);
  if (t.hexCoord[state.robberHex] === undefined) bad.push('I-7 robber');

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
