import type { GameView, SeatId } from '@/engine';
import { paintDistance } from '@/session';
import type { Paints } from './seat-paints';

// What the pieces of an owner look like. A game for two with the Seas rules has two neutral colours as well: pieces of
// seats where nobody sits (ADR-016), in muted paints that no player has.

export interface OwnerLook {
  /** The number of the player's shape. For a neutral colour it means nothing: use `paint`. */
  seat: 1 | 2 | 3 | 4;
  /** `#rrggbb`. */
  paint: string;
  /** Null for a player. Neutral pieces carry one light band, or two, so that they differ by more than their paint. */
  mark: 1 | 2 | null;
}

/** Ash, driftwood, slate, charred wood and lichen: enough to leave two that the players are not near to. */
const MUTED = ['#c4c0b6', '#8a6e56', '#66727f', '#2f2a2c', '#9aa78c'] as const;

const SEATS: readonly SeatId[] = ['s0', 's1', 's2', 's3'];
const SHAPE = { c1: 1, c2: 2, c3: 3, c4: 4 } as const;

/** The two muted paints that are furthest from the players' own and from each other. */
export function neutralPaints(players: readonly string[]): readonly [string, string] {
  let best: readonly [string, string] = [MUTED[0], MUTED[1]];
  let most = -1;
  for (const [i, a] of MUTED.entries())
    for (const b of MUTED.slice(i + 1)) {
      const near = Math.min(
        paintDistance(a, b),
        ...players.flatMap((p) => [paintDistance(a, p), paintDistance(b, p)]),
      );
      if (near <= most) continue;
      most = near;
      best = [a, b];
    }
  return best;
}

export function ownerLook(view: Pick<GameView, 'seats'>, paints: Paints, owner: SeatId): OwnerLook {
  const player = view.seats[owner];
  if (player !== undefined) {
    const seat = SHAPE[player.colour];
    return { seat, paint: paints[seat - 1] ?? paints[0], mark: null };
  }
  const taken = Object.values(view.seats).map((s) => paints[SHAPE[s.colour] - 1] ?? paints[0]);
  const first = SEATS.find((id) => view.seats[id] === undefined) === owner;
  return { seat: 1, paint: neutralPaints(taken)[first ? 0 : 1], mark: first ? 1 : 2 };
}
