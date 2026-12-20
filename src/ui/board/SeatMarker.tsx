import type { Seat } from './preview-data';

const FILL: Record<Seat, string> = {
  1: 'fill-seat-1',
  2: 'fill-seat-2',
  3: 'fill-seat-3',
  4: 'fill-seat-4',
};

interface SeatMarkerProps {
  seat: Seat;
  /** Centre and half-width in SVG units. */
  x: number;
  y: number;
  r: number;
  /** Use the paper colour instead of the seat colour (for marks on top of a seat-coloured piece). */
  inverse?: boolean;
}

/** Circle, square, triangle and diamond: the shape half of "colour plus shape" for players. */
export function SeatMarker({ seat, x, y, r, inverse = false }: SeatMarkerProps) {
  const fill = inverse ? 'fill-paper-50' : FILL[seat];
  switch (seat) {
    case 1:
      return <circle cx={x} cy={y} r={r} className={fill} />;
    case 2:
      return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} className={fill} />;
    case 3:
      return (
        <polygon
          points={`${x},${y - r * 1.15} ${x + r * 1.15},${y + r * 0.9} ${x - r * 1.15},${y + r * 0.9}`}
          className={fill}
        />
      );
    case 4:
      return (
        <polygon
          points={`${x},${y - r * 1.25} ${x + r * 1.25},${y} ${x},${y + r * 1.25} ${x - r * 1.25},${y}`}
          className={fill}
        />
      );
  }
}
