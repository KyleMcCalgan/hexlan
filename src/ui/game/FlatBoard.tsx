import type { BoardProps } from '../board/board-props';
import { Board } from './Board';
import { FlatSurface } from './FlatSurface';
import type { ClassicPiece, TargetPiece } from './targets';

interface FlatBoardProps<P extends TargetPiece> extends BoardProps<P> {
  /** Height taken at the bottom of an upright screen. Null sideways. The same as for the 3D board. */
  room: number | null;
}

/** The flat board behind the controls, for devices that cannot draw the 3D one, or for who prefers it. */
export function FlatBoard<P extends TargetPiece = ClassicPiece>({
  room,
  ...board
}: FlatBoardProps<P>) {
  return (
    <div className="contents" data-upright={room !== null}>
      <FlatSurface view={board.view} targets={board.targets} room={room}>
        {(turned) => <Board {...board} turned={turned} />}
      </FlatSurface>
    </div>
  );
}
