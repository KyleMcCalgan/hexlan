// Upright, a big drawn map has tiles too small for a finger: a first tap comes closer and the second one chooses
// (D-087). The same on the 3D board and on the flat one.

/** Tiles smaller than this (centre to corner, CSS pixels) are too close together for a finger. */
export const TINY = 28;
/** The size of a tile after the tap that comes closer. */
export const CLOSE = 42;
/** A long board is shown a quarter turned on an upright screen when that makes its tiles this much larger. */
export const TURN_GAIN = 1.15;
