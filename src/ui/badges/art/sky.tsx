import type { Grade } from '@/badges';
import { Cloud } from './parts';
import { C, L } from './prims';

/** A day on the island: grey morning, noon, sunset, and a night with the lanterns lit. */
export interface Light {
  sky: readonly [string, string];
  sea: readonly [string, string];
  /** Laid over the scene, so that its colours belong to that hour. */
  tint: string | null;
}
export const LIGHT: Readonly<Record<Grade, Light>> = {
  1: { sky: ['#a9bcc6', '#e3e4da'], sea: ['#7fa9ad', '#547f88'], tint: 'rgb(178 192 196 / .24)' },
  2: { sky: ['#3f9fe0', '#c9ecfa'], sea: ['#2b8fdb', '#1268b8'], tint: null },
  3: { sky: ['#e2604f', '#ffd47a'], sea: ['#d98a6a', '#8a4a72'], tint: 'rgb(255 138 40 / .17)' },
  4: { sky: ['#0a1c4a', '#3c6cb4'], sea: ['#12407c', '#081f47'], tint: 'rgb(10 26 78 / .36)' },
};

const STARS = [
  [-24, -20],
  [-14, -31],
  [-3, -36],
  [9, -30],
  [26, -16],
  [18, -24],
  [-30, -8],
  [31, -5],
] as const;

const stars = (odd: boolean) =>
  STARS.filter((_, i) => (i % 2 === 1) === odd).map(([x, y], i) => (
    <C key={x} f="#fff" x={x} y={y} r={i % 3 ? 0.8 : 1.2} />
  ));

export function Sky({ g, horizon, uid }: { g: Grade; horizon: number; uid: string }) {
  // Looking down on the water, or indoors: no sky to put a sun in.
  if (horizon < -30)
    return <rect x="-50" y="-55" width="100" height="115" fill={`url(#${uid}sea)`} />;
  return (
    <>
      <rect x="-50" y="-55" width="100" height={horizon + 55.5} fill={`url(#${uid}sky)`} />
      <rect x="-50" y={horizon} width="100" height="110" fill={`url(#${uid}sea)`} />
      {g === 1 && (
        <>
          <Cloud x={-18} y={-20} />
          <Cloud x={16} y={-28} s={0.9} />
          <Cloud x={24} y={-10} s={0.7} />
        </>
      )}
      {g === 2 && (
        <>
          <C f="#fff3b0" x={-23} y={-22} r={6} />
          <Cloud x={20} y={-24} s={0.8} />
        </>
      )}
      {g === 3 && (
        <>
          <C f="#ffe9a0" x={24} y={horizon - 5} r={11} />
          <L c="#ffe9a0" w={1.6} o={0.8} d={`M12 ${horizon + 3}h24M16 ${horizon + 7}h16`} />
        </>
      )}
      {g === 4 && (
        <>
          {stars(false)}
          <g className="ba-loop ba-flame">{stars(true)}</g>
          <path d="M27 -27a7 7 0 1 0 3 10 6 6 0 0 1 -3 -10z" fill="#fff3c4" />
        </>
      )}
    </>
  );
}
