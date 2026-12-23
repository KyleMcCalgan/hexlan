import { STANDARD_HEXES, centredShape, freePortPlaces, type GameMap } from '../../src/engine';

/** Hexes drawn as text: one row a line, `#` for land, shifted half a tile on every odd line. */
export function land(...rows: string[]): string[] {
  return rows.flatMap((row, r) =>
    Array.from(row).flatMap((c, i) => (c === '#' ? [`h${i - Math.floor(r / 2)},${r}`] : [])),
  );
}

/** A valid map with up to `ports` harbours spread along its coast. */
export function drawnMap(
  id: string,
  name: string,
  tiles: readonly string[],
  ports: number,
  over: Partial<GameMap> = {},
): GameMap {
  const chosen: string[] = [];
  for (let n = 0; n < ports; n += 1) {
    const free = freePortPlaces({ tiles: [...tiles], ports: chosen });
    const next = free[(n * 5) % Math.max(1, free.length)];
    if (next !== undefined) chosen.push(next);
  }
  return {
    id: id.repeat(22),
    name,
    author: 'Ana',
    tags: [],
    ...centredShape({ tiles: [...tiles], ports: chosen }),
    ...over,
  };
}

export const SHAPES = {
  standard: [...STANDARD_HEXES],
  islands: land('###...###', '###...##', '...##....', '##.##.###', '##....###'),
  lake: land('.####.', '######', '##..###', '######', '.####.'),
  large: land(
    '..#######',
    '#########',
    '##########',
    '####..####',
    '##########',
    '########.',
    '..######.',
  ),
  snake: land('####.......', '...##......', '....###....', '......####.', '.........##'),
  tiny: land('.###', '####', '.###'),
};
