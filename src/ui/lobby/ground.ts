import { paintDistance } from '@/session';

/*
 * The colours of the ground on the board. A copy of TERRAIN_COLOUR `top`, SEA and BACKDROP in
 * src/board3d/palette.ts, because the interface takes no values from the 3D board; a unit test keeps them the same.
 */
export const LAND = {
  timber: '#58a27c',
  fleece: '#a6d88c',
  grain: '#ebba48',
  clay: '#cf7a6e',
  stone: '#8d96bd',
  barren: '#dcc285',
} as const;
export const WATER = {
  shallow: '#62cdd0',
  deep: '#1a74a0',
  horizon: '#2b86ae',
  backdrop: '#2f9be6',
} as const;
export const SAND = '#e9d9ac';

/** Nearer than this to a ground colour, a piece is hard to make out. Set by looking at the preview. */
export const GROUND_LIMIT = 0.08;

/** Only a warning: such a colour can still be chosen. */
export function isHardToSee(paint: string): boolean {
  return [...Object.values(LAND), ...Object.values(WATER)].some(
    (ground) => paintDistance(paint, ground) < GROUND_LIMIT,
  );
}
