// The robber goes where it costs the other player little, never on its own tiles if that can be helped.
import { legalRobberHexes, topologyOf, type Action, type HexId } from '../../engine';
import type { Position } from '../position';
import { best, pips } from '../shared';

/** What the tile costs: the ways to roll it, for each card it brings. */
function loss(p: Position, hex: HexId, own: boolean): number {
  const worth = pips(p.view.board.hexes[hex]?.token);
  return (topologyOf(p.view.board).hexVertices[hex] ?? []).reduce((sum, v) => {
    const b = p.view.pieces.buildings[v];
    if (b === undefined || (b.seat === p.seat) !== own) return sum;
    return sum + worth * (b.kind === 'city' ? 2 : 1);
  }, 0);
}

export function moveRobber(p: Position): Action | null {
  const all = legalRobberHexes(p.facts, p.seat);
  const clean = all.filter((h) => loss(p, h, true) === 0);
  const open = clean.length > 0 ? clean : all;
  // Somebody to take a card from, when there is one; of those tiles the one that hurts least.
  const touched = open.filter((h) => loss(p, h, false) > 0);
  const hex = best(
    touched.length > 0 ? touched : open,
    (h) => -loss(p, h, false) - 100 * loss(p, h, true),
    p.random,
  );
  return hex === null ? null : { type: 'MOVE_ROBBER', hex };
}
