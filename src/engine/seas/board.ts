import {
  dealTerrain,
  dealTokens,
  type Board,
  type BoardOptions,
  type HarbourKind,
} from '../board/generate';
import { RESOURCES, LAND_TERRAINS, type HexId, type Terrain, type VertexId } from '../ids';
import { Rng, seedToState } from '../rng';
import { defined } from '../util';
import { topologyOf, type Ground } from '../board/topology';
import { SCENARIOS, mapFor, placeMap, type ScenarioId } from './scenarios';

/** What a scenario needs to know of the rules. */
export interface SeasRules {
  playerCount: number;
  seas?: { scenario: ScenarioId } | undefined;
}

/**
 * The board of a scenario: sea and land where they belong, terrain and numbers of every part dealt at random over its
 * tiles. Red numbers never touch. With the layout `beginner` it is the same board every time.
 */
export function scenarioBoard(
  rng: Rng,
  id: ScenarioId,
  players: number,
  options: Pick<BoardOptions, 'layout' | 'balance'>,
): Board {
  const map = mapFor(id, players);
  const place = placeMap(map);
  const from =
    options.layout === 'beginner'
      ? new Rng(seedToState(`${id}-${players === 4 ? 4 : 3}-fixed`))
      : rng;
  const hexes: Board['hexes'] = {};
  const land = Object.keys(place.land).sort();
  for (const pool of map.pools) {
    const tiles = land.filter((h) => pool.letters.includes(defined(place.land[h])));
    const bag = LAND_TERRAINS.flatMap((t) => Array<Terrain>(pool.terrain[t] ?? 0).fill(t));
    const terrain = dealTerrain(from, tiles, bag);
    const numbered = tiles.filter((h) => terrain[h] !== 'desert');
    const tokens = dealTokens(from, numbered, pool.tokens, options.balance);
    for (const h of tiles) hexes[h] = { terrain: defined(terrain[h]), token: tokens[h] ?? null };
  }
  const kinds = from.shuffle<HarbourKind>([
    ...RESOURCES,
    ...Array<HarbourKind>(map.genericPorts).fill('generic'),
  ]);
  return {
    hexes,
    harbours: place.ports.map((edge, i) => ({ edge, kind: defined(kinds[i]) })),
    sea: [...place.sea].sort(),
  };
}

export const pirateStart = (id: ScenarioId, players: number): HexId | null =>
  placeMap(mapFor(id, players)).pirate;

/** The letter of the land a corner belongs to; null on open water. Different islands never share a corner. */
export function regionOf(rules: SeasRules, board: Ground, vertex: VertexId): string | null {
  if (rules.seas === undefined) return null;
  const { land } = placeMap(mapFor(rules.seas.scenario, rules.playerCount));
  for (const h of topologyOf(board).vertexHexes[vertex] ?? [])
    if (land[h] !== undefined) return land[h];
  return null;
}

/** Whether somebody may place a settlement of the opening here. */
export function startsHere(rules: SeasRules, board: Ground, vertex: VertexId): boolean {
  if (rules.seas === undefined) return true;
  const region = regionOf(rules, board, vertex);
  return region !== null && SCENARIOS[rules.seas.scenario].start.includes(region);
}
