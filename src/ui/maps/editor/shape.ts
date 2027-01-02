import type { EdgeId, GameMap, HexId, MapShape } from '@/engine';
import { MAP_LIMITS, buildingSpots, fogOfMap, freePortPlaces, topology } from '@/session';
import { edgeHexIds, parseHex } from '../../game/board-geometry';

// Drawing land and keeping harbours where they fit (D-084). Pure; the screen only passes taps and strokes on.

export const EMPTY: MapShape = { tiles: [], ports: [] };

/** What the editor changes of a map. Fog for the whole of an older map becomes fog on each of its tiles (D-131). */
export const shapeOf = (map: GameMap): MapShape =>
  withFog({ tiles: map.tiles, ports: map.ports }, fogOfMap(map));

/** Rows from top to bottom, and columns in half tiles because every row is shifted by half a tile against the next. */
export interface Room {
  top: number;
  bottom: number;
  left: number;
  right: number;
}
const place = (hex: HexId): { row: number; column: number } => {
  const { q, r } = parseHex(hex) ?? { q: 0, r: 0 };
  return { row: r, column: 2 * q + r };
};

/** Where land may still go without the map getting too wide. An empty map starts anywhere around the middle. */
export function roomFor(tiles: readonly HexId[]): Room {
  const rows = MAP_LIMITS.maxSpan - 1;
  const columns = 2 * rows;
  if (tiles.length === 0) return { top: -rows, bottom: rows, left: -columns, right: columns };
  const at = tiles.map(place);
  const row = at.map((p) => p.row);
  const column = at.map((p) => p.column);
  return {
    top: Math.max(...row) - rows,
    bottom: Math.min(...row) + rows,
    left: Math.max(...column) - columns,
    right: Math.min(...column) + columns,
  };
}

export function hasRoom(room: Room, hex: HexId): boolean {
  const { row, column } = place(hex);
  return row >= room.top && row <= room.bottom && column >= room.left && column <= room.right;
}

/** Every hex of a room, row by row. */
export function hexesOf(room: Room): HexId[] {
  const out: HexId[] = [];
  for (let row = room.top; row <= room.bottom; row += 1)
    for (let column = room.left; column <= room.right; column += 1)
      if ((column - row) % 2 === 0) out.push(`h${(column - row) / 2},${row}`);
  return out;
}

/** Why a stroke or a tap could not do all it was meant to. */
export type Stop = 'full' | 'wide' | 'manyPorts' | 'closePorts';

/** Adds or takes away land, one hex after the other, as far as a map may go. */
export function paint(
  tiles: readonly HexId[],
  hexes: readonly HexId[],
  land: boolean,
): { tiles: HexId[]; stopped: Stop | null } {
  if (!land) return { tiles: tiles.filter((h) => !hexes.includes(h)), stopped: null };
  const out = [...tiles];
  let stopped: Stop | null = null;
  for (const hex of hexes) {
    if (out.includes(hex)) continue;
    if (!hasRoom(roomFor(out), hex)) stopped = 'wide';
    else if (out.length >= MAP_LIMITS.maxTiles) stopped = 'full';
    else out.push(hex);
  }
  return { tiles: out, stopped };
}

/** These harbours without those that do not fit the land any more. */
export function withPorts(tiles: readonly HexId[], ports: readonly EdgeId[]): MapShape {
  const shape: MapShape = { tiles: [...tiles], ports: [] };
  const coast = new Set(topology(tiles).coast);
  for (const port of ports)
    if (coast.has(port) && freePortPlaces(shape).includes(port)) shape.ports.push(port);
  return shape;
}

/** This shape with fog on these tiles, as far as they are land. */
export function withFog({ tiles, ports }: MapShape, fogged: Iterable<HexId>): MapShape {
  const wanted = new Set(fogged);
  const on = tiles.filter((h) => wanted.has(h));
  return { tiles, ports, ...(on.length === 0 ? {} : { fogged: on }) };
}

/** A harbour more or less. The same shape when it cannot stand there. */
export function togglePort(shape: MapShape, edge: EdgeId): MapShape {
  if (shape.ports.includes(edge)) return { ...shape, ports: shape.ports.filter((p) => p !== edge) };
  if (shape.ports.length >= MAP_LIMITS.maxPorts || !freePortPlaces(shape).includes(edge))
    return shape;
  return { ...shape, ports: [...shape.ports, edge] };
}

