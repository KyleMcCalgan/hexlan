import { paintDistance } from '@/session';

/*
 * The colours of the ground on the board. The interface takes no values from the 3D board, so this is a copy of the
 * painted grounds in src/board3d/GroundPattern.ts, which a unit test keeps the same. The desert has no painting: its
 * colour, like that of the sea, was read from a screenshot.
 */
export const LAND = {
  timber: '#186d58',
  fleece: '#89b038',
  grain: '#f0d17b',
  clay: '#a04e2e',
  stone: '#4d5057',
  barren: '#e2bf78',
} as const;
export const SEA = '#1871c1';
/** The border between two tiles. */
export const SAND = '#d9c56a';

/** Nearer than this to the land, a piece is hard to make out. Set by looking at houses and roads on the board. */
const LAND_LIMIT = 0.08;
/** Pieces only ever stand at the edge of the sea. The classic blue, 0.056 away from it, is easy to see there. */
const SEA_LIMIT = 0.05;

/** Only a warning: such a colour can still be chosen. */
export function isHardToSee(paint: string): boolean {
  return (
    paintDistance(paint, SEA) < SEA_LIMIT ||
    Object.values(LAND).some((ground) => paintDistance(paint, ground) < LAND_LIMIT)
  );
}
