// Hex geometry for the SVG board (docs/05-interface-and-design/board-rendering.md, "Coordinate mapping").
// Pointy-top hexes, axial (q, r), corner 0 is N and they run clockwise.

export interface Point {
  x: number;
  y: number;
}

export interface HexCoord {
  q: number;
  r: number;
}

export function hexCenter({ q, r }: HexCoord, size: number): Point {
  return { x: size * Math.sqrt(3) * (q + r / 2), y: size * 1.5 * r };
}

/** The six corners of a hex, starting at N and running clockwise. */
export function hexCorners(center: Point, size: number): Point[] {
  return Array.from({ length: 6 }, (_, k) => {
    const angle = ((-90 + 60 * k) * Math.PI) / 180;
    return { x: center.x + size * Math.cos(angle), y: center.y + size * Math.sin(angle) };
  });
}

export function toPoints(points: Point[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

/** All hexes within `radius` of the origin (19 for radius 2). */
export function landHexes(radius: number): HexCoord[] {
  const out: HexCoord[] = [];
  for (let r = -radius; r <= radius; r += 1) {
    for (let q = -radius; q <= radius; q += 1) {
      if (Math.abs(q + r) <= radius) out.push({ q, r });
    }
  }
  return out;
}

/** Axial neighbours (E, W, NE, NW, SE, SW). */
export function neighbours({ q, r }: HexCoord): HexCoord[] {
  return [
    { q: q + 1, r },
    { q: q - 1, r },
    { q: q + 1, r: r - 1 },
    { q, r: r - 1 },
    { q, r: r + 1 },
    { q: q - 1, r: r + 1 },
  ];
}
