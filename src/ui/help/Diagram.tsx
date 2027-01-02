import { HarbourSign } from '../board/HarbourSign';
import { NumberToken } from '../board/NumberToken';
import { CityShape, HouseShape, RoadShape, ShipShape } from '../board/PieceShapes';
import { SeaSpaces } from '../board/SeaSpaces';
import { toPoints, type Point } from '../board/geometry';
import {
  HARBOUR_BOX,
  PIRATE_BOX,
  ROBBER_BOX,
  TERRAIN_BOX,
  type PictureBox,
} from '../board/picture-boxes';
import { harbourPicture, piratePicture, robberPicture, terrainPicture } from '../board/pictures';
import { shipEnds } from '../board/sea';
import {
  HEX_SIZE,
  edgeEnds,
  hexPoint,
  hexPolygonCorners,
  vertexPoint,
} from '../game/board-geometry';
import { boxOf, harbourSpots, outline } from '../game/flat-geometry';
import { FACTS } from './facts';
import type { Position } from './diagrams';

const ROBBER_BACK = HEX_SIZE * 0.2;
/** Room for a building on the topmost corner of a picture. */
const BUILDING_TOP = HEX_SIZE * 0.95;

function Picture({ href, at, box }: { href: string; at: Point; box: PictureBox }) {
  return (
    <image
      href={href}
      x={at.x + box.left * HEX_SIZE}
      y={at.y + box.top * HEX_SIZE}
      width={(box.right - box.left) * HEX_SIZE}
      height={(box.bottom - box.top) * HEX_SIZE}
    />
  );
}

/** Allowed or not, told apart by the sign and not only by its colour. */
function Mark({ at, good }: { at: Point; good: boolean }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <circle
        r="8"
        className={`stroke-cream-50 ${good ? 'fill-leaf-500' : 'fill-berry-500'}`}
        strokeWidth="1.6"
      />
      <path
        d={good ? 'M-3.6 .2L-1 3L3.8 -2.8' : 'M-3 -3L3 3M3 -3L-3 3'}
        fill="none"
        className="stroke-cream-50"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

function Tag({ at, text, small = false }: { at: Point; text: string; small?: boolean }) {
  const wide = small ? 6.5 : 11;
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <rect
        x={-wide}
        y={small ? -6.5 : -8}
        width={wide * 2}
        height={small ? 13 : 16}
        rx={small ? 6.5 : 8}
        className="fill-cream-50 stroke-ink-900"
        strokeWidth="1"
      />
      <text
        y={small ? 3.4 : 4.4}
        textAnchor="middle"
        className="fill-ink-900 font-body"
        fontSize={small ? 9.5 : 12.5}
        fontWeight="900"
      >
        {text}
      </text>
    </g>
  );
}

const large = (p: Point): Point => ({ x: p.x * HEX_SIZE, y: p.y * HEX_SIZE });
/** What is needed of a board to lay a ship beside its edge. */
const asBoard = ({ hexes, harbours = [] }: Position) => ({
  board: {
    hexes: Object.fromEntries(
      Object.entries(hexes).map(([id, [terrain, token]]) => [id, { terrain, token }]),
    ),
    harbours: [...harbours],
  },
});

/**
 * A piece of the board as it looks in the flat view. The picture as a whole has one description; `label` says what a
 * reader who cannot see it has to know.
 */
