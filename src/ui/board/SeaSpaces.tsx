import { toPoints, type Point } from './geometry';

// The sea spaces of the flat board (ADR-016): a light panel each, so that they can be counted without drawing the eye
// from the land, and lighter water round every island. The page itself is the sea.

/** Panels stop short of each other, and their corners are round. */
const INSET = 0.9;
const towards = (centre: Point, p: Point, k: number): Point => ({
  x: centre.x + (p.x - centre.x) * k,
  y: centre.y + (p.y - centre.y) * k,
});
const centreOf = (corners: readonly Point[]): Point => ({
  x: corners.reduce((sum, p) => sum + p.x, 0) / corners.length,
  y: corners.reduce((sum, p) => sum + p.y, 0) / corners.length,
});

/** `spaces` are the corners of each hex. Nothing at all without sea spaces. */
export function SeaSpaces({ spaces }: { spaces: readonly Point[][] }) {
  if (spaces.length === 0) return null;
  return (
    <g aria-hidden="true" data-testid="sea" pointerEvents="none">
      {spaces.map((corners) => {
        const centre = centreOf(corners);
        const points = toPoints(corners.map((p) => towards(centre, p, INSET)));
        return (
          <polygon
            key={points}
            points={points}
            fill="#ffffff"
            fillOpacity="0.13"
            stroke="#d6f2ff"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        );
      })}
    </g>
  );
}
