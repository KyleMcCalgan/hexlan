import type { CSSProperties, ReactNode } from 'react';
import type { Grade } from '@/badges';
import { SIX, corner, hexPath } from './geometry';
import { At, C, L, P } from './prims';

// The frame is the grade: planks and rope, stone and moss, bevelled gold, dark green with lanterns.
// Each side is drawn as the right-hand one and turned.

const side = (o: number, i: number): string =>
  `M${o * 0.866} ${-o / 2}V${o / 2}L${i * 0.866} ${i / 2}V${-i / 2}z`;
const FULL = side(55, 43);
const RICH = side(56, 42.5);
const pick = (colours: readonly string[], i: number): string => colours[i % colours.length] ?? '';

const sides = (each: (i: number) => ReactNode) =>
  SIX.map((i) => (
    <g key={i} transform={`rotate(${i * 60})`}>
      {each(i)}
    </g>
  ));
const corners = (r: number, each: (i: number) => ReactNode) =>
  SIX.map((i) => {
    const [x, y] = corner(i, r);
    return (
      <At key={i} x={x} y={y}>
        {each(i)}
      </At>
    );
  });

const WOOD = ['#9a6330', '#835022', '#8f5a2a', '#ab7440', '#c0884f', '#b67d45'];
function Timber() {
  return (
    <>
      {sides((i) => (
        <>
          <P f={pick(WOOD, i)} s="#4a2a10" w={1.2} d={FULL} />
          <L c="#5b3a18" w={0.8} o={0.7} d="M41 -17V6M44 -8V20M39.5 12V20" />
        </>
      ))}
      {corners(50, (i) => (
        <g transform={`rotate(${i * 60})`}>
          <P f="#e7cf9c" s="#7d6a43" w={1} d="M-6 -6H6V6H-6z" />
          <L c="#a98d58" d="M-6 -2.5H6M-6 1H6M-6 4H6" />
        </g>
      ))}
    </>
  );
}

const ROCK = ['#8b949d', '#727c86', '#7f8892', '#a4adb5', '#c3cad1', '#b3bbc3'];
const BLOCK = ['#d3d9de', '#b3bbc3', '#8b949d', '#7f8892', '#a4adb5', '#c3cad1'];
function Stone() {
  return (
    <>
      {sides((i) => (
        <>
          <P f="#525b64" s="#3c4249" w={1.2} d={FULL} />
          {[-20, -6, 6].map((y, k) => (
            <rect
              key={y}
              x={37.7 + (k % 2) * 0.4}
              y={y}
              width="9.4"
              height={[11.8, 9.8, 13.8][k]}
              rx="2"
              fill={pick(ROCK, i + (k === 1 ? 5 : 0))}
              stroke="#3c4249"
              strokeWidth=".8"
            />
          ))}
        </>
      ))}
      {corners(50.5, (i) => (
        <P f={pick(BLOCK, i)} s="#3c4249" w={1.2} d={hexPath(9)} />
      ))}
      <P f="#6fb53a" s="#2f6b1c" w={0.8} d="M-45 22Q-43 15 -39 19Q-36 14 -33 22z" />
      <P f="#6fb53a" s="#2f6b1c" w={0.8} d="M27 -32Q30 -38 33 -34Q37 -37 39 -31z" />
    </>
  );
}

const GOLD = ['#d99a12', '#a86b00', '#c98a10', '#f0b21e', '#ffd84f', '#fbc02a'];
const RIM = ['#ffd968', '#d99a12', '#f0b21e', '#ffe583', '#fff3b8', '#ffe583'];
const LIP = ['#8a5800', '#7a4a00', '#8a5800', '#b87a08', '#c98a10', '#a86b00'];
const OUTER = side(56, 53);
const INNER = side(45, 42.5);
function Gold({ uid }: { uid: string }) {
  return (
    <>
      {sides((i) => (
        <>
          <P f={pick(GOLD, i)} s="#7a4a00" w={1.2} d={RICH} />
          <path d={OUTER} fill={pick(RIM, i)} />
          <path d={INNER} fill={pick(LIP, i)} />
        </>
      ))}
      <L c="#fffaf0" w={2.6} o={0.85} d="M-40 -22V-8M-33 -31L-22 -37.5M20 -38L27 -34" />
      {corners(50, () => (
        <>
          <C f="#a86b00" y={1} r={6.4} />
          <C f="#ffd84f" r={6} s="#7a4a00" w={1.1} />
          <C f="#fff6d0" x={-1.8} y={-2} r={1.9} />
        </>
      ))}
      <g clipPath={`url(#${uid}ring)`}>
        <path className="ba-loop ba-shine" d="M-14 -70H4L-10 70H-28z" fill="#fff" />
      </g>
    </>
  );
}

const PINE = ['#0e5557', '#0a4448', '#0c4c50', '#136366', '#1f8f8a', '#14716f'];
function Starlight({ uid }: { uid: string }) {
  return (
    <>
      {sides((i) => (
        <P f={pick(PINE, i)} s="#03191d" w={1.2} d={RICH} />
      ))}
      <L c="#fbc02a" w={1.7} d={hexPath(53.5)} />
      <L c="#fbc02a" w={1.4} d={hexPath(44)} />
      <g clipPath={`url(#${uid}ring)`}>
        <rect
          className="ba-loop ba-runner"
          x="-13"
          y="-1.6"
          width="26"
          height="3.2"
          rx="1.6"
          fill="#fff6d0"
        />
        <rect
          className="ba-loop ba-runner ba-half"
          x="-13"
          y="-1.6"
          width="26"
          height="3.2"
          rx="1.6"
          fill="#fff6d0"
        />
      </g>
      {corners(52, (i) => (
        <>
          <rect x="-3.6" y="-5" width="7.2" height="9.5" rx="1.5" fill="#39555a" stroke="#3b2500" />
          {/* Its light is a group of its own: the celebration lights the six one by one. */}
          <g className="ba-lamp" style={{ '--i': i } as CSSProperties}>
            <circle r="12" fill={`url(#${uid}glow)`} />
            <rect
              x="-3.6"
              y="-5"
              width="7.2"
              height="9.5"
              rx="1.5"
              fill="#ffe583"
              stroke="#3b2500"
            />
            <path d="M0 -3q3 3.5 0 6q-3 -2.5 0 -6z" fill="#f08a1e" />
          </g>
          <P f="#a86b00" s="#3b2500" d="M-4 -5H4L2.5 -8.5H-2.5zM-4.5 4H4.5V6.5H-4.5z" />
        </>
      ))}
    </>
  );
}

export function Frame({ g, uid }: { g: Grade; uid: string }) {
  if (g === 1) return <Timber />;
  if (g === 2) return <Stone />;
  if (g === 3) return <Gold uid={uid} />;
  return <Starlight uid={uid} />;
}

/** What a tile stands on, seen a little from above, as on the board. */
export const EDGE: Readonly<Record<Grade, string>> = {
  1: '#5b3a18',
  2: '#4a525a',
  3: '#7a4a00',
  4: '#03191d',
};
