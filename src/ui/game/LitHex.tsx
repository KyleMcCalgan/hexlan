/** Why a tile is lit: it pays out, the robber came to it, or it can be or has been chosen. */
export type HexLook = 'gain' | 'robber' | 'choice' | 'chosen';
export interface LitTile {
  id: string;
  look: HexLook;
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
