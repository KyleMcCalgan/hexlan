import type { BotLevel } from '@/session';

/**
 * The two computer opponents as little machines on a 64 x 64 grid, in the seat colour each prefers. Relaxed is round,
 * dozes and wears a straw hat; Sharp is angular and looks at the board through an eyeglass. Original (asset-register.csv).
 */
const RELAXED = (
  <>
    <ellipse cx="32" cy="59" rx="19" ry="3.5" fill="#00000030" />
    {/* ears */}
    <rect x="6" y="33" width="8" height="13" rx="4" fill="#0b8f8a" />
    <rect x="50" y="33" width="8" height="13" rx="4" fill="#0b8f8a" />
    {/* head */}
    <rect
      x="10"
      y="19"
      width="44"
      height="39"
      rx="18"
      fill="#22c9c2"
      stroke="#0a5a5c"
      strokeWidth="2.4"
    />
    <path
      d="M15 34q2-12 14-13"
      stroke="#b5f5ef"
      strokeWidth="3.4"
      strokeLinecap="round"
      fill="none"
    />
    {/* face */}
    <rect
      x="16"
      y="30"
      width="32"
      height="21"
      rx="10.5"
      fill="#fff6de"
      stroke="#0a5a5c"
      strokeWidth="1.8"
    />
    <path
      d="M21.5 38.5q3 3.4 6.4 0M36 38.5q3.2 3.4 6.4 0"
      stroke="#0c3f42"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M27.5 44.5q4.5 3.6 9 0"
      stroke="#0c3f42"
      strokeWidth="2.3"
      strokeLinecap="round"
      fill="none"
    />
    <circle cx="20.5" cy="44" r="2.3" fill="#f5a48b" />
    <circle cx="43.5" cy="44" r="2.3" fill="#f5a48b" />
    {/* straw hat */}
    <ellipse cx="32" cy="21.5" rx="26" ry="6" fill="#f2c355" stroke="#93650f" strokeWidth="2.2" />
    <path
      d="M18.5 20q1-14 13.5-14t13.5 14q-13.5 4.6-27 0z"
      fill="#ffd977"
      stroke="#93650f"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M18.7 16.5q13.3 4.6 26.6 0l.3 3.7q-13.6 4.5-27.2 0z" fill="#d2562b" />
    <path
      d="M24 10.5q2.5-2.3 6-2.5"
      stroke="#fff3c4"
      strokeWidth="2.2"
      strokeLinecap="round"
      fill="none"
    />
  </>
);

const SHARP = (
  <>
    <ellipse cx="32" cy="59" rx="19" ry="3.5" fill="#00000030" />
    {/* aerial */}
    <path d="M32 16V8" stroke="#3a2466" strokeWidth="3" strokeLinecap="round" />
    <path
      d="M32 2l4.5 4.5L32 11l-4.5-4.5z"
      fill="#ffc531"
      stroke="#93650f"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* ears */}
    <path
      d="M12 30l-7 4v11l7 4zM52 30l7 4v11l-7 4z"
      fill="#523390"
      stroke="#2c1a52"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* head */}
    <path
      d="M19 15h26l8 9v22l-9 12H20L11 46V24z"
      fill="#7f57c9"
      stroke="#2c1a52"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path
      d="M15.5 30v-4.5l5.5-6.3h7"
      stroke="#c9b2f5"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* face */}
    <path
      d="M17 29l3-3h24l3 3v17l-5 6H22l-5-6z"
      fill="#fff6de"
      stroke="#2c1a52"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M20 31.5l8 2.6M44 30.5l-8 3"
      stroke="#2c1a52"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="24.5" cy="38.5" r="2.7" fill="#2c1a52" />
    {/* eyeglass */}
    <circle cx="40" cy="38.5" r="6.2" fill="#d6f1ff" stroke="#d99a1b" strokeWidth="2.4" />
    <circle cx="39.5" cy="38.5" r="2.7" fill="#2c1a52" />
    <path d="M42 35.2l1.7 1.7" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    <path
      d="M45.5 42.5q3.5 4 2 9.5"
      stroke="#d99a1b"
      strokeWidth="1.6"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M26.5 47.5q5 1.3 8.5-1.5"
      stroke="#2c1a52"
      strokeWidth="2.3"
      strokeLinecap="round"
      fill="none"
    />
  </>
);

const PORTRAITS: Readonly<Record<BotLevel, typeof RELAXED>> = { relaxed: RELAXED, sharp: SHARP };

/** Only a picture: the name always stands beside it. */
export function OpponentPortrait({ level, size = 64 }: { level: BotLevel; size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="shrink-0">
      {PORTRAITS[level]}
    </svg>
  );
}
