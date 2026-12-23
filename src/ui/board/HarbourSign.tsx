import { HEX_SIZE } from '../game/board-geometry';
import { SIGN_DRAWN } from '../game/flat-geometry';
import type { Point } from './geometry';

// The face of a harbour sign, drawn on the picture of the dock: the same pictures as the 3D signs (board3d/Ports.ts),
// which are painted on a 256 px square around (0, 0), about 100 units across.

export type SignKind = 'generic' | 'lumber' | 'wool' | 'grain' | 'brick' | 'ore';

const INK = '#2b2620';

const outlined = (points: string, colour: string) => (
  <polygon points={points} fill={colour} stroke={colour} strokeWidth="8" strokeLinejoin="round" />
);

const FLEECE = [
  [-32, 0],
  [-20, -20],
  [2, -26],
  [24, -18],
  [30, 4],
  [14, 16],
  [-10, 18],
  [-26, 14],
  [0, -4],
] as const;

function Icon({ kind }: { kind: SignKind }) {
  switch (kind) {
    case 'generic':
      return (
        <>
          {[0, 180].map((turn) => (
            <g key={turn} transform={`rotate(${turn})`}>
              {/* An arc of radius 36 about (0, 6), from 194 to 310 degrees. */}
              <path
                d="M-34.9 -2.7A36 36 0 0 1 23.1 -21.6"
                fill="none"
                stroke={INK}
                strokeWidth="13"
              />
              {outlined('44,-34 44,-6 17,-8', INK)}
            </g>
          ))}
        </>
      );
    case 'lumber':
      return (
        <>
          <rect x="-9" y="30" width="18" height="20" fill="#8f4a1e" />
          {outlined('0,-20 40,28 -40,28', '#1f7a3c')}
          {outlined('0,-48 28,-8 -28,-8', '#2a8f49')}
        </>
      );
    case 'wool':
      return (
        <>
          {[-26, -10, 12, 26].map((x) => (
            <rect key={x} x={x - 4} y="20" width="9" height="28" fill={INK} />
          ))}
          {FLEECE.map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="21" ry="19" fill={INK} />
          ))}
          {FLEECE.map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="16" ry="14" fill="#ffffff" />
          ))}
          <ellipse cx="-46" cy="-14" rx="13" ry="18" fill={INK} transform="rotate(29 -46 -14)" />
          <ellipse cx="-32" cy="-26" rx="10" ry="5" fill={INK} transform="rotate(-23 -32 -26)" />
        </>
      );
    case 'grain':
      return (
        <>
          <rect x="-4" y="-14" width="8" height="64" fill="#a8651c" />
          {[-8, 22].flatMap((y) =>
            [-1, 1].map((side) => (
              <ellipse
                key={`${y} ${side}`}
                cx={side * 21}
                cy={y}
                rx="11"
                ry="21"
                fill="#e39a12"
                transform={`rotate(${side * 43} ${side * 21} ${y})`}
              />
            )),
          )}
          <ellipse cx="0" cy="-32" rx="11" ry="20" fill="#e39a12" />
        </>
      );
    case 'brick':
      return (
        <>
          <ellipse cx="0" cy="12" rx="46" ry="36" fill="#c4562a" />
          <rect x="-24" y="-36" width="48" height="24" fill="#c4562a" />
          <ellipse cx="0" cy="-36" rx="32" ry="12" fill="#d96a38" />
          <ellipse cx="0" cy="-36" rx="20" ry="6" fill="#5e2712" />
        </>
      );
    case 'ore':
      return (
        <>
          {outlined('-46,34 -34,-14 -4,-38 24,-22 34,34', '#7d808a')}
          {outlined('-4,-38 24,-22 34,34 2,4', '#93969f')}
          {outlined('6,38 14,12 34,6 48,22 46,38', '#a9acb4')}
        </>
      );
  }
}

/** Corners of the sign, flat at the top and the bottom like the 3D one. */
const HEXAGON = Array.from({ length: 6 }, (_, k) => {
  const a = (k * Math.PI) / 3;
  const r = SIGN_DRAWN * HEX_SIZE;
  return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
}).join(' ');

export function HarbourSign({ at, kind, rate }: { at: Point; kind: SignKind; rate: string }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} aria-hidden="true">
      <polygon
        points={HEXAGON}
        fill="#ffeebf"
        className="stroke-ink-900"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <g transform="translate(0 -4.2) scale(0.105)">
        <Icon kind={kind} />
      </g>
      <text
        y="7.6"
        textAnchor="middle"
        className="font-display"
        fill={INK}
        fontSize="9.4"
        fontWeight="900"
      >
        {rate}
      </text>
    </g>
  );
}
