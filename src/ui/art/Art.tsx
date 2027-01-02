import type { ReactNode } from 'react';

/**
 * Every picture of the interface, by name. They are drawn here as simple shapes on a 48 x 48 grid; a rendered
 * image can replace any of them without touching the screens that use it. All original (asset-register.csv).
 */

/** A box seen from the front, a little from above and the right. */
function Box({
  x,
  y,
  w,
  h,
  d,
  front,
  side,
  top,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  d: number;
  front: string;
  side: string;
  top: string;
}) {
  const u = d * 0.7;
  return (
    <g stroke="#00000055" strokeWidth="0.8" strokeLinejoin="round">
      <path d={`M${x} ${y}h${w}v${h}h${-w}z`} fill={front} />
      <path d={`M${x} ${y}l${d} ${-u}h${w}l${-d} ${u}z`} fill={top} />
      <path d={`M${x + w} ${y}l${d} ${-u}v${h}l${-d} ${u}z`} fill={side} />
    </g>
  );
}

function Log({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x} ${y}l21 -7`} stroke="#6b3d17" strokeWidth="13" strokeLinecap="round" />
      <path d={`M${x} ${y - 2}l21 -7`} stroke="#9a5f2b" strokeWidth="7" strokeLinecap="round" />
      <circle cx={x} cy={y} r="6.5" fill="#f2cf91" stroke="#6b3d17" strokeWidth="1.5" />
      <circle cx={x} cy={y} r="3" fill="none" stroke="#c08a45" strokeWidth="1.3" />
    </g>
  );
}

function Ear({ turn }: { turn: number }) {
  return (
    <g transform={`rotate(${turn} 24 46)`}>
      <path d="M24 46V16" stroke="#b97a12" strokeWidth="2.4" strokeLinecap="round" />
      {[14, 21, 28].flatMap((y) =>
        [-1, 1].map((s) => (
          <ellipse
            key={`${y}${s}`}
            cx={24 + s * 4.2}
            cy={y}
            rx="3.3"
            ry="5.6"
            transform={`rotate(${s * 28} ${24 + s * 4.2} ${y})`}
            fill="#ffcf3f"
            stroke="#a96f0a"
            strokeWidth="1"
          />
        )),
      )}
      <ellipse cx="24" cy="8" rx="3.2" ry="5.8" fill="#ffdc68" stroke="#a96f0a" strokeWidth="1" />
    </g>
  );
}

const WOOL = [
  [13, 25],
  [18, 17],
  [27, 14],
  [35, 19],
  [38, 27],
  [32, 32],
  [23, 33],
  [15, 31],
] as const;

const PICTURES = {
  brick: (
    <>
      <Box x={3} y={29} w={17} h={11} d={5} front="#d2562b" side="#9c3515" top="#f08a5c" />
      <Box x={23} y={29} w={17} h={11} d={5} front="#d2562b" side="#9c3515" top="#f08a5c" />
      <Box x={13} y={16} w={17} h={11} d={5} front="#dd6334" side="#a63c19" top="#f59a6d" />
    </>
  ),
  lumber: (
    <>
      <Log x={13} y={22} />
      <Log x={8.5} y={34} />
      <Log x={19} y={39} />
    </>
  ),
  wool: (
    <>
      <path
        d="M17 32v10M23 34v9M30 34v9M35 31v10"
        stroke="#4a3b33"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      {WOOL.map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="7.6" fill="#fff" stroke="#9d9486" strokeWidth="1.4" />
      ))}
      <ellipse cx="26" cy="24" rx="13" ry="9.5" fill="#fff" />
      <path
        d="M21 20q3 3 6 0M28 26q3 3 6 0M18 27q3 3 6 0"
        stroke="#d6cebf"
        strokeWidth="1.5"
        fill="none"
      />
      <ellipse cx="9" cy="21" rx="5.6" ry="7.6" fill="#e9c9a8" stroke="#6d5442" strokeWidth="1.4" />
      <ellipse
        cx="14.5"
        cy="16.5"
        rx="4.4"
        ry="2.4"
        fill="#e9c9a8"
        stroke="#6d5442"
        strokeWidth="1.2"
        transform="rotate(-20 14.5 16.5)"
      />
      <circle cx="7.6" cy="20" r="1.3" fill="#2b2320" />
    </>
  ),
  grain: (
    <>
      <Ear turn={-22} />
      <Ear turn={22} />
      <Ear turn={0} />
    </>
  ),
  ore: (
    <g strokeLinejoin="round" stroke="#3c4249" strokeWidth="1.2">
      <path d="M13 27L19 11l13-3 8 10-2 12-14 5z" fill="#8d96a0" />
      <path d="M19 11l13-3 8 10-11 2z" fill="#c3cad1" />
      <path d="M29 20l11-2-2 12-9 3z" fill="#6c757f" />
      <path d="M3 38l4-12 10-3 8 7-2 11-13 2z" fill="#7d8690" />
      <path d="M7 26l10-3 8 7-10 2z" fill="#b3bbc3" />
      <path d="M25 42l3-11 9-3 8 6-1 8-10 3z" fill="#717a84" />
      <path d="M28 31l9-3 8 6-9 2z" fill="#a9b1ba" />
    </g>
  ),
  star: (
    <path
      d="M24 4l6 13 14 1.6-10.5 9.6 3 14L24 35l-12.5 7.2 3-14L4 18.6 18 17z"
      fill="#ffcb2e"
      stroke="#8a5a00"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
  ),
  cards: (
    <g strokeLinejoin="round" stroke="#a86b00" strokeWidth="1.6">
      <rect
        x="6"
        y="12"
        width="24"
        height="32"
        rx="4"
        fill="#f7dfa9"
        transform="rotate(-14 18 28)"
      />
      <rect
        x="11"
        y="9"
        width="24"
        height="33"
        rx="4"
        fill="#fdeec7"
        transform="rotate(-5 23 26)"
      />
      <rect x="17" y="6" width="25" height="35" rx="4" fill="#fff6dc" />
      <rect x="20.5" y="9.5" width="18" height="28" rx="2.5" fill="#1c6f94" stroke="none" />
      <path d="M29.5 16l7 4v7l-7 4-7-4v-7z" fill="#ffd968" stroke="none" />
    </g>
  ),
  hand: (
    <g strokeLinejoin="round" stroke="#7a4a22" strokeWidth="1.6">
      <rect
        x="8"
        y="8"
        width="24"
        height="33"
        rx="4"
        fill="#e7b277"
        transform="rotate(-10 20 25)"
      />
      <rect x="16" y="6" width="25" height="35" rx="4" fill="#f7dfa9" />
      <path d="M28.500 14l8.500 5v9.500l-8.500 5-8.500-5V19z" fill="#c98a4a" />
    </g>
  ),
  cardBack: (
    <g strokeLinejoin="round">
      <rect
        x="9"
        y="4"
        width="30"
        height="40"
        rx="4.500"
        fill="#fff6dc"
        stroke="#a86b00"
        strokeWidth="1.6"
      />
      <rect x="12.500" y="7.500" width="23" height="33" rx="2.500" fill="#1c6f94" />
      <path d="M24 15l8 4.500v9L24 33l-8-4.500v-9z" fill="#ffd968" />
    </g>
  ),
  knight: (
    <g strokeLinejoin="round" stroke="#3c4249" strokeWidth="1.8">
      <path d="M24 4c5-2 11 0 13 5-5-1-9 0-11 3z" fill="#d2562b" />
      <path d="M10 26c0-10 6-16 14-16s14 6 14 16v14l-9 4V30H19v14l-9-4z" fill="#b3bbc3" />
      <path d="M10 25h28v5H10z" fill="#7d8690" />
    </g>
  ),
  trade: (
    <g fill="currentColor">
      <path d="M8 21a16 13 0 0 1 25-8l4-4 3 14-14-1 4-4a11 9 0 0 0-16 4z" />
      <path d="M40 27a16 13 0 0 1-25 8l-4 4-3-14 14 1-4 4a11 9 0 0 0 16-4z" />
    </g>
  ),
  arrow: (
    <path
      d="M5 18h20V8l18 16-18 16V30H5z"
      fill="#fbc02a"
      stroke="#8a5800"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  ),
  harbour: (
    <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
      <circle cx="24" cy="9" r="4.5" />
      <path d="M24 14v28M15 21h18M7 28c1 9 8 14 17 14s16-5 17-14" />
    </g>
  ),
  build: (
    <g transform="rotate(38 24 24)" strokeLinejoin="round" strokeWidth="1.4">
      <rect x="20.5" y="17" width="7" height="28" rx="3" fill="#d99a55" stroke="#6b3d17" />
      <path d="M10 6h22l7 6-3 1-4-1v6H10z" fill="#e8ecee" stroke="#4a5156" />
    </g>
  ),
  menu: (
    <path
      d="M10 14h28M10 24h28M10 34h28"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
    />
  ),
  check: (
    <path
      d="M9 25l10 10 20-22"
      stroke="currentColor"
      strokeWidth="7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  cross: (
    <path
      d="M12 12l24 24M36 12L12 36"
      stroke="currentColor"
      strokeWidth="7"
      strokeLinecap="round"
    />
  ),
  clock: (
    <>
      <circle cx="24" cy="25" r="17" fill="#fffaf0" stroke="#fbc02a" strokeWidth="5" />
      <path
        d="M24 15v11l7 5"
        stroke="#07343a"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </>
  ),
  soundOn: (
    <>
      <path d="M6 18h9l12-10v32L15 30H6z" fill="currentColor" />
      <path
        d="M33 17q5 7 0 14M38 11q10 13 0 26"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  soundOff: (
    <>
      <path d="M6 18h9l12-10v32L15 30H6z" fill="currentColor" />
      <path
        d="M33 18l11 12M44 18L33 30"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  chevron: (
    <path
      d="M17 9l15 15-15 15"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
  recentre: (
    <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" fill="none">
      <path d="M6 16V6h10M32 6h10v10M42 32v10H32M16 42H6V32" />
      <path d="M24 15l8 4.500v9L24 33l-8-4.500v-9z" strokeLinejoin="round" />
    </g>
  ),
  ship: (
    <g strokeLinejoin="round">
      <path d="M24 3v33" stroke="#6b3d17" strokeWidth="3" strokeLinecap="round" />
      <path d="M25.500 2.500l9 3-9 3z" fill="#e0532f" />
      <path d="M10 9q15 4 28 0 5 11 1 21-15 4-30 0 4-10 1-21z" fill="#fff6df" />
      <path d="M12 16q13 3 28 0l.6 7q-15 3-29 0z" fill="#2f9fb3" />
      <path
        d="M10 9q15 4 28 0 5 11 1 21-15 4-30 0 4-10 1-21z"
        fill="none"
        stroke="#00000055"
        strokeWidth="1.2"
      />
      <path d="M4 31q20 6 41-1-2 13-10 15H15Q6 43 4 31z" fill="#8a4f22" />
      <path d="M4 31q20 6 41-1l-1 4q-20 6-39 1z" fill="#c98a4b" />
    </g>
  ),
  pirate: (
    <g strokeLinejoin="round">
      <path d="M24 2v34" stroke="#17141c" strokeWidth="3" strokeLinecap="round" />
      <path d="M23 2L12 5l11 4z" fill="#d8322c" />
      <path
        d="M9 9q15 4 30 0 5 12 2 23l-5-3-5 4-6-4-6 4-5-4-6 3q3-12 1-23z"
        fill="#37313f"
        stroke="#17141c"
        strokeWidth="1.4"
      />
      <path d="M13 14l9 6-7 1zM35 14l-9 6 7 1z" fill="#ffe9c0" />
      <path d="M14 24h20l-3 5-3-4-4 5-4-5-3 4z" fill="#ffe9c0" />
      <path d="M3 32q21 7 43-2-2 14-10 16H14Q5 43 3 32z" fill="#241f2b" />
      <path d="M3 32q21 7 43-2l-1 4Q24 42 4 36z" fill="#5b5168" />
    </g>
  ),
  gold: (
    <g stroke="#8a5606" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M4 34l6-10 11 1 5 9-4 9H9z" fill="#eda51f" />
      <path d="M4 34l6-10 11 1-5 8z" fill="#ffdf6e" stroke="none" />
      <path d="M23 35l7-9 11 2 4 9-6 7H27z" fill="#e39a16" />
      <path d="M23 35l7-9 11 2-7 7z" fill="#ffd452" stroke="none" />
      <path d="M14 19l6-11 12-1 5 10-6 9H19z" fill="#f4b52c" />
      <path d="M14 19l6-11 12-1-5 9z" fill="#fff0a0" stroke="none" />
      <path
        d="M41 6l1.500 4 4 1.500-4 1.500L41 17l-1.500-4-4-1.500 4-1.500z"
        fill="#fff"
        stroke="none"
      />
    </g>
  ),
  road: (
    <g transform="rotate(-24 24 24)">
      <Box x={5} y={20} w={33} h={9} d={5} front="#c98a4a" side="#8c5522" top="#e7b277" />
    </g>
  ),
  settlement: (
    <g stroke="#00000066" strokeWidth="1" strokeLinejoin="round">
      <path d="M9 24h19v18H9z" fill="#e8c795" />
      <path d="M28 24l11-5v17l-11 6z" fill="#c79a5c" />
      <path d="M5 25L18 9l13 16z" fill="#b5522c" />
      <path d="M18 9l13-3 12 14-12 5z" fill="#8f3d1e" />
      <path d="M15 31h7v11h-7z" fill="#7a4a22" />
    </g>
  ),
  city: (
    <g stroke="#00000066" strokeWidth="1" strokeLinejoin="round">
      <path d="M4 27h24v16H4z" fill="#e8c795" />
      <path d="M2 27l7-8h16l7 8z" fill="#b5522c" />
      <path d="M25 16h15v27H25z" fill="#f0d7ab" />
      <path d="M22 17L32.5 3 43 17z" fill="#8f3d1e" />
      <path d="M12 33h6v10h-6zM30 22h5v6h-5z" fill="#7a4a22" />
    </g>
  ),
  path: (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M2 45c4-9 11-12 20-15s12-6 6-10-2-9 6-12"
        fill="none"
        stroke="#7a4a22"
        strokeWidth="13"
      />
      <path
        d="M2 45c4-9 11-12 20-15s12-6 6-10-2-9 6-12"
        fill="none"
        stroke="#f0cf95"
        strokeWidth="9"
      />
      <path
        d="M5 41c4-6 9-8 16-10s14-7 8-12-1-7 3-9"
        fill="none"
        stroke="#c99a58"
        strokeWidth="1.8"
        strokeDasharray="4 4"
      />
      <path d="M36 44V30" stroke="#6b3d17" strokeWidth="3" />
      <path d="M30 29h13l4 4-4 4H30z" fill="#d99a55" stroke="#6b3d17" strokeWidth="1.6" />
    </g>
  ),
  sacks: (
    <g strokeLinejoin="round" stroke="#6b3d17" strokeWidth="1.6">
      <path d="M31 14c-3 5-10 10-10 20 0 8 5 10 13 10s12-3 12-10c0-10-7-15-10-20z" fill="#c98a4a" />
      <path d="M29 8c3 2 6 2 10 0l-3 7h-5z" fill="#e7b277" />
      <path d="M15 20C11 25 3 30 3 38c0 5 4 7 12 7s13-2 13-7c0-8-8-13-11-18z" fill="#e7b277" />
      <path d="M12 14c2 2 6 2 9 0l-3 7h-4z" fill="#f7dfa9" />
      <path d="M9 45c-3-9 0-15 6-19" fill="none" stroke="#b97a3c" />
      <circle cx="33" cy="33" r="4.500" fill="#ffcf3f" stroke="#a96f0a" />
    </g>
  ),
  scroll: (
    <g strokeLinejoin="round" stroke="#8a5a2a" strokeWidth="1.6">
      <path d="M12 8h25v30H12z" fill="#fbe6b8" />
      <path d="M12 4h25a4 4 0 0 1 0 8H12a4 4 0 0 1 0-8z" fill="#f0cf95" />
      <path d="M10 36h25a4 4 0 0 1 0 8H10a4 4 0 0 1 0-8z" fill="#f0cf95" />
      <path d="M17 18h15M17 23h15M17 28h9" stroke="#b98d55" strokeWidth="2" strokeLinecap="round" />
      <path d="M29 34l-2 11 5-3 5 3-2-11z" fill="#a3271a" stroke="#6f140b" />
      <circle cx="32" cy="32" r="5.500" fill="#d2402b" stroke="#6f140b" />
    </g>
  ),
  trophy: (
    <g strokeLinejoin="round" stroke="#8a5a00" strokeWidth="1.8">
      <path
        d="M13 11H5c0 9 4 14 11 14M35 11h8c0 9-4 14-11 14"
        fill="none"
        stroke="#c98a10"
        strokeWidth="3.6"
      />
      <path d="M12 6h24c0 14-3 23-12 23S12 20 12 6z" fill="#ffcb2e" />
      <path
        d="M17 9c0 8 1 13 4 16"
        fill="none"
        stroke="#fff0b0"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M21 28h6v7h-6z" fill="#e0a516" />
      <path d="M14 35h20v8H14z" fill="#b5522c" />
    </g>
  ),
  lock: (
    <g strokeLinejoin="round" stroke="#2b3136" strokeWidth="1.8">
      <path d="M15 23v-7a9 9 0 0 1 18 0v7" fill="none" stroke="#4a5156" strokeWidth="5" />
      <rect x="9" y="21" width="30" height="22" rx="5" fill="#8d96a0" />
      <path d="M24 29v7" stroke="#2b3136" strokeWidth="5" strokeLinecap="round" />
    </g>
  ),
  laurel: (
    <g strokeLinejoin="round" stroke="#a86b00" strokeWidth="1.4">
      <path d="M22 44C9 41 4 30 7 15M26 44c13-3 18-14 15-29" fill="none" strokeWidth="2.4" />
      <g fill="#ffcf3f">
        <path d="M7 16c-5-3-5-8-2-12 4 3 5 8 2 12z" />
        <path d="M5 25c-5-2-6-7-4-11 5 2 6 7 4 11z" />
        <path d="M8 34c-5 0-8-4-7-9 5 1 8 4 7 9z" />
        <path d="M15 41c-5 2-9 0-10-5 5-1 9 1 10 5z" />
        <path d="M41 16c5-3 5-8 2-12-4 3-5 8-2 12z" />
        <path d="M43 25c5-2 6-7 4-11-5 2-6 7-4 11z" />
        <path d="M40 34c5 0 8-4 7-9-5 1-8 4-7 9z" />
        <path d="M33 41c5 2 9 0 10-5-5-1-9 1-10 5z" />
      </g>
      <circle cx="24" cy="23" r="13" fill="#ffe583" strokeWidth="2" />
    </g>
  ),
  robber: (
    <g strokeLinejoin="round" stroke="#12181d" strokeWidth="1.6">
      <path d="M15 40c0-12 3-19 9-19s9 7 9 19z" fill="#4a5560" />
      <circle cx="24" cy="14" r="8" fill="#5c6873" />
      <path d="M11 40h26v4H11z" fill="#3a444d" />
    </g>
  ),
  dice: (
    <g strokeLinejoin="round" stroke="#7d6a43" strokeWidth="1.6">
      <rect
        x="3"
        y="15"
        width="25"
        height="25"
        rx="6"
        fill="#fffdf7"
        transform="rotate(-10 15 27)"
      />
      <rect
        x="22"
        y="7"
        width="23"
        height="23"
        rx="6"
        fill="#fffdf7"
        transform="rotate(12 33 18)"
      />
      <g fill="#1f2a30" stroke="none">
        <circle cx="10" cy="23" r="2.600" />
        <circle cx="15.500" cy="27.500" r="2.600" />
        <circle cx="21" cy="32" r="2.600" />
        <circle cx="30" cy="13" r="2.500" />
        <circle cx="37.500" cy="23.500" r="2.500" />
      </g>
    </g>
  ),
  race: (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 42h38" stroke="#c9b48c" strokeWidth="3" />
      <path d="M6 35h11V24h11V12h14" stroke="#12181d" strokeWidth="8" />
      <path d="M6 35h11V24h11V12h14" stroke="#ffcb2e" strokeWidth="4.600" />
      <circle cx="41" cy="12" r="5" fill="#d2402b" stroke="#12181d" strokeWidth="1.600" />
    </g>
  ),
  play: <path d="M14 8l26 16-26 16z" fill="currentColor" />,
  replay: (
    <>
      <circle cx="24" cy="25" r="18" fill="#14716f" stroke="#fbc02a" strokeWidth="4" />
      <path d="M19 16l15 9-15 9z" fill="#fffaf0" />
    </>
  ),
  book: (
    <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round">
      <path d="M24 12c-5-4-11-5-18-4v29c7-1 13 0 18 4 5-4 11-5 18-4V8c-7-1-13 0-18 4zM24 12v28" />
    </g>
  ),
  list: (
    <path
      d="M16 12h26M16 24h26M16 36h26M6 12h2M6 24h2M6 36h2"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
    />
  ),
  tiles: (
    <path
      d="M24 4l9 5v10l-9 5-9-5V9zM14 23l9 5v10l-9 5-9-5V28zM34 23l9 5v10l-9 5-9-5V28z"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  ),
  door: (
    <path
      d="M20 8H8v32h12M18 24h22M32 15l9 9-9 9"
      fill="none"
      stroke="currentColor"
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof PICTURES;

interface ArtProps {
  name: ArtName;
  size?: number;
  className?: string;
}

/** Decorative: the text or label beside it carries the meaning. */
export function Art({ name, size = 28, className }: ArtProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className ?? ''}`}
    >
      {PICTURES[name]}
    </svg>
  );
}
