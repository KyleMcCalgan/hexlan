import { useMemo } from 'react';
import type { SeatId } from '@/engine';
import { colourIndex } from '../game/format';
import { edgeEnds, hexPolygonCorners, vertexPoint } from '../game/board-geometry';
import { toPoints, type Point } from '../board/geometry';
import { thumbOf } from '../maps/thumb';
import type { ListedGame } from './replay-text';

/** The size of a hex that `thumbOf` draws in. */
const SIZE = 10;
const TERRAIN: Record<string, string> = {
  forest: 'fill-terrain-lumber',
  pasture: 'fill-terrain-wool',
  fields: 'fill-terrain-grain',
  hills: 'fill-terrain-brick',
  mountains: 'fill-terrain-ore',
  unknown: 'fill-terrain-fog',
};
const HOUSE = {
  settlement: 'm-2.6 2.6v-3.4l2.6-2.4 2.6 2.4v3.4z',
  city: 'm-4 3v-6.4l2.4-2 2.4 2v2.4h3.2v4z',
};

const at = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

type Pictured = Pick<ListedGame, 'picture' | 'players'>;

function drawn(game: Pictured) {
  const { hexes, sea = [], harbours, roads, ships = [], buildings } = game.picture;
  const { viewBox, harbours: docks } = thumbOf({
    tiles: [...hexes.map(([hex]) => hex), ...sea],
    ports: harbours,
  });
  // One path per terrain and per player keeps a long page of pictures light.
  const land = new Map<string, string>();
  for (const [hex, terrain] of hexes) {
    const fill = TERRAIN[terrain] ?? 'fill-terrain-desert';
    land.set(fill, `${land.get(fill) ?? ''}M${toPoints(hexPolygonCorners(hex, SIZE))}z`);
  }
  const line = (edge: string) => {
    const [a, b] = edgeEnds(edge, SIZE);
    // A little short of the corners, so that neighbouring roads stay apart.
    const near = (p: Point, q: Point) => ({
      x: p.x + (q.x - p.x) * 0.15,
      y: p.y + (q.y - p.y) * 0.15,
    });
    return `M${at(near(a, b))}L${at(near(b, a))}`;
  };
  const lines = (of: [string, SeatId][], owner: SeatId) =>
    of.flatMap(([edge, seat]) => (seat === owner ? [line(edge)] : [])).join('');
  const players = game.players.map((p) => ({
    seat: p.seat,
    paint: p.paint,
    colour: colourIndex(p.colour),
    roads: lines(roads, p.seat),
    ships: lines(ships, p.seat),
    buildings: buildings
      .filter(([, seat]) => seat === p.seat)
      .map(([vertex, , kind]) => `M${at(vertexPoint(vertex, SIZE))}${HOUSE[kind]}`)
      .join(''),
  }));
  return {
    viewBox,
    docks,
    land: [...land],
    roads: players.map((p) => p.roads + p.ships).join(''),
    players,
  };
}

/** The board as it stood when the game was won: land, harbours, and everybody's roads and buildings. */
export function ReplayPicture({ game }: { game: Pictured }) {
  const { viewBox, docks, land, roads, players } = useMemo(() => drawn(game), [game]);
  return (
    <svg viewBox={viewBox} aria-hidden="true" focusable="false" className="thumb">
      {land.map(([fill, d]) => (
        <path key={fill} d={d} className={`replay-land ${fill}`} />
      ))}
      <path className="thumb-dock" d={docks.map((h) => h.dock).join('')} />
      {docks.map((h) => (
        <circle key={h.dock} className="thumb-harbour" cx={h.at.x} cy={h.at.y} r="3.2" />
      ))}
      <path className="replay-road-edge" d={roads} />
      {players.map((p) => (
        <g key={p.seat} data-seat={p.colour}>
          <path className="replay-road" d={p.roads} style={{ stroke: p.paint }} />
          {p.ships === '' ? null : (
            <path
              className="replay-road"
              d={p.ships}
              style={{ stroke: p.paint }}
              strokeDasharray="2 2"
            />
          )}
          <path className="replay-house" d={p.buildings} style={{ fill: p.paint }} />
        </g>
      ))}
    </svg>
  );
}