/** The coasts out at sea, each as a walk around its island. The shores of lakes are left out. */
export function outerCoasts(tiles: readonly HexId[]): EdgeId[][] {
  const t = topology(tiles);
  const sea = openSea(tiles);
  const left = new Set(t.coast);
  const coasts: EdgeId[][] = [];
  for (const start of t.coast) {
    if (!left.has(start)) continue;
    const walk: EdgeId[] = [];
    let edge: EdgeId | undefined = start;
    while (edge !== undefined) {
      walk.push(edge);
      left.delete(edge);
      // Two coastal edges meet at every corner of the coast, so there is one way on.
      edge = (t.edgeVertices[edge] ?? [])
        .flatMap((v) => t.vertexEdges[v] ?? [])
        .find((e) => left.has(e));
    }
    if (edgeHexIds(start).some((h) => sea.has(h))) coasts.push(walk);
  }
  return coasts;
}

/** The hexes of water around the land that are not in a lake. */
function openSea(tiles: readonly HexId[]): Set<HexId> {
  const land = new Set(tiles);
  const at = tiles.map(place);
  const row = at.map((p) => p.row);
  const column = at.map((p) => p.column);
  const water = new Set(
    hexesOf({
      top: Math.min(...row) - 1,
      bottom: Math.max(...row) + 1,
      left: Math.min(...column) - 2,
      right: Math.max(...column) + 2,
    }).filter((h) => !land.has(h)),
  );
  const [first] = water;
  const sea = new Set<HexId>();
  const next = first === undefined ? [] : [first];
  for (let hex = next.pop(); hex !== undefined; hex = next.pop()) {
    if (sea.has(hex) || !water.has(hex)) continue;
    sea.add(hex);
    next.push(...around(hex));
  }
  return sea;
}

const around = (hex: HexId): HexId[] => {
  const { q, r } = parseHex(hex) ?? { q: 0, r: 0 };
  return [
    [1, 0],
    [-1, 0],
    [1, -1],
    [0, -1],
    [0, 1],
    [-1, 1],
  ].map(([dq = 0, dr = 0]) => `h${q + dq},${r + dr}`);
};

/** Nine harbours to thirty sides of coast, as on the standard island. */
const PORT_SHARE = 9 / 30;

/** Fills up with harbours, evenly around every island. Those that are there stay. */
export function addPorts(shape: MapShape): MapShape {
  const coasts = outerCoasts(shape.tiles);
  const length = coasts.reduce((sum, c) => sum + c.length, 0);
  const share = Math.min(PORT_SHARE, MAP_LIMITS.maxPorts / Math.max(1, length));
  return coasts.reduce(
    (now, coast) => alongCoast(now, coast, Math.round(coast.length * share)),
    shape,
  );
}

function alongCoast(shape: MapShape, coast: readonly EdgeId[], wanted: number): MapShape {
  let best = shape;
  const here = () => best.ports.filter((p) => coast.includes(p)).length;
  if (here() === 0 && wanted > 0) {
    // The same steps all around, begun where the most of them fit.
    for (let from = 0; from < coast.length / wanted; from += 1) {
      const tried = Array.from(
        { length: wanted },
        (_, i) => coast[(from + Math.floor((i * coast.length) / wanted)) % coast.length],
      ).reduce((now, edge) => (edge === undefined ? now : togglePort(now, edge)), shape);
      if (tried.ports.length > best.ports.length) best = tried;
    }
  }
  while (here() < wanted) {
    const edge = farthest(best, coast);
    const more = edge === undefined ? best : togglePort(best, edge);
    if (more === best) break;
    best = more;
  }
  return best;
}

/** The free place of a coast with the longest way to the next harbour. */
function farthest(shape: MapShape, coast: readonly EdgeId[]): EdgeId | undefined {
  const taken = coast.flatMap((e, i) => (shape.ports.includes(e) ? [i] : []));
  const free = new Set(freePortPlaces(shape));
  const away = (i: number) =>
    Math.min(
      ...taken.map((p) => Math.min(Math.abs(p - i), coast.length - Math.abs(p - i))),
      coast.length,
    );
  return coast
    .map((edge, i) => ({ edge, away: away(i) }))
    .filter((x) => free.has(x.edge))
    .sort((a, b) => b.away - a.away)[0]?.edge;
}

export const sameShape = (a: MapShape, b: MapShape): boolean =>
  [...a.tiles].sort().join() === [...b.tiles].sort().join() &&
  [...a.ports].sort().join() === [...b.ports].sort().join() &&
  [...(a.fogged ?? [])].sort().join() === [...(b.fogged ?? [])].sort().join();

/** Houses a player should find room for: as many as each has to build in the standard supplies. */
const HOUSES = 5;

/** The smallest number of players (2 to 4) this map is tight for; null when it has room for all. */
export function tightFor(tiles: readonly HexId[]): { spots: number; players: 2 | 3 | 4 } | null {
  const spots = buildingSpots(tiles);
  const players = ([2, 3, 4] as const).find((n) => spots < n * HOUSES);
  return players === undefined ? null : { spots, players };
}
