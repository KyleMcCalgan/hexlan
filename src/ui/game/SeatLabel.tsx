import type { GameView, SeatId } from '@/engine';
import { SeatBadge } from '../board/SeatMarker';
import { ComputerSign } from '../opponent/ComputerSign';
import { colourIndex, neutralNumber, seatName } from './format';

/** Shape, colour and name of a player, for lists and tables. */
export function SeatLabel({
  view,
  seat,
  size = 20,
}: {
  view: GameView;
  seat: SeatId;
  size?: number;
}) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1 align-middle font-extrabold">
      {view.seats[seat] === undefined ? (
        <span className="neutral-badge" data-n={neutralNumber(view, seat)} />
      ) : (
        <SeatBadge seat={colourIndex(view.seats[seat].colour)} size={size} />
      )}
      <ComputerSign seat={seat} size={size} />
      <span className="truncate">{seatName(view, seat)}</span>
    </span>
  );
}
