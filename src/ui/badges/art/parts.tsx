import { At, C, L, P } from './prims';

// Pieces of the island that several scenes share.

const PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1],
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
};

export function Die({ n }: { n: number }) {
  return (
    <>
      <rect x="-10" y="-8" width="20" height="21" rx="4.6" fill="#c9b48c" stroke="#7d6a43" />
      <rect x="-10" y="-10.5" width="20" height="20" rx="4.6" fill="#fffaf0" stroke="#7d6a43" />
      {(PIPS[n] ?? []).map(([x, y]) => (
        <C key={`${x} ${y}`} f="#1f2a33" x={x * 5.2} y={y * 5.2 - 0.5} r={2.1} />
      ))}
    </>
  );
}

export function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      <path d="M0 0L-5 0L0 -13z" fill="#2f7a34" />
      <path d="M0 0L5 0L0 -13z" fill="#22602b" />
    </At>
  );
}

export function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      <L c="#6b3d17" w={3.4} d="M0 0Q-2 -12 3 -23" />
      <L c="#a8713a" w={2} d="M0 0Q-2 -12 3 -23" />
      <P f="#2f8f3e" s="#175523" d="M3 -23Q-6 -33 -15 -22Q-6 -26 3 -23z" />
      <P f="#2f8f3e" s="#175523" d="M3 -23Q12 -33 20 -21Q11 -26 3 -23z" />
      <P f="#48ad4b" s="#175523" d="M3 -23Q-6 -24 -9 -12Q-3 -20 3 -23z" />
      <P f="#48ad4b" s="#175523" d="M3 -23Q12 -23 14 -11Q9 -19 3 -23z" />
      <P f="#5cc158" s="#175523" d="M3 -23Q-1 -33 6 -37Q9 -30 3 -23z" />
      <C f="#7a4a22" x={1.4} y={-21} r={1.8} />
      <C f="#7a4a22" x={4.8} y={-20.6} r={1.8} />
    </At>
  );
}

export function Cloud({
  x,
  y,
  s = 1,
  f = '#fff',
  o = 0.88,
}: {
  x: number;
  y: number;
  s?: number;
  f?: string;
  o?: number;
}) {
  return (
    <At x={x} y={y} s={s}>
      <path
        d="M-14 5a5.5 5.5 0 0 1 2-10 8 8 0 0 1 15-3 7 7 0 0 1 11 4 5 5 0 0 1 1 9z"
        fill={f}
        opacity={o}
      />
    </At>
  );
}

export function House({ roof, lit = false }: { roof: string; lit?: boolean }) {
  return (
    <>
      <P f="#e8c795" d="M-6 -7H3V2H-6z" />
      <P f="#c79a5c" d="M3 -7L7 -8.5V0L3 2z" />
      <P f={roof} d="M-8 -6.5L-1.5 -14L4.5 -6.5z" />
      <P f={roof} d="M-1.5 -14L4 -15L9 -8L4.5 -6.5z" />
      <P f={lit ? '#ffe27a' : '#7a4a22'} d="M-3 -3.5H0V2H-3z" />
    </>
  );
}

const WOOL = [
  [-6, 0],
  [-3, -3.5],
  [2, -4],
  [6, -1.5],
  [4, 2],
  [-2, 2.5],
] as const;

export function Sheep({ cross = false, legs = true }: { cross?: boolean; legs?: boolean }) {
  return (
    <>
      {legs && <L c="#4a3b33" w={2} d="M-4.5 3v4M-1 4v3.5M3 4v3.5M6 3v4" />}
      {WOOL.map(([x, y]) => (
        <C key={`${x}`} f="#fff" x={x} y={y} r={3.7} s="#9d9486" />
      ))}
      <C f="#fff" y={-0.5} r={6.5} ry={4} />
      <C f="#e9c9a8" x={9} y={-2} r={2.9} ry={3.9} s="#6d5442" />
      <P f="#e9c9a8" s="#6d5442" w={0.8} d="M8.6 -4.4Q6.6 -6.6 4.4 -5Q5.6 -3 8.6 -4.4z" />
      <C f="#2b2320" x={9.8} y={-2.8} r={0.8} />
      {cross && <L c="#2b2320" w={0.7} d="M8.3 -4.9l2.6 -.8" />}
    </>
  );
}

