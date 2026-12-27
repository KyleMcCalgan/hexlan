import type { ReactNode } from 'react';
import type { BadgeId, Grade } from '@/badges';
import { SIX, corner, hexPath, upTo } from './geometry';
import { C, L, P } from './prims';
import { LIGHT } from './sky';
import { GLYPHS } from './glyphs';

/** From this width down a badge is drawn in a few big shapes. */
export const SMALL = 56;

const RINGS: Readonly<Record<Grade, { ring: string; edge: string; ground: string }>> = {
  1: { ring: '#a86c38', edge: '#4a2a10', ground: '#93a77d' },
  2: { ring: '#96a0a9', edge: '#3c4249', ground: '#6fae4c' },
  3: { ring: '#fbc02a', edge: '#7a4a00', ground: '#b98a3c' },
  4: { ring: '#14716f', edge: '#03191d', ground: '#245a5c' },
};

/** The corners of the four frames, large: rope, blocks, studs, lanterns. */
const mark = (g: Grade, i: number): ReactNode => {
  if (g === 1)
    return (
      <g transform={`rotate(${i * 60})`}>
        <P f="#f0dcae" s="#5b3a18" w={2} d="M-7 -6H7V6H-7z" />
      </g>
    );
  if (g === 2) return <P f="#dfe4e8" s="#3c4249" w={2} d={hexPath(9)} />;
  if (g === 3) return <C f="#ffe583" r={7} s="#7a4a00" w={2} />;
  return (
    <>
      <C f="#ffb52e" r={9.5} o={0.5} />
      <P f="#ffe583" s="#3b2500" w={2} d="M-4.5 -6H4.5V6H-4.5z" />
    </>
  );
};

const WINDOW = hexPath(46);
const RIM = hexPath(54);

/** A badge the size of a fingernail: under a name in the lobby. */
export function SmallBadge({
  id,
  grade: g,
  size,
  label,
}: {
  id: BadgeId;
  grade: Grade;
  size: number;
  label: string | null;
}) {
  const { ring, edge, ground } = RINGS[g];
  const wide = 9 * g + 8;
  return (
    <svg
      viewBox="-55 -60 110 120"
      width={size}
      height={(size * 120) / 110}
      className="ba"
      {...(label === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      <path d={RIM} fill={ring} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
      <path d={WINDOW} fill={LIGHT[g].sky[g === 4 ? 0 : 1]} stroke={edge} strokeWidth="2" />
      <path d="M-39.8 12H39.8V23L0 46L-39.8 23z" fill={ground} />
      {g === 4 && <L c="#fbc02a" w={2.4} d={hexPath(50)} />}
      {SIX.map((i) => {
        const [x, y] = corner(i, 50);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {mark(g, i)}
          </g>
        );
      })}
      {GLYPHS[id]}
      <rect
        x={-wide / 2}
        y="41"
        width={wide}
        height="15"
        rx="7.5"
        fill="#fdf0da"
        stroke={edge}
        strokeWidth="2.4"
      />
      {upTo(g).map((i) => (
        <C key={i} f="#1f2a33" x={(i - (g - 1) / 2) * 9} y={48.5} r={3.2} />
      ))}
    </svg>
  );
}
