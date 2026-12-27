import type { ReactNode } from 'react';

// The few marks everything here is drawn with, so that a scene reads as a list of shapes.

/** A filled shape with the thin dark edge of the wooden pieces. */
export function P({
  f,
  d,
  s = '#00000055',
  w = 0.9,
  o,
}: {
  f: string;
  d: string;
  s?: string;
  w?: number;
  o?: number;
}) {
  return (
    <path
      d={d}
      fill={f}
      stroke={s}
      strokeWidth={w}
      strokeLinejoin="round"
      strokeLinecap="round"
      opacity={o}
    />
  );
}

/** A line. */
export function L({
  c,
  w = 1,
  d,
  o,
  dash,
}: {
  c: string;
  w?: number;
  d: string;
  o?: number;
  dash?: string;
}) {
  return (
    <path
      d={d}
      fill="none"
      stroke={c}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash}
      opacity={o}
    />
  );
}

/** A dot or an oval. */
export function C({
  f,
  x = 0,
  y = 0,
  r,
  ry,
  s = 'none',
  w = 0.9,
  o,
}: {
  f: string;
  x?: number;
  y?: number;
  r: number;
  ry?: number;
  s?: string;
  w?: number;
  o?: number;
}) {
  return (
    <ellipse cx={x} cy={y} rx={r} ry={ry ?? r} fill={f} stroke={s} strokeWidth={w} opacity={o} />
  );
}

export function At({
  x = 0,
  y = 0,
  s = 1,
  r = 0,
  flip = false,
  children,
}: {
  x?: number;
  y?: number;
  s?: number;
  r?: number;
  flip?: boolean;
  children: ReactNode;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${flip ? -s : s} ${s})`}>{children}</g>
  );
}

/** How something arrives when the badge tells its story; at rest it stands as it is drawn. */
export type Move =
  'drop' | 'roll' | 'peep' | 'look' | 'fly' | 'fade' | 'pop' | 'tilt' | 'sail' | 'rock' | 'hop';

const px = (n: number | undefined) => (n === undefined ? undefined : `${n}px`);

export function M({
  k,
  at,
  t,
  x,
  y,
  r,
  o,
  children,
}: {
  k: Move;
  /** Seconds into the story, and how long. */
  at?: number;
  t?: number;
  /** Where it comes from. */
  x?: number;
  y?: number;
  r?: number;
  /** The point it turns round, of its own box; the middle by default. */
  o?: string;
  children: ReactNode;
}) {
  const vars: Record<string, string | undefined> = {
    '--d': at === undefined ? undefined : `${at}s`,
    '--t': t === undefined ? undefined : `${t}s`,
    '--x': px(x),
    '--y': px(y),
    '--r': r === undefined ? undefined : `${r}deg`,
    '--o': o,
  };
  return (
    <g className={`ba-m ba-${k}`} style={vars}>
      {children}
    </g>
  );
}

/** A small movement that goes on: the few living things of the two highest grades. */
export function Loop({
  k,
  origin,
  children,
}: {
  k: 'bob' | 'sweep' | 'sway';
  origin?: string;
  children: ReactNode;
}) {
  return (
    <g
      className={`ba-loop ba-${k}`}
      style={origin === undefined ? undefined : { transformOrigin: origin }}
    >
      {children}
    </g>
  );
}

/** Warm light; needs the tile's own gradient. */
export function Glow({ x, y, r, uid }: { x: number; y: number; r: number; uid: string }) {
  return <circle cx={x} cy={y} r={r} fill={`url(#${uid}glow)`} />;
}