/** What a card stands for, by colour: brick, grain, wool, ore, lumber. */
export const GOODS = ['#e2502b', '#e6c96a', '#9dbb58', '#a3abb2', '#3f8a45'] as const;
export const goods = (i: number): string => GOODS[i % GOODS.length] ?? '#e2502b';

export function Card({ f }: { f: string }) {
  return (
    <>
      <rect
        x="-4"
        y="-5.5"
        width="8"
        height="11"
        rx="1.5"
        fill="#fff6dc"
        stroke="#a86b00"
        strokeWidth=".8"
      />
      <rect x="-2.7" y="-4.2" width="5.4" height="8.4" rx=".8" fill={f} />
    </>
  );
}

export function Boat({ sail }: { sail: string }) {
  return (
    <>
      <P f="#8c5522" d="M-8 0H8L5 5H-5z" />
      <L c="#5b3a18" w={1.1} d="M0 0V-13" />
      <P f={sail} d="M1 -13L8 -2.5H1z" />
      <P f="#fffaf0" d="M-1 -11L-6.5 -2.5H-1z" />
    </>
  );
}

export function Wheel({ x, y, r = 2.3 }: { x: number; y: number; r?: number }) {
  return (
    <>
      <C f="#8c5522" x={x} y={y} r={r} s="#4a2a10" w={r * 0.42} />
      <C f="#e7cf9c" x={x} y={y} r={r * 0.3} />
    </>
  );
}

export function Wagon() {
  return (
    <>
      <L c="#6b3d17" w={1.6} d="M-6 3H6" />
      <P f="#fffaf0" s="#7d6a43" d="M-6 2C-7 -8 7 -8 6 2z" />
      <L c="#c9b48c" w={0.8} d="M-2 -5V2M2 -5V2" />
      <Wheel x={-3.6} y={4.5} />
      <Wheel x={3.6} y={4.5} />
    </>
  );
}

export type Mood = 'glad' | 'flat' | 'sad' | 'gasp' | 'asleep' | 'cross' | 'grin';

const MOUTHS: Readonly<Record<Mood, string>> = {
  glad: 'M-2.8 2.2Q0 4.8 2.8 2.2',
  grin: 'M-3.6 1.6Q0 6 3.6 1.6z',
  flat: 'M-2.2 3.2H2.2',
  sad: 'M-2.6 4Q0 1.6 2.6 4',
  gasp: 'M-1.3 3a1.3 1.7 0 1 0 2.6 0a1.3 1.7 0 1 0 -2.6 0z',
  asleep: 'M-1.4 3.4H1.4',
  cross: 'M-2.4 3.8Q0 2.2 2.4 3.8',
};

/** Two eyes and a mouth, for anything that has something to say about it. */
export function Face({
  mood,
  x = 0,
  y = 0,
  s = 1,
  ink = '#1f2a33',
}: {
  mood: Mood;
  x?: number;
  y?: number;
  s?: number;
  ink?: string;
}) {
  const open = mood === 'grin' || mood === 'gasp';
  return (
    <At x={x} y={y} s={s}>
      {mood === 'asleep' ? (
        <L c={ink} w={1.1} d="M-4.4 -.8q1.5 1.5 3 0M1.4 -.8q1.5 1.5 3 0" />
      ) : (
        <>
          <C f="#fff" x={-2.8} y={-1} r={2} />
          <C f="#fff" x={2.8} y={-1} r={2} />
          <C f={ink} x={-2.4} y={-0.8} r={1.1} />
          <C f={ink} x={3.2} y={-0.8} r={1.1} />
        </>
      )}
      {mood === 'cross' && <L c={ink} w={1.1} d="M-5 -3.8L-1.4 -2.6M5 -3.8L1.4 -2.6" />}
      {mood === 'sad' && <L c={ink} w={0.9} d="M-5 -2.8L-2 -4M5 -2.8L2 -4" />}
      <path
        d={MOUTHS[mood]}
        fill={open ? '#5e1a14' : 'none'}
        stroke={ink}
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </At>
  );
}

