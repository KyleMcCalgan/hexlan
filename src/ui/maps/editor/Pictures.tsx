import { memo, useId } from 'react';
import type { Fog, MapShape } from '@/engine';
import { hexCorners, toPoints } from '../../board/geometry';
import { HEX_SIZE, bounds, edgeEnds, hexPoint, hexPolygonCorners } from '../../game/board-geometry';
import { Art } from '../../art';
import { portPoint } from './grid-maths';

const ICONS = {
  land: (
    <path
      d="M24 5l17 9.500v19L24 43 7 33.500v-19z"
      fill="#6fc04a"
      stroke="#fffaf0"
      strokeWidth="4"
      strokeLinejoin="round"
    />
  ),
  move: (
    <path
      d="M24 5v38M5 24h38M18 11l6-6 6 6M18 37l6 6 6-6M11 18l-6 6 6 6M37 18l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  undo: (
    <path
      d="M16 8L6 18l10 10M7 18h21a11 11 0 0 1 0 22H16"
      fill="none"
      stroke="currentColor"
      strokeWidth="5.500"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  fog: (
    <path
      d="M14 38a9 9 0 0 1-1-17.900A12 12 0 0 1 35.500 17 10.500 10.500 0 0 1 35 38z"
      fill="#e8f0f4"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinejoin="round"
    />
  ),
  eye: (
    <g fill="none" stroke="currentColor" strokeWidth="4.500" strokeLinejoin="round">
      <path d="M4 24q9-14 20-14t20 14q-9 14-20 14T4 24z" />
      <circle cx="24" cy="24" r="5.500" fill="currentColor" />
    </g>
  ),
};

/** Pictures only the editor needs. Decorative, like those of `Art`. */
export function Icon({
  name,
  size,
  flip = false,
}: {
  name: keyof typeof ICONS;
  size: number;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${flip ? '-scale-x-100' : ''}`}
    >
      {ICONS[name]}
    </svg>
  );
}

const INNER = 0.8;

/** The land with its beach and its harbours, in grid coordinates. It has no terrain: that is drawn for every game. */
export const Land = memo(function Land({
  shape,
  fog = null,
}: {
  shape: MapShape;
  fog?: Fog | null;
}) {
  const outline = shape.tiles.map((h) => `M${toPoints(hexPolygonCorners(h))}Z`).join('');
  const inner = (hexes: readonly string[]) =>
    hexes.map((h) => `M${toPoints(hexCorners(hexPoint(h), HEX_SIZE * INNER))}Z`).join('');
  const tiles = new Set(shape.tiles);
  const fogged = shape.fogged ?? [];
  const clouds = new Set(fogged);
  return (
    <g strokeLinejoin="round">
      <path d={outline} className="ed-shallows" />
      {shape.ports.map((edge) => {
        const [a, b] = edgeEnds(edge);
        const p = portPoint(edge, tiles);
        return (
          <path key={edge} d={`M${a.x} ${a.y}L${p.x} ${p.y}L${b.x} ${b.y}`} className="ed-dock" />
        );
      })}
      <path d={outline} className="ed-beach" />
      <path d={outline} className="ed-land" />
      <path d={inner(shape.tiles.filter((h) => !clouds.has(h)))} className="ed-meadow" />
      <path
        d={inner(fogged)}
        className="ed-meadow"
        data-fog={fog?.tiles === true}
        data-testid="fogged-land"
        data-count={fogged.length}
      />
      {fog?.numbers === true
        ? fogged.map((h) => {
            const { x, y } = hexPoint(h);
            return (
              <text key={h} x={x} y={y + 9} className="ed-hidden">
                ?
              </text>
            );
          })
        : null}
      {shape.ports.map((edge) => {
        const p = portPoint(edge, tiles);
        return (
          <g key={edge} data-port={edge} transform={`translate(${p.x} ${p.y})`} className="ed-port">
            <circle r="13" />
            <g transform="translate(-9 -9)">
              <Art name="harbour" size={18} />
            </g>
          </g>
        );
      })}
    </g>
  );
});

/** A small picture of a shape. */
export function Thumbnail({ shape }: { shape: MapShape }) {
  const box = bounds(
    shape.tiles.length === 0 ? [{ x: 0, y: 0 }] : shape.tiles.map((h) => hexPoint(h)),
    HEX_SIZE * 2,
  );
  return (
    <svg
      viewBox={`${box.minX} ${box.minY} ${box.width} ${box.height}`}
      className="ed-thumb sea"
      aria-hidden="true"
      focusable="false"
    >
      <Land shape={shape} />
    </svg>
  );
}

/** Beyond the hexes where land can go, only a hint of the grid. One pattern, so it is endless for free. */
export function EndlessLines() {
  const id = useId();
  const s = HEX_SIZE;
  const w = Math.sqrt(3) * s;
  const d = `M${w / 2} 0V${s / 2}L0 ${s}V${2 * s}L${w / 2} ${2.5 * s}V${3 * s}M${w / 2} ${s / 2}L${w} ${s}V${2 * s}L${w / 2} ${2.5 * s}`;
  return (
    <>
      <pattern id={id} width={w} height={3 * s} patternUnits="userSpaceOnUse">
        <path d={d} className="ed-line" />
      </pattern>
      <rect x="-6000" y="-6000" width="12000" height="12000" fill={`url(#${id})`} />
    </>
  );
}