export function Diagram({
  position,
  label,
  className = '',
}: {
  position: Position;
  label: string;
  className?: string;
}) {
  const { harbours = [], robber, sea = [], pirate } = position;
  const ids = Object.keys(position.hexes);
  const edges = harbours.map((hb) => hb.edge);
  const spots = harbourSpots(edges, new Set(ids), false);
  const box = boxOf(outline([...ids, ...sea], edges, false), HEX_SIZE * 0.42);
  const place = (id: string): Point => {
    if (id.startsWith('v')) return vertexPoint(id);
    const [a, b] = edgeEnds(id);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const tiles = ids.sort((a, b) => hexPoint(a).y - hexPoint(b).y || hexPoint(a).x - hexPoint(b).x);
  const buildings = Object.entries(position.buildings ?? {}).sort(
    ([a], [b]) => vertexPoint(a).y - vertexPoint(b).y,
  );
  const top = Math.min(box.minY, ...buildings.map(([id]) => vertexPoint(id).y - BUILDING_TOP));
  const height = box.minY + box.height - top;
  return (
    <svg
      viewBox={`${box.minX.toFixed(1)} ${top.toFixed(1)} ${box.width.toFixed(1)} ${height.toFixed(1)}`}
      role="img"
      aria-label={label}
      className={`help-diagram ${className}`}
    >
      <SeaSpaces spaces={sea.map((id) => hexPolygonCorners(id))} />
      <g className="shallows">
        {tiles.map((id) => (
          <polygon key={id} points={toPoints(hexPolygonCorners(id))} />
        ))}
      </g>
      <g className="shore">
        {tiles.map((id) => (
          <polygon key={id} points={toPoints(hexPolygonCorners(id))} />
        ))}
      </g>
      {tiles.map((id) => {
        const terrain = position.hexes[id]?.[0];
        return terrain === undefined ? null : (
          <Picture
            key={id}
            href={terrainPicture(terrain, false)}
            at={hexPoint(id)}
            box={TERRAIN_BOX}
          />
        );
      })}
      {tiles.map((id) => {
        const token = position.hexes[id]?.[1] ?? null;
        const { x, y } = hexPoint(id);
        return token === null ? null : (
          <NumberToken key={id} value={token} x={x} y={y} size={HEX_SIZE} robbed={id === robber} />
        );
      })}
      {harbours.map((hb, i) => {
        const spot = spots[i];
        return spot === undefined ? null : (
          <g key={hb.edge}>
            <Picture href={harbourPicture(spot.angle)} at={spot.dock} box={HARBOUR_BOX} />
            <HarbourSign
              at={spot.sign}
              kind={hb.kind}
              rate={`${hb.kind === 'generic' ? FACTS.portAny : FACTS.portOne}:1`}
            />
          </g>
        );
      })}
      {(position.lit ?? []).map((id) => (
        <polygon
          key={id}
          points={toPoints(hexPolygonCorners(id))}
          className="fill-none stroke-gold-300"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      ))}
      {Object.entries(position.roads ?? {}).map(([id, seat]) => {
        const [from, to] = edgeEnds(id);
        return <RoadShape key={id} from={from} to={to} seat={seat} />;
      })}
      {Object.entries(position.ships ?? {}).map(([id, seat]) => {
        const [from, to] = shipEnds(asBoard(position), id).map(large) as [Point, Point];
        return <ShipShape key={id} from={from} to={to} seat={seat} />;
      })}
      {buildings.map(([id, [seat, kind]]) => {
        const Shape = kind === 'city' ? CityShape : HouseShape;
        return <Shape key={id} at={vertexPoint(id)} seat={seat} />;
      })}
      {robber === undefined ? null : (
        <Picture
          href={robberPicture()}
          at={{
            x: hexPoint(robber).x,
            y: hexPoint(robber).y - (position.hexes[robber]?.[1] == null ? 0 : ROBBER_BACK),
          }}
          box={ROBBER_BOX}
        />
      )}
      {pirate === undefined ? null : (
        <Picture href={piratePicture()} at={hexPoint(pirate)} box={PIRATE_BOX} />
      )}
      {(position.count ?? []).map((id, i) => {
        const { x, y } = place(id);
        return <Tag key={id} at={{ x, y: y - 4 }} text={String(i + 1)} small />;
      })}
      {Object.entries(position.gains ?? {}).map(([id, text]) => {
        const { x, y } = place(id);
        return <Tag key={id} at={{ x: x + 27, y: y - 9 }} text={text} />;
      })}
      {(position.yes ?? []).map((id) => (
        <Mark key={id} at={place(id)} good />
      ))}
      {(position.no ?? []).map((id) => (
        <Mark key={id} at={place(id)} good={false} />
      ))}
    </svg>
  );
}

/** A diagram with its explanation under it, which is also what a screen reader hears. */
export function Example({ position, text }: { position: Position; text: string }) {
  return (
    <figure className="help-figure">
      <Diagram position={position} label={text} />
      <figcaption aria-hidden="true">{text}</figcaption>
    </figure>
  );
}