export interface Paint {
  f: string;
  dark: string;
  s: string;
}
export const RED: Paint = { f: '#e2502b', dark: '#b13415', s: '#5c1706' };
export const BLUE: Paint = { f: '#4a7cf0', dark: '#2f55c4', s: '#142a66' };
export const PINK: Paint = { f: '#e268b4', dark: '#b8408c', s: '#5e1744' };
export const SAND: Paint = { f: '#f0c98a', dark: '#cf9d55', s: '#6b4415' };
export const LEAF: Paint = { f: '#7fc257', dark: '#569437', s: '#264d14' };

/** Somebody at the table: a painted wooden piece with a face, so nobody in particular. Stands on 0 0, 26 high. */
export function Pawn({ c, mood = 'glad', arms }: { c: Paint; mood?: Mood; arms?: string }) {
  return (
    <>
      {arms !== undefined && <L c={c.s} w={4.4} d={arms} />}
      <P f={c.f} s={c.s} w={1.1} d="M-8 0Q-7 -9 -3.6 -12.5H3.6Q7 -9 8 0Q0 2.6 -8 0z" />
      <P f={c.dark} s="none" d="M2.6 -12H3.6Q7 -9 7.5 -.4Q5 .8 3 .9Q5 -7 2.6 -12z" />
      <C f={c.f} y={-17.5} r={7.6} s={c.s} w={1.1} />
      <C f="#fff" x={-3.4} y={-22} r={1.8} ry={1} o={0.55} />
      <Face mood={mood} y={-17} s={1.05} />
      {arms !== undefined && <L c={c.f} w={2.6} d={arms} />}
    </>
  );
}

const HOOD = '#231a40';
const MASK = '#1f2a33';

/** The robber's head: hood, mask and two big eyes. The middle of the face is 0 -9.5. */
export function BanditHead({
  mood = 'sly',
  eyes,
}: {
  mood?: 'sly' | 'grin' | 'calm';
  eyes?: boolean;
}) {
  return (
    <>
      <P
        f="#6d5aa3"
        s={HOOD}
        w={1.2}
        d="M-13 -2C-15 -16 -8 -25 3 -29C2 -25 5 -23 8 -20C13 -15 14 -8 13 -2Q0 6 -13 -2z"
      />
      <C f="#f2cfa6" y={-9.5} r={9.6} ry={9} s={HOOD} w={1} />
      <P f={MASK} s="none" d="M-9.5 -13.5Q0 -16 9.5 -13.5L9.3 -8Q0 -10.5 -9.3 -8z" />
      <C f="#fff" x={-5} y={-11.5} r={3.3} ry={2.7} />
      <C f="#fff" x={5} y={-11.5} r={3.3} ry={2.7} />
      {eyes !== false && (
        <>
          <C f="#12181d" x={-5} y={-11.3} r={1.5} />
          <C f="#12181d" x={5} y={-11.3} r={1.5} />
        </>
      )}
      {mood === 'sly' && <L c="#12181d" w={1.4} d="M-4 -4Q0 -.5 5 -5" />}
      {mood === 'grin' && (
        <P f="#fff" s="#12181d" w={1} d="M-5 -5.5Q0 -4 5 -5.5Q3 -.5 0 -.5T-5 -5.5z" />
      )}
      {mood === 'calm' && <L c="#12181d" w={1.4} d="M-3.5 -4Q0 -1.5 3.5 -4" />}
    </>
  );
}

