import type { GameView, Terrain } from '@/engine';

type Harbours = GameView['board']['harbours'];
type SeatNumber = 1 | 2 | 3 | 4;

/**
 * The positions the rulebook shows, as plain data with the ids of the board. tests/ui/help.test.ts puts each one into
 * the engine, so what a picture calls allowed, forbidden or five roads long is what the engine says.
 */
export interface Position {
  hexes: Record<string, readonly [Terrain, number | null]>;
  roads?: Record<string, SeatNumber>;
  buildings?: Record<string, readonly [SeatNumber, 'settlement' | 'city']>;
  /** Tiles of water, with ships on their edges and the pirate. */
  sea?: readonly string[];
  ships?: Record<string, SeatNumber>;
  pirate?: string;
  harbours?: Harbours;
  robber?: string;
  /** Corners and edges with a tick or a cross. */
  yes?: readonly string[];
  no?: readonly string[];
  /** Roads with a number on them. */
  count?: readonly string[];
  /** Cards a place receives: a line of text beside a corner. */
  gains?: Record<string, string>;
  /** Outlined tiles. */
  lit?: readonly string[];
}

const FOUR = {
  'h0,0': ['forest', 9],
  'h1,0': ['hills', 5],
  'h0,1': ['fields', 10],
  'h1,1': ['pasture', 4],
} satisfies Position['hexes'];

const SEVEN = {
  'h0,-1': ['pasture', 4],
  'h1,-1': ['forest', 11],
  'h-1,0': ['hills', 9],
  'h0,0': ['mountains', 3],
  'h1,0': ['fields', 6],
  'h-1,1': ['fields', 5],
  'h0,1': ['forest', 10],
} satisfies Position['hexes'];

/** A strait between the big island and a small one with gold. */
const STRAIT = {
  hexes: { 'h0,0': ['forest', 9], 'h-1,1': ['pasture', 4], 'h2,0': ['gold', 5] },
  sea: ['h1,0', 'h0,1', 'h1,1'],
} satisfies Pick<Position, 'hexes' | 'sea'>;

const CHAIN = ['e0,0NE', 'e0,0E', 'e0,0SE', 'e-1,1NE', 'e-1,0E'] as const;
const LONG = {
  ...Object.fromEntries(CHAIN.map((e) => [e, 1 as const])),
  'e0,1NE': 1,
} satisfies Position['roads'];

export const POSITIONS = {
  setup: {
    hexes: { 'h0,0': ['forest', 9], 'h1,0': ['hills', 5], 'h0,1': ['fields', 10] },
    roads: { 'e0,1NE': 1 },
    buildings: { 'v0,1N': [1, 'settlement'] },
  },
  production: {
    hexes: {
      'h0,0': ['fields', 8],
      'h-1,0': ['hills', 5],
      'h1,0': ['forest', 3],
    },
    buildings: { 'v0,0N': [1, 'settlement'], 'v0,0S': [2, 'city'] },
    lit: ['h0,0'],
    gains: { 'v0,0N': '+1', 'v0,0S': '+2' },
  },
  distance: {
    hexes: FOUR,
    roads: { 'e0,1NE': 1, 'e1,0SE': 1 },
    buildings: { 'v0,1N': [1, 'settlement'] },
    no: ['v1,-1S', 'v0,0S', 'v1,0S'],
    yes: ['v1,1N'],
  },
  blocked: {
    hexes: FOUR,
    roads: { 'e0,0NE': 1, 'e0,0E': 1 },
    buildings: { 'v0,0N': [1, 'settlement'], 'v0,1N': [2, 'settlement'] },
    no: ['e0,0SE', 'e0,1NE'],
    yes: ['e1,-1SE'],
  },
  longest: {
    hexes: SEVEN,
    roads: LONG,
    buildings: { 'v0,0N': [1, 'settlement'] },
    count: CHAIN,
  },
  cut: {
    hexes: SEVEN,
    roads: { ...LONG, 'e-1,1E': 2 },
    buildings: { 'v0,0N': [1, 'settlement'], 'v0,0S': [2, 'settlement'] },
    count: CHAIN.slice(0, 3),
  },
  harbour: {
    hexes: { 'h0,0': ['hills', 6], 'h1,0': ['pasture', 9], 'h2,0': ['fields', 4] },
    harbours: [
      { edge: 'e0,-1SE', kind: 'generic' },
      { edge: 'e2,-1SE', kind: 'wool' },
    ],
    yes: ['v0,-1S', 'v0,0N'],
  },
  robber: {
    hexes: {
      'h0,0': ['fields', 8],
      'h-1,0': ['mountains', 10],
      'h1,0': ['pasture', 5],
    },
    buildings: { 'v0,0N': [2, 'settlement'], 'v0,0S': [3, 'city'] },
    robber: 'h0,0',
  },
  ships: {
    ...STRAIT,
    buildings: { 'v0,1N': [1, 'settlement'] },
    ships: { 'e0,1NE': 1, 'e1,0SE': 1 },
    yes: ['e1,0E', 'e1,1NE'],
    no: ['e-1,1NE'],
  },
  pirate: {
    ...STRAIT,
    buildings: { 'v0,1N': [2, 'settlement'] },
    ships: { 'e0,1NE': 2, 'e1,0SE': 2 },
    pirate: 'h1,0',
    no: ['e1,0E'],
    yes: ['e1,1NE'],
  },
} satisfies Record<string, Position>;
