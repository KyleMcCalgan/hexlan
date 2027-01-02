import type { GameMap, GameRecord } from '@/engine';
import { fogOfMap } from '@/session';

/** What the list needs to know of a map on this device; `useMapStore` has more. */
export interface KeptMap {
  id: string;
  map: GameMap;
  favourite: boolean;
  received: boolean;
  createdAt: number;
}

export const MAP_ORDERS = ['newest', 'played', 'name'] as const;
export type MapOrder = (typeof MAP_ORDERS)[number];

export interface MapFilter {
  search: string;
  /** Only maps with every one of these. */
  tags: readonly string[];
  favourites: boolean;
  order: MapOrder;
}
export const NO_FILTER: MapFilter = { search: '', tags: [], favourites: false, order: 'newest' };

/** How a text is compared: without case, accents and extra spaces. */
const plain = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

export const sameTag = (a: string, b: string): boolean => plain(a) === plain(b);
export const hasTag = (tags: readonly string[], tag: string): boolean =>
  tags.some((x) => sameTag(x, tag));

/** A tag as it is stored: tidy, and spelled like the one that is there already. Null when nothing is left. */
export function tidyTag(text: string, known: readonly string[]): string | null {
  const tag = text.trim().replace(/\s+/g, ' ');
  return tag === '' ? null : (known.find((k) => sameTag(k, tag)) ?? tag);
}

const byName = (a: string, b: string): number =>
  a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

/** Every tag of these maps once, the most used first. */
export function tagsInUse(maps: readonly KeptMap[]): string[] {
  const found = new Map<string, { tag: string; n: number }>();
  for (const { map } of maps)
    for (const tag of map.tags) {
      const entry = found.get(plain(tag)) ?? { tag, n: 0 };
      entry.n += 1;
      found.set(plain(tag), entry);
    }
  return [...found.values()].sort((a, b) => b.n - a.n || byName(a.tag, b.tag)).map((x) => x.tag);
}

/** The id of the map of a finished game, or null. The rules in a record may come from any version of the app. */
function playedMap({ rules }: GameRecord): string | null {
  const field = (from: unknown, key: string): unknown =>
    typeof from === 'object' && from !== null ? Reflect.get(from, key) : undefined;
  const id = field(field(rules.board, 'map'), 'id');
  return typeof id === 'string' ? id : null;
}

/** How often each map was played to the end, by its id. */
export function playCounts(games: readonly GameRecord[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const game of games) {
    const id = playedMap(game);
    if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** The maps to show, in order. A tag that no map has any more does not hide everything. */
export function listMaps<T extends KeptMap>(
  maps: readonly T[],
  filter: MapFilter,
  plays: ReadonlyMap<string, number>,
): T[] {
  const words = plain(filter.search).split(' ');
  const known = tagsInUse(maps);
  const tags = filter.tags.filter((tag) => hasTag(known, tag));
  const newest = (a: T, b: T) => b.createdAt - a.createdAt || byName(a.map.name, b.map.name);
  const order: Record<MapOrder, (a: T, b: T) => number> = {
    newest,
    played: (a, b) => (plays.get(b.id) ?? 0) - (plays.get(a.id) ?? 0) || newest(a, b),
    name: (a, b) => byName(a.map.name, b.map.name) || newest(a, b),
  };
  return maps
    .filter(({ map, favourite }) => {
      const name = plain(map.name);
      return (
        (favourite || !filter.favourites) &&
        words.every((w) => name.includes(w)) &&
        tags.every((tag) => hasTag(map.tags, tag))
      );
    })
    .sort(order[filter.order]);
}

/** A free name for a copy: "Two bays" gives "Two bays 2", and then "Two bays 3". */
export function copyName(name: string, taken: readonly string[], maxLength: number): string {
  const base = name.trim().replace(/ \d{1,3}$/, '');
  for (let n = 2; ; n += 1) {
    const end = ` ${n}`;
    const next = base.slice(0, maxLength - end.length).trimEnd() + end;
    if (!taken.some((x) => plain(x) === plain(next))) return next;
  }
}

/** True when a map with this very shape and fog is in the collection, whatever it is called there. */
export function isKept(maps: readonly KeptMap[], map: GameMap): boolean {
  const shape = (m: GameMap) =>
    [
      [...m.tiles].sort(),
      [...m.ports].sort(),
      [...fogOfMap(m)].sort(),
      m.fog?.tiles === true,
      m.fog?.numbers === true,
    ].join(' ');
  const wanted = shape(map);
  return maps.some((m) => shape(m.map) === wanted);
}
