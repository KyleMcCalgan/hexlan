/** Why a tile is lit: it pays out, the robber came to it, it can be or has been chosen, or its card is open. */
export type HexLook = 'gain' | 'robber' | 'choice' | 'chosen' | 'info';
export interface LitTile {
  id: string;
  look: HexLook;
  /** Cards come from it right now: the rest of the board is dimmed. */
  pays?: boolean;
}

/** The glowing outline of a tile. The 3D board moves the points itself, so there they are left out. */
export function LitHex({ tile, points }: { tile: LitTile; points?: string }) {
  return (
    <g className={`lit lit-${tile.look}`} data-lit={tile.id} data-look={tile.look}>
      <polygon className="lit-halo" points={points} />
      <polygon className="lit-edge" points={points} />
    </g>
  );
}
