// How the pictures of the flat board are taken, and therefore where they go on it. Shared by the board and by the tool
// that takes them (tools/make-tile-pictures.mjs), so that the two cannot drift apart. Pure numbers, in tile sizes
// (centre to corner = 1), measured from the point the picture belongs to.

/** How far a thing of height 1 leans up the picture: everything keeps its place on the ground, only heights lean. */
export const LEAN = 0.55;

export interface PictureBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A tile, around its middle. Wide enough for both ways round, high enough for the trees and rocks. */
export const TERRAIN_BOX: PictureBox = { left: -1, right: 1, top: -1.4, bottom: 1.2 };
/** A dock with its sign, around the middle of the tile's edge. */
export const HARBOUR_BOX: PictureBox = { left: -1.2, right: 1.2, top: -1.4, bottom: 1.2 };
/** The robber, around the spot he stands on. */
export const ROBBER_BOX: PictureBox = { left: -0.5, right: 0.5, top: -1.15, bottom: 0.3 };

/** The pirate, around the spot on the water where it lies. */
export const PIRATE_BOX: PictureBox = { left: -0.75, right: 0.75, top: -0.95, bottom: 0.55 };

/** The directions, in degrees clockwise from east, that a dock can point: six upright and six more turned. */
export const DOCK_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;
