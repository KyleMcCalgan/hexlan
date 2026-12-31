import type { GameMap, MapShape } from '../engine';
import { centredShape, suggestSupplies } from '../engine';

/**
 * The shapes a daily island can have (docs/06-application-features/daily-island.md). `#` is land; every row is shifted by
 * half a tile against the next. The harbours were placed by the map editor and then written down, so that no change of
 * the editor moves them. A shape never changes once released: the island of a past day would become another one.
 */
const DRAWN = {
  ring: {
    name: 'The Ring',
    land: ['   # # #', '  # # # #', ' # #   # #', '  # # # #', '   # # #'],
    ports: 'e-1,-2E e-1,3NE e-2,-1SE e-2,2SE e-3,1E e1,-2NE e1,1SE e2,-2E e2,0NE',
  },
  long: {
    name: 'The Long Island',
    land: [' # # # # # # #', '# # # # # # # #', '   # # # #'],
    ports: 'e-1,-1NE e-2,-2SE e-2,2NE e-4,-1E e-4,0SE e-4,2NE e0,1SE e1,-1NE e2,0SE e3,-2SE e3,0E',
  },
  bay: {
    name: 'The Bay',
    land: ['   # # # #', '  # # # # #', ' # #     # #', '# #       # #', ' # #     # #'],
    ports:
      'e-1,-1SE e-2,-2E e-3,2NE e-4,0E e-4,3NE e-5,2NE e0,-3SE e0,0NE e0,1E e0,2SE e1,-2NE e1,2E e2,-1NE e2,0E',
  },
  hourglass: {
    name: 'The Hourglass',
    land: ['# # # #', ' # # #', '  # #', '   #', '  # #', ' # # #', '# # # #'],
    ports:
      'e-1,-1E e-1,-3E e-1,0SE e-2,3SE e-3,2E e-4,4NE e0,1NE e0,2E e0,3SE e1,-1E e1,-4SE e2,-3NE e3,-3E',
  },
  twins: {
    name: 'The Twins',
    land: ['  # #       # #', ' # # #     # # #', '# # #     # # #', ' # #       # #'],
    ports:
      'e-1,-1E e-1,-2NE e-2,-3SE e-3,1E e-4,-1E e-4,1SE e-5,1NE e0,0E e0,2NE e2,-2E e2,1SE e3,0E e4,-1NE e4,-3SE',
  },
  star: {
    name: 'The Star',
    land: ['   #', '# # # #', ' # # #', '# # # #', '   #'],
    ports: 'e-1,-1NE e-1,2E e-2,0NE e-2,2E e-3,1E e1,-2NE e1,1SE e2,-1SE e2,-2SE',
  },
  triangle: {
    name: 'The Triangle',
    land: ['     #', '    # #', '   # # #', '  # # # #', ' # # # # #', '# # # # # #'],
    ports: 'e-1,-2E e-1,2SE e-2,-1SE e-3,3NE e-4,1E e-5,3NE e0,3NE e1,-2E e1,-3NE e1,0NE e1,2NE',
  },
  lakes: {
    name: 'Two Lakes',
    land: ['  # # # #', ' # #   # #', '# # # # # #', ' # #   # #', '  # # # #'],
    ports: 'e-1,-2NE e-1,3NE e-2,-2SE e-3,3NE e-4,0E e-4,2E e1,-2NE e1,1SE e2,-2E e2,0E',
  },
  ridge: {
    name: 'The Ridge',
    land: ['# # #', ' # # #', '    # # #', '     # # #', '        # # #', '         # # #'],
    ports:
      'e-1,-3NE e-1,1E e-1,3NE e-2,-1NE e-2,-4SE e-2,0E e-3,-2E e0,-2NE e1,-2SE e1,0NE e1,2SE e2,0SE e2,2E',
  },
  tiny: {
    name: 'The Tiny Island',
    land: [' # # #', '# # # #', ' # # #'],
    ports: 'e-1,-1NE e-2,-1SE e-2,2NE e-3,1E e0,1SE e1,-1NE e1,0E',
  },
  big: {
    name: 'The Great Island',
    land: [
      '   # # # #',
      '  # # # # #',
      ' # # # # # #',
      '# # # # # # #',
      ' # # # # # #',
      '  # # # # #',
      '   # # # #',
    ],
    ports:
      'e-1,-3E e-1,4NE e-2,-2SE e-2,3SE e-4,0E e-4,2NE e-4,3E e1,-3NE e1,2SE e2,1E e3,-1E e3,-2NE e3,-4SE',
  },
} as const satisfies Record<string, { name: string; land: readonly string[]; ports: string }>;

export type DailyShape = keyof typeof DRAWN;
export const DAILY_SHAPES = Object.keys(DRAWN) as DailyShape[];

function shapeOf({ land, ports }: { land: readonly string[]; ports: string }): MapShape {
  const cells = land.flatMap((row, r) =>
    Array.from(row).flatMap((c, i) => (c === '#' ? [{ r, twice: i - r }] : [])),
  );
  // The first tile says which columns are whole ones.
  const odd = Math.abs((cells[0]?.twice ?? 0) % 2);
  const tiles = cells.map(({ r, twice }) => `h${String((twice - odd) / 2)},${String(r)}`);
  // The harbours are written down for the land when it is in the middle.
  return { tiles: centredShape({ tiles, ports: [] }).tiles, ports: ports.split(' ') };
}

/** The map of a shape, as a game takes it. Its id and name are the same on every phone, like those of a drawn map. */
export function dailyMap(shape: DailyShape): GameMap & Required<Pick<GameMap, 'supplies'>> {
  const land = shapeOf(DRAWN[shape]);
  return {
    id: `daily-${shape}-`.padEnd(22, '0'),
    name: DRAWN[shape].name,
    author: '',
    tags: [],
    ...land,
    supplies: suggestSupplies(land.tiles.length),
  };
}
