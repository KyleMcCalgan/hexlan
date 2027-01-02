// Colours for the prototype. These are deliberately our own palette and not a copy of any other
// game's colour-to-resource mapping. The terrain colours mirror scripts/blender/palette.py (the GLB
// models carry their own colours; these values are for the greybox fallback and for code-made parts).
import type { Terrain } from './layout';

export const TERRAIN_COLOUR: Record<Terrain, { top: number; accent: number }> = {
  timber: { top: 0x58a27c, accent: 0x1d6a57 },
  fleece: { top: 0xa6d88c, accent: 0xfbf6ea },
  grain: { top: 0xebba48, accent: 0xc2832a },
  clay: { top: 0xcf7a6e, accent: 0xb5523f },
  stone: { top: 0x8d96bd, accent: 0x59607f },
  barren: { top: 0xdcc285, accent: 0x80786d },
  gold: { top: 0xd8b04a, accent: 0xf6dc7a },
  fog: { top: 0xa9bfcc, accent: 0xe8f0f4 },
};

/** A tile in fog (FogTile.ts): ground, clouds and the light that seems to come through them. */
export const MIST = {
  ground: 0x8fabbd,
  middle: 0xc3d3dd,
  cloud: 0xe6eef3,
  glow: 0x9fb7c6,
} as const;

/** The colour of a piece that comes without one of its own: the prototype's, and the classic four of the game. */
export const SEAT_COLOUR = [0x2f62d8, 0xe2502b, 0xd0409a, 0xf1ede0] as const;

/** Plain blue behind the board. */
export const BACKDROP = 0x2f9be6;
export const SEA = { shallow: 0x62cdd0, deep: 0x1a74a0, horizon: 0x2b86ae } as const;
export const EARTH = 0x7a5c45;
export const ROCK = 0x6f7480;
export const SAND = 0xe9d9ac;
export const BRASS = 0xc9a24a;

/** Water level used with the sculpted island (scripts/blender/environment.py SEA_LEVEL). */
export const SEA_LEVEL = -0.95;
/** Water level used with the greybox island. */
export const GREYBOX_SEA_LEVEL = -0.25;
