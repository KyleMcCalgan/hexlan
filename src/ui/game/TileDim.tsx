/*
 * While tiles pay out, one dark layer lies over everything else of the board (PF-17, D-109), so that they can be
 * found at a glance. The tiles are cut out of it and keep their own colours. Other looks do not darken anything.
 */
import type { Point } from '../board/geometry';
import { closedPath, hexPolygonCorners, vertexHexIds } from './board-geometry';
import type { LitTile } from './LitHex';

/** The tiles that are paying out. */
export const payingTiles = (lit: readonly LitTile[]) =>
  lit.filter((tile) => tile.look === 'gain').map((tile) => tile.id);

/** Further than the flat board can be dragged or zoomed out, in units of its drawing. */
const FAR = 'M-9999,-9999H9999V9999H-9999Z';

/** For the flat board, under its roads and buildings. `holes` are the corners of the paying tiles. */
export function FlatDim({ holes }: { holes: readonly (readonly Point[])[] }) {
  if (holes.length === 0) return null;
  const d = [FAR, ...holes.map(closedPath)].join('');
  return <path className="tile-dim" data-testid="tile-dim" fillRule="evenodd" d={d} />;
}

/**
 * For the 3D board, which moves the shapes itself (`moveDim`, and its own loop for the circles). The buildings are
 * part of the picture underneath, so those at a corner of a paying tile are cut out too.
 */
export function SceneDim({
  tiles,
  buildings,
}: {
  tiles: readonly string[];
  buildings: readonly string[];
}) {
  if (tiles.length === 0) return null;
  const near = buildings.filter((id) => vertexHexIds(id).some((hex) => tiles.includes(hex)));
  return (
    <>
      {/* Soft at the edge: a sharp hole shows as a bright disc of water or ground round the house. */}
      <radialGradient id="dim-hole">
        <stop offset="55%" stopColor="black" />
        <stop offset="100%" stopColor="black" stopOpacity="0" />
      </radialGradient>
      <mask id="dim-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <rect width="100%" height="100%" fill="white" />
        <g fill="black">
          {tiles.map((id) => (
            <polygon key={id} data-tile={id} />
          ))}
          {near.map((id) => (
            <circle key={id} data-at={id} fill="url(#dim-hole)" />
          ))}
        </g>
      </mask>
      <rect
        className="tile-dim"
        data-testid="tile-dim"
        width="100%"
        height="100%"
        mask="url(#dim-mask)"
      />
    </>
  );
}

/** Puts the holes of the 3D board's dark layer where their tiles are on the screen now. */
export function moveDim(root: SVGGElement, project: (x: number, y: number) => Point) {
  for (const hole of root.querySelectorAll('polygon')) {
    const corners = hexPolygonCorners(hole.getAttribute('data-tile') ?? '', 1);
    const points = corners.map((p) => project(p.x, p.y));
    hole.setAttribute('points', points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
  }
}
