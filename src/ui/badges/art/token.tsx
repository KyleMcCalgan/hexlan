import type { Grade } from '@/badges';
import { corner, upTo } from './geometry';
import { House } from './parts';
import { At, C, P } from './prims';

/** The round token: how often, and one dot for each step of the grade, so that colour never says it alone. */
export function Token({ g, count }: { g: Grade; count: number | undefined }) {
  const said = count !== undefined && count > 1;
  const text = `×${count ?? 0}`;
  return (
    <At y={49}>
      <C f="#7a4a22" y={1.8} r={14.5} />
      <C f="#fdf0da" r={14} s="#7a4a22" w={1.5} />
      <circle r="10.8" fill="none" stroke="#1f2a33" strokeWidth=".9" opacity=".45" />
      {said && (
        <text
          className="ba-num"
          y="2.8"
          textAnchor="middle"
          fontSize={[0, 0, 11.5, 10, 8.2][text.length] ?? 7}
          fill="#1f2a33"
        >
          {text}
        </text>
      )}
      {upTo(g).map((i) => (
        <C
          key={i}
          f="#1f2a33"
          x={(i - (g - 1) / 2) * (said ? 3.6 : 4.6)}
          y={said ? 6.6 : 0}
          r={said ? 1.2 : 1.8}
        />
      ))}
    </At>
  );
}

const ORDER = [1, 2, 3, 4, 5, 0];
const PLACES = [0, 1, 5, 2, 4];

function City() {
  return (
    <>
      <P f="#d7e2ff" d="M-9 -7H1V3H-9z" />
      <P f="#2f62d8" d="M-10.5 -6.5L-4 -12L2 -6.5z" />
      <P f="#f1f5ff" d="M0 -12H7V3H0z" />
      <P f="#1c3f96" d="M-1.5 -11.5L3.5 -20L8.5 -11.5z" />
    </>
  );
}

/** A road for each time it was earned; six are a settlement, and five settlements grow into cities. */
export function Roads({ count }: { count: number }) {
  const houses = Math.floor(count / 6);
  return (
    <>
      {ORDER.slice(0, count % 6).map((turn) => (
        <g key={turn} transform={`rotate(${turn * 60 - 60})`}>
          <rect x="51" y="-16" width="6.5" height="32" rx="2" fill="#1c3f96" />
          <rect
            x="50"
            y="-16"
            width="5.5"
            height="32"
            rx="2"
            fill="#4a7cf0"
            stroke="#122a66"
            strokeWidth=".8"
          />
        </g>
      ))}
      {PLACES.slice(0, houses).map((c, i) => {
        const [x, y] = corner(c, 61);
        return (
          <At key={c} x={x} y={y + 5} s={0.95}>
            {houses - 5 > i ? <City /> : <House roof="#2f62d8" />}
          </At>
        );
      })}
    </>
  );
}
