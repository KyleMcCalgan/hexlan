import { SeatMarker } from '../board/SeatMarker';
import type { Seat } from '../board/preview-data';

const LETTER: Record<Seat, string> = { 1: 'A', 2: 'B', 3: 'C', 4: 'D' };

interface PlayerBadgeProps {
  seat: Seat;
  name: string;
}

/** Colour, shape and letter together, so players are distinguishable without colour vision. */
export function PlayerBadge({ seat, name }: PlayerBadgeProps) {
  return (
    <span className="inline-flex min-h-9 items-center gap-2 rounded-sm border border-ink-900/20 bg-paper-50 px-2">
      <svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true">
        <SeatMarker seat={seat} x={0} y={0} r={7} />
      </svg>
      <span className="font-bold">{LETTER[seat]}</span>
      <span>{name}</span>
    </span>
  );
}