export function Sack({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      <P f="#c98a4a" s="#6b3d17" d="M-7 -5C-12 4 -9 13 0 13S12 4 7 -5z" />
      <P f="#e7b277" s="#6b3d17" d="M-6 -10H6L7 -5H-7z" />
      <L c="#6b3d17" w={1.4} d="M-6 -5H6" />
    </At>
  );
}

/** The prize: two handles on a foot. Stands on 0 0, 26 high. */
export function Cup() {
  return (
    <>
      <L c="#7a4a00" w={3.6} d="M-7.5 -22C-15 -23 -14 -11 -5 -11.5M7.5 -22C15 -23 14 -11 5 -11.5" />
      <L c="#fbc02a" w={1.8} d="M-7.5 -22C-15 -23 -14 -11 -5 -11.5M7.5 -22C15 -23 14 -11 5 -11.5" />
      <P f="#d99a12" s="#7a4a00" d="M-2 -9H2L3 -3H-3z" />
      <P f="#fbc02a" s="#7a4a00" w={1.1} d="M-8.5 -25H8.5C9 -13 5 -8 0 -8S-9 -13 -8.5 -25z" />
      <P f="#d99a12" s="none" d="M4 -24.4H8C8 -14 5 -9 1.5 -8.6C4.5 -12 4.6 -18 4 -24.4z" />
      <P f="#8c5522" s="#4a2a10" d="M-6.5 -4H6.5V0H-6.5z" />
      <L c="#fff6d0" w={1.6} d="M-5.5 -21.5Q-5.6 -16 -3.6 -13" />
    </>
  );
}

export function Flag({ x, y, h = 14, f }: { x: number; y: number; h?: number; f: string }) {
  return (
    <At x={x} y={y}>
      <L c="#6b3d17" w={1.2} d={`M0 0V${-h}`} />
      <P f={f} d={`M0 ${-h}L8 ${-h + 2.8}L0 ${-h + 5.6}z`} />
    </At>
  );
}

/** Asleep. */
export function Zzz({
  x,
  y,
  s = 1,
  c = '#1f2a33',
}: {
  x: number;
  y: number;
  s?: number;
  c?: string;
}) {
  return (
    <At x={x} y={y} s={s}>
      <L c={c} w={1.5} d="M0 0h4l-4 4.5h4" />
      <L c={c} w={1.3} d="M6 -7h3.2l-3.2 3.6h3.2" />
      <L c={c} w={1.1} d="M10.5 -12.5h2.4l-2.4 2.7h2.4" />
    </At>
  );
}

/** Somebody's breath, gone at speed. */
export function Puff({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      <P
        f="#fffaf0"
        s="#9d9486"
        w={0.8}
        d="M-6 2a3.2 3.2 0 0 1 1-6a4 4 0 0 1 7-1a3.4 3.4 0 0 1 4 6.5z"
      />
    </At>
  );
}

export function Gull({
  x,
  y,
  s = 1,
  flip = false,
}: {
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
}) {
  return (
    <At x={x} y={y} s={s} flip={flip}>
      <L c="#d9822b" w={1.2} d="M-1 3V7M2 3V7" />
      <P
        f="#fffaf0"
        s="#5a6771"
        d="M-10 0Q-4 -6 2 -4Q3 -11 7.5 -10.5Q11 -10 10 -6Q9 4 0 4Q-6 4 -10 0z"
      />
      <P f="#b4bcc3" s="#5a6771" w={0.7} d="M-10 0Q-3 -4 3 -1Q-2 4 -10 0z" />
      <P f="#fbc02a" s="#7a4a00" w={0.7} d="M10.2 -8.5L15 -6.5L9.8 -5.6z" />
      <C f="#1f2a33" x={7.6} y={-7.8} r={0.9} />
    </At>
  );
}
