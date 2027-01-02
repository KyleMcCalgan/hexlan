import type { GameView } from '@/engine';
import { Board } from './Board';
import { FlatSurface } from './FlatSurface';
import type { LitTile } from './LitHex';
import type { AnyTarget } from './targets';

interface FlatBoardProps {
  view: GameView;
  targets: readonly AnyTarget[];
  /** The spot whose piece is shown as a preview. */
  chosen: AnyTarget | null;
  /** The tile over which another player holds the robber. */
  held?: string | null;
  /** The edge of the ship that has been picked up to be moved. */
  carried?: string | null;
  lit: readonly LitTile[];
  /** A 7 has been rolled: light runs around the island. */
  alarm: boolean;
  /** Height taken at the bottom of an upright screen. Null sideways. The same as for the 3D board. */
  room: number | null;
  /** The spot that was tapped, or else the tile. Both are null for a tap on the sea. */
  onPick: (target: AnyTarget | null, tile: string | null) => void;
  /** The route to light up, and what a tap on a road piece does. Left out where roads cannot be asked about. */
  route?: readonly string[];
  onRoad?: (edge: string) => void;
}

/** The flat board behind the controls, for devices that cannot draw the 3D one, or for who prefers it. */
export function FlatBoard({ room, ...board }: FlatBoardProps) {
  return (
    <div className="contents" data-upright={room !== null}>
      <FlatSurface view={board.view} targets={board.targets} room={room}>
        {(turned) => <Board {...board} turned={turned} />}
      </FlatSurface>
    </div>
  );
}
