// Colours for the prototype. These are deliberately our own palette and not a copy of any other
// game's colour-to-resource mapping. Final values come from the design tokens once the look is chosen.
import type { Terrain } from './layout';

export const TERRAIN_COLOUR: Record<Terrain, { top: number; accent: number }> = {
  timber: { top: 0x3f8f7a, accent: 0x1f5d4f },
  fleece: { top: 0xbfe3a8, accent: 0xf4f1e6 },
  grain: { top: 0xe8b84a, accent: 0xb9822a },
  clay: { top: 0xcf7a6e, accent: 0x9e4a45 },
  stone: { top: 0x8790b3, accent: 0x5c6488 },
  barren: { top: 0xead5a2, accent: 0xc9ac6a },
};

export const SEAT_COLOUR = [0x5a4fcf, 0xd55e00, 0xa65a8e, 0x333333] as const;

export const SEA = { shallow: 0x7fc6cf, deep: 0x2f7fa3 } as const;
export const EARTH = 0x7a5c45;
export const ROCK = 0x6f7480;
export const SAND = 0xe9d9ac;
export const BRASS = 0xc9a24a;
