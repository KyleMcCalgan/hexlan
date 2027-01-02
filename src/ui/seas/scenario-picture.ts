import type { MapShape, ScenarioId } from '@/engine';
import { mapFor, placeMap } from '@/session';
import { edgeHexIds } from '../game/board-geometry';
import { thumbOf } from '../maps/thumb';

/** The map of a scenario for a small picture: its whole shape, and the land to sail to as a path of its own. */
export function scenarioPicture(id: ScenarioId, players: number) {
  const map = mapFor(id, players);
  const { land, ports } = placeMap(map);
  const tiles = Object.keys(land).sort();
  const shape: MapShape = {
    tiles,
    // A harbour's side must touch land of the map, or its sign has no side to stand on.
    ports: ports.filter((e) => edgeHexIds(e).some((h) => h in land)),
  };
  const start = letterOfMost(Object.values(land));
  const away = tiles.filter((h) => land[h] !== start);
  return { ...thumbOf(shape), away: thumbOf({ tiles: away, ports: [] }).land.join('') };
}

function letterOfMost(letters: readonly string[]): string {
  const count = (l: string) => letters.filter((x) => x === l).length;
  return [...new Set(letters)].reduce((a, b) => (count(b) > count(a) ? b : a), letters[0] ?? '');
}
