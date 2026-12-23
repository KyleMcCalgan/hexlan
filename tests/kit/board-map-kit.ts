import { produce } from 'immer';
import {
  applyConfigPatch,
  centredShape,
  createGame,
  freePortPlaces,
  mapIssues,
  presetConfig,
  suggestSupplies,
  topology,
  type GameConfig,
  type GameMap,
  type GameState,
  type HexId,
  type MapShape,
} from '../../src/engine';
import { resolveLongestRoad } from '../../src/engine/scoring';
import { players } from '../../src/engine/testing/kit';

// Drawn maps of odd shapes, and games on them with a lot built, for the tests of both boards (D-084).

/** Rows of `#` for land; each row lies half a tile further right than the one above it. */
function draw(rows: readonly string[]): HexId[] {
  return rows.flatMap((row, r) =>
    Array.from({ length: row.length }, (_, i) => i)
      .filter((i) => row[i] === '#')
      .map((i) => `h${i - Math.floor(r / 2)},${r}`),
  );
}

/** Places harbours one after another wherever there is still room, evenly over the free places. */
function withPorts(tiles: HexId[], most: number): MapShape {
  const ports: string[] = [];
  for (let step = 7; ports.length < most; step += 5) {
    const free = freePortPlaces({ tiles, ports });
    const next = free[step % free.length];
    if (next === undefined) break;
    ports.push(next);
  }
  const shape = centredShape({ tiles, ports });
  const issues = mapIssues(shape);
  if (issues.length > 0) throw new Error(issues.join());
  return shape;
}

export const SHAPES = {
  /** As many tiles and harbours as there can be, in one block. */
  full: withPorts(
    draw([
      '..#####',
      '.######',
      '.#######',
      '########',
      '########',
      '########',
      '.#######',
      '.######',
      '..#####',
    ]),
    30,
  ),
  /** Sixty tiles over the whole width and height that is allowed. */
  wide: withPorts(
    draw([
      '####.......####',
      '#####....#####',
      '..####...####',
      '....#.......',
      '...............',
      '......###......',
      '.....######....',
      '......###......',
      '...............',
      '....#..........',
      '..####...####..',
      '####.....####',
      '##.......##',
    ]),
    30,
  ),
  /** Two islands with one tile of water between them, and a third far away. */
  islands: withPorts(
    draw(['###.###....', '###.####...', '###.###..##', '.##..##..##', '..........#']),
    12,
  ),
  /** A harbour stands in the lake, which is one tile large; the other lake has two. */
  lakes: (() => {
    const tiles = draw(['.#####', '######', '##.####', '####..##', '########', '.#####']);
    const lake = topology(['h1,2']).hexEdges['h1,2'] ?? [];
    const first = freePortPlaces({ tiles, ports: [] }).find((e) => lake.includes(e));
    if (first === undefined) throw new Error('no lake');
    const ports = [first];
    for (let step = 3; ports.length < 9; step += 5) {
      const free = freePortPlaces({ tiles, ports });
      const next = free[step % free.length];
      if (next === undefined) break;
      ports.push(next);
    }
    return centredShape({ tiles, ports });
  })(),
  /** One row from one end to the other. */
  strip: withPorts(draw(['###############', '.#############']), 10),
  /** One column, as high as allowed. */
  tower: withPorts(draw(Array.from({ length: 15 }, () => '##')), 10),
} satisfies Record<string, MapShape>;
export type ShapeName = keyof typeof SHAPES;

export const gameMap = (shape: MapShape, name = 'Test map'): GameMap => ({
  id: 'mapTest000000000000001',
  name,
  author: 'Ana',
  tags: [],
  ...shape,
});

export function configOn(shape: MapShape | null, playerCount: 2 | 3 | 4 = 4): GameConfig {
  const base = presetConfig('standard', playerCount);
  if (shape === null) return base;
  const r = applyConfigPatch(base, {
    board: { map: gameMap(shape) },
    supplies: suggestSupplies(shape.tiles.length),
  });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.config;
}

interface Options {
  roads?: number;
  houses?: number;
  playerCount?: 2 | 3 | 4;
  seed?: string;
}

/** The first player's own turn on this map with many pieces down, as many as `roads` and `houses` for all together. */
export function builtGame(
  shape: MapShape | null,
  { roads = 120, houses = 60, playerCount = 4, seed = 'map-kit-seed-1' }: Options = {},
): GameState {
  const state = createGame(configOn(shape, playerCount), seed, players(playerCount));
  const t = topology(Object.keys(state.board.hexes));
  const built = produce(state, (d) => {
    const seats = d.seatOrder.flatMap((id) => d.seats[id] ?? []);
    let n = 0;
    for (const v of t.vertices) {
      if (n >= houses) break;
      if ((t.vertexNeighbours[v] ?? []).some((x) => d.pieces.buildings[x] !== undefined)) continue;
      const seat = seats[n % seats.length];
      if (seat === undefined) break;
      const kind = n % 3 === 0 && seat.remaining.cities > 0 ? 'city' : 'settlement';
      const key = kind === 'city' ? 'cities' : 'settlements';
      if (seat.remaining[key] <= 0) break;
      seat.remaining[key] -= 1;
      d.pieces.buildings[v] = { seat: seat.id, kind };
      n += 1;
    }
    n = 0;
    for (const e of t.edges) {
      if (n >= roads) break;
      const owner = (t.edgeVertices[e] ?? [])
        .map((v) => d.pieces.buildings[v]?.seat)
        .find((s) => s !== undefined);
      const seat = owner === undefined ? undefined : d.seats[owner];
      if (seat === undefined || seat.remaining.roads <= 0) continue;
      seat.remaining.roads -= 1;
      d.pieces.roads[e] = seat.id;
      n += 1;
    }
    d.turn.phase = 'MAIN';
    d.turn.turnNumber = 1;
    d.turn.diceRolled = true;
    d.turn.setupStep = null;
  });
  const { holder, lengths } = resolveLongestRoad(built);
  return produce(built, (d) => {
    for (const id of d.seatOrder) {
      const seat = d.seats[id];
      if (seat !== undefined) seat.longestRoadLength = lengths[id] ?? 0;
    }
    d.awards.longestRoad = { holder, length: holder === null ? 0 : (lengths[holder] ?? 0) };
  });
}
