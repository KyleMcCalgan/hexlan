import { describe, expect, it } from 'vitest';
import { gameMapSchema } from '../../src/engine';
import {
  NO_FILTER,
  copyName,
  isKept,
  listMaps,
  playCounts,
  tagsInUse,
  tidyTag,
  type KeptMap,
} from '../../src/ui/maps/list';
import { thumbOf } from '../../src/ui/maps/thumb';
import { SHAPES, drawnMap } from '../kit/map-kit';
import { gameRecord } from '../kit/record-kit';

const entry = (id: string, name: string, tags: string[], over: Partial<KeptMap> = {}): KeptMap => ({
  id: id.repeat(22),
  map: drawnMap(id, name, SHAPES.tiny, 2, { tags }),
  favourite: false,
  received: false,
  createdAt: 0,
  ...over,
});
const maps = [
  entry('a', 'Two bays', ['small', 'islands'], { createdAt: 3 }),
  entry('b', 'Área 10', ['Small'], { createdAt: 1, favourite: true }),
  entry('c', 'area 9', ['big', 'islands'], { createdAt: 2 }),
];
const none = new Map<string, number>();
const names = (filter: Partial<typeof NO_FILTER>, plays = none) =>
  listMaps(maps, { ...NO_FILTER, ...filter }, plays).map((m) => m.map.name);

describe('the list of maps', () => {
  it('searches names without case and accents, word by word', () => {
    expect(names({ search: ' AREA ' })).toEqual(['area 9', 'Área 10']);
    expect(names({ search: 'bays two' })).toEqual(['Two bays']);
    expect(names({ search: 'x' })).toEqual([]);
  });

  it('shows only maps with every chosen tag, and only favourites', () => {
    expect(names({ tags: ['small'] })).toEqual(['Two bays', 'Área 10']);
    expect(names({ tags: ['small', 'islands'] })).toEqual(['Two bays']);
    expect(names({ favourites: true })).toEqual(['Área 10']);
    // The last map with this tag has lost it meanwhile.
    expect(names({ tags: ['gone'] })).toHaveLength(3);
  });

  it('sorts by age, by games played and by name', () => {
    expect(names({})).toEqual(['Two bays', 'area 9', 'Área 10']);
    expect(names({ order: 'name' })).toEqual(['area 9', 'Área 10', 'Two bays']);
    const plays = new Map([['b'.repeat(22), 2]]);
    expect(names({ order: 'played' }, plays)).toEqual(['Área 10', 'Two bays', 'area 9']);
  });

  it('counts the games on each map, whatever a record says', () => {
    const on = (n: number, board: unknown) => gameRecord(n, [null, null], 0, { rules: { board } });
    const counts = playCounts([
      on(1, { map: { id: 'm1', name: 'Bay' } }),
      on(2, { map: { id: 'm1', name: 'Renamed' } }),
      on(3, { map: { id: 7 } }),
      on(4, { map: null }),
      on(5, 'random'),
      gameRecord(6, [null, null]),
    ]);
    expect([...counts]).toEqual([['m1', 2]]);
  });

  it('knows every tag once and keeps its spelling', () => {
    expect(tagsInUse(maps)).toEqual(['islands', 'small', 'big']);
    expect(tidyTag('  QUICK   game ', ['quick game'])).toBe('quick game');
    expect(tidyTag(' Two  words ', [])).toBe('Two words');
    expect(tidyTag('  ', [])).toBeNull();
  });

  it('names a copy so that nothing has its name', () => {
    expect(copyName('Two bays', ['Two bays'], 40)).toBe('Two bays 2');
    expect(copyName('Two bays 2', ['Two bays', 'two bays 2'], 40)).toBe('Two bays 3');
    expect(copyName('x'.repeat(40), [], 40)).toBe(`${'x'.repeat(38)} 2`);
  });

  it('knows a map by its shape', () => {
    const [first] = maps;
    if (first === undefined) throw new Error('no map');
    expect(isKept(maps, { ...first.map, id: 'z'.repeat(22), name: 'Else' })).toBe(true);
    expect(isKept(maps, { ...first.map, ports: [] })).toBe(false);
  });
});

describe('the picture of a map', () => {
  const box = (viewBox: string) => viewBox.split(' ').map(Number);

  it.each(Object.entries(SHAPES))('shows all of %s', (_, tiles) => {
    const map = drawnMap('a', 'Map', tiles, 6);
    expect(gameMapSchema.safeParse(map).success).toBe(true);
    const thumb = thumbOf(map);
    const [x = 0, y = 0, w = 0, h = 0] = box(thumb.viewBox);
    expect(thumb.land.join('').match(/M/g)).toHaveLength(tiles.length);
    expect(thumb.harbours).toHaveLength(map.ports.length);
    const corners = [...thumb.land.join('').matchAll(/(-?[\d.]+),(-?[\d.]+)/g)];
    const points = corners.map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
    for (const p of [...points, ...thumb.harbours.map((s) => s.at)]) {
      expect(p.x).toBeGreaterThan(x);
      expect(p.x).toBeLessThan(x + w);
      expect(p.y).toBeGreaterThan(y);
      expect(p.y).toBeLessThan(y + h);
    }
    // Every sign stands on the water: farther than a tile's inner radius from the middle of all land.
    for (const { at } of thumb.harbours)
      for (const id of map.tiles) {
        const [q = 0, r = 0] = id.slice(1).split(',').map(Number);
        const middle = { x: 10 * Math.sqrt(3) * (q + r / 2), y: 15 * r };
        expect(Math.hypot(at.x - middle.x, at.y - middle.y)).toBeGreaterThan(8.7);
      }
  });

  it('draws small islands small, and nothing at all without trouble', () => {
    expect(thumbOf({ tiles: ['h0,0'], ports: [] }).viewBox).toBe('-56.0 -42.0 112.0 84.0');
    expect(thumbOf({ tiles: [], ports: [] }).viewBox).toBe('-56.0 -42.0 112.0 84.0');
  });
});
