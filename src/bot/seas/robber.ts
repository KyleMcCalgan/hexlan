// Where the robber or the pirate goes, and who is robbed.
import { pirateVictimsAt, topologyOf, type Action, type GameHints, type HexId } from '../../engine';
import type { Position } from '../position';
import { best, pips } from '../shared';

/** A tile of the others that is worth less than this is no good tile. */
const GOOD_TILE = 8;

/** What the other players are worth hurting: the leader most. Neutral colours count for nothing. */
function weight(p: Position, seat: string): number {
  const found = p.view.seatOrder.find((id) => id === seat);
  const other = found === undefined ? undefined : p.view.seats[found];
  if (other === undefined || found === p.seat) return 0;
  return 1 + other.publicVp / 4;
}

/** What a tile brings this seat for one roll of its number, times the ways to roll it. */
export function ownLoss(p: Position, hex: HexId | null): number {
  if (hex === null) return 0;
  const worth = pips(p.view.board.hexes[hex]?.token);
  return (topologyOf(p.view.board).hexVertices[hex] ?? []).reduce((sum, v) => {
    const b = p.view.pieces.buildings[v];
    return b?.seat !== p.seat ? sum : sum + worth * (b.kind === 'city' ? 2 : 1);
  }, 0);
}

function robberValue(p: Position, hex: HexId): number {
  const worth = pips(p.view.board.hexes[hex]?.token);
  const hurt = (topologyOf(p.view.board).hexVertices[hex] ?? []).reduce((sum, v) => {
    const b = p.view.pieces.buildings[v];
    if (b === undefined) return sum;
    const card = (p.view.seats[b.seat]?.handCount ?? 0) > 0 ? 1 : 0;
    return sum + (worth * (b.kind === 'city' ? 2 : 1) + card) * weight(p, b.seat);
  }, 0);
  return hurt - 3 * ownLoss(p, hex);
}

function pirateValue(p: Position, hex: HexId | null): number {
  if (hex === null) return -1;
  const ships = p.view.pieces.ships ?? {};
  let value = 0;
  for (const edge of topologyOf(p.view.board).hexEdges[hex] ?? []) {
    const owner = ships[edge];
    if (owner === p.seat) value -= 8;
    else if (owner !== undefined) value += 2 * weight(p, owner);
  }
  if (pirateVictimsAt(p.view, hex).length > 0) value += 3;
  return value;
}

/** The robber on a good tile of the others; the pirate when there is no such tile and they sail. */
export function moveThief(p: Position, hints: GameHints): Action | null {
  const hex = best(hints.robberHexes, (h) => robberValue(p, h), p.random);
  const water = best(hints.pirateHexes, (h) => pirateValue(p, h), p.random);
  const onLand = hex === null ? -Infinity : robberValue(p, hex);
  const atSea = hints.pirateHexes.length === 0 ? -Infinity : pirateValue(p, water);
  if (atSea > 0 && onLand < GOOD_TILE) return { type: 'MOVE_PIRATE', hex: water };
  if (hex !== null) return { type: 'MOVE_ROBBER', hex };
  return hints.pirateHexes.length === 0 ? null : { type: 'MOVE_PIRATE', hex: water };
}

export function steal(p: Position, hints: GameHints): Action | null {
  const target = best(hints.stealTargets, (s) => p.view.seats[s]?.handCount ?? 0, p.random);
  return target === null ? null : { type: 'STEAL_FROM', seat: target };
}
