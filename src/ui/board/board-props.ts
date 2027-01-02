import type { GameView } from '@/engine';
import type { LitTile } from '../game/LitHex';
import type { ClassicPiece, Target, TargetPiece } from '../game/targets';

/**
 * What a screen tells the board, the same for the flat and the 3D one. `P` is what a tap can be about: an ordinary
 * game has no ships and no pirate, and its screens need not know of them.
 */
export interface BoardProps<P extends TargetPiece = ClassicPiece> {
  view: GameView;
  targets: readonly Target<P>[];
  /** The spot whose piece is shown as a preview. */
  chosen: Target<P> | null;
  /** The tile over which another player holds the robber (D-130), and the same for the pirate. */
  held?: string | null;
  heldPirate?: string | null;
  /** The edge of the ship that has been picked up to be moved. The view still has it there. */
  carried?: string | null;
  /** Tiles to outline. Spaces of the sea may be among them. */
  lit: readonly LitTile[];
  /** A 7 has been rolled: light runs around the island. */
  alarm: boolean;
  /** The spot that was tapped, or else the tile. Both are null for a tap on the sea. */
  onPick: (target: Target<P> | null, tile: string | null) => void;
  /** The route to light up, and what a tap on a road or ship does. Left out where they cannot be asked about. */
  route?: readonly string[];
  onRoad?: (edge: string) => void;
}
