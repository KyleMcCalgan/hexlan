/** A player's place at the table, which gives them their shape and their first colour. */
export type Seat = 1 | 2 | 3 | 4;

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
  /** Cream outline instead of ink, for dark pills and ribbons. */
  onDark?: boolean;
  /** Another colour than the seat's here and now: lists of earlier games, and a choice of colours. */
  paint?: string | undefined;
}

/** Circle, triangle, hexagon and square: the shape half of "colour plus shape" for players. */
export function SeatMarker({
  seat,
  x,
  y,
  r,
  inverse = false,
  onDark = false,
  paint,
}: SeatMarkerProps) {
  const look = {
    className: `${inverse ? 'fill-paper-50' : FILL[seat]} ${onDark ? 'stroke-cream-50' : 'stroke-ink-900'}`,
    strokeWidth: r * 0.2,
    ...(paint === undefined ? {} : { style: { fill: paint } }),
    strokeLinejoin: 'round' as const,
  };
  const corners = (n: number, radius: number, turn: number) =>
    Array.from({ length: n }, (_, k) => {
      const a = turn + (k * 2 * Math.PI) / n;
      return `${(x + radius * Math.cos(a)).toFixed(2)},${(y + radius * Math.sin(a)).toFixed(2)}`;
    }).join(' ');
  switch (seat) {
    case 1:
      return <circle cx={x} cy={y} r={r} {...look} />;
    case 2:
      return (
        <polygon
          points={`${x},${y - r} ${x + r * 1.15},${y + r * 0.95} ${x - r * 1.15},${y + r * 0.95}`}
          {...look}
        />
      );
    case 3:
      return <polygon points={corners(6, r * 1.1, 0)} {...look} />;
    case 4:
      return <polygon points={corners(4, r * 1.3, Math.PI / 4)} {...look} />;
  }
}

/** The marker on its own, for lists and pills. */
export function SeatBadge({
  seat,
  size = 24,
  onDark = false,
  paint,
}: {
  seat: Seat;
  size?: number;
  onDark?: boolean;
  paint?: string | undefined;
}) {
  return (
    <svg
      viewBox="-12 -12 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <SeatMarker seat={seat} x={0} y={0} r={9} onDark={onDark} paint={paint} />
    </svg>
  );
}
