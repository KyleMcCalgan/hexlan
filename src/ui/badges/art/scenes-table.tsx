import { round, upTo } from './geometry';
import { Land, Waves } from './land';
import {
  BLUE,
  Boat,
  Card,
  Cup,
  Die,
  Face,
  House,
  Palm,
  Pawn,
  RED,
  SAND,
  Sheep,
  goods,
} from './parts';
import { At, C, Glow, L, Loop, M, P } from './prims';
import type { DrawScene } from './types';

const wave = (r: number, s: 1 | -1): string => {
  const x = round(s * r * Math.cos(0.75));
  const y = round(r * Math.sin(0.75));
  return `M${x} ${-y}A${r} ${r} 0 0 ${s > 0 ? 1 : 0} ${x} ${y}`;
};
const FLEET = [
  ['#e2502b', -26, 23, 1, -40],
  ['#d0409a', 27, 25, 1, 40],
  ['#2f62d8', 28, 4, 0.6, 30],
  ['#fbc02a', -30, 3, 0.55, -30],
] as const;

/** A lighthouse for everybody else, on its last bar. */
export const hotspotHero: DrawScene = ({ g, uid }) => {
  const left = [8, 5.5, 3, 1.2][g - 1] ?? 3;
  return {
    horizon: 0,
    inside: (
      <>
        <L c="#ffffff66" w={1.2} d="M-34 9q3 -2.5 6 0t6 0M14 13q3 -2.5 6 0t6 0M-20 37q3 -2.5 6 0" />
        <P f="#727c86" s="none" d="M-20 44L-16 29L-8 24H9L17 30L22 44z" />
        <P f="#9aa3ab" s="none" d="M-20 44L-16 29L-8 24H1L-4 44z" />
        {FLEET.slice(0, g).map(([c, x, y, s, from], i) => (
          <At key={c} x={x} y={y} s={s}>
            <M k="sail" at={0.9 + i * 0.3} t={1.1} x={from}>
              <Boat sail={c} />
            </M>
          </At>
        ))}
        {[11, 18, 25].slice(0, g + 1).map((r, i) => (
          <At key={r} y={-26}>
            <M k="pop" at={0.5 + i * 0.2} t={0.5}>
              <L
                c={g === 4 ? '#ffe27a' : '#fffaf0'}
                w={2.3}
                o={1 - i * 0.22}
                d={`${wave(r, 1)}${wave(r, -1)}`}
              />
            </M>
          </At>
        ))}
      </>
    ),
    lights:
      g === 4 ? (
        <>
          <Loop k="sweep" origin="0px -26px">
            <path d="M0 -26L-60 -44V-16zM0 -26L60 -44V-16z" fill="#fff3b0" opacity=".35" />
          </Loop>
          <Glow x={0} y={-26} r={13} uid={uid} />
        </>
      ) : undefined,
    over: (
      <M k="rock" at={0.2} t={1.2} o="50% 100%">
        <P f="#fbc02a" s="#7a4a00" d="M-6 -21V-29Q0 -36 6 -29V-21z" />
        <P f="#ffe9a0" s="#7a4a00" d="M-3.5 -22V-27.5H3.5V-22z" />
        <rect x="-12" y="-21" width="24" height="49" rx="4.6" fill="#c2412a" />
        <path d="M-12 -10H12V0H-12zM-12 11H12V20H-12z" fill="#fffaf0" />
        <rect
          x="-12"
          y="-21"
          width="24"
          height="49"
          rx="4.6"
          fill="none"
          stroke="#4a1208"
          strokeWidth="1.2"
        />
        <rect x="-9" y="-16" width="18" height="38" rx="2" fill={g === 4 ? '#0e5557' : '#07343a'} />
        <C f="#fffaf0" x={-3.8} y={-1} r={1.7} />
        <C f="#fffaf0" x={3.8} y={-1} r={1.7} />
        <L c="#fffaf0" w={1.4} d={g === 4 ? 'M-3 4.5q3 -2.5 6 0' : 'M-3.5 3.5q3.5 3.5 7 0'} />
        <rect x="-5.5" y="-12.5" width="10" height="5" rx="1.2" fill="none" stroke="#fffaf0" />
        <path d="M5.5 -11v2" stroke="#fffaf0" strokeWidth="1.3" />
        <rect x="-4.5" y="-11.5" width={left} height="3" fill={left > 4 ? '#6fc04a' : '#ec6a55'} />
        <P f="#ffd968" s="none" d="M0 9l4.3 2.5v5L0 19l-4.3 -2.5v-5z" />
        {g >= 3 && <P f="#8fd0ee" s="#2b5f8a" d="M14 -17q4 5.5 0 7.5q-4 -2 0 -7.5z" />}
      </M>
    ),
  };
};

const ARMS = [
  'M-13 12C-24 14 -32 8 -31 -4',
  'M13 12C24 14 32 8 31 -4',
  'M-12 18C-22 26 -34 24 -38 16',
  'M12 18C22 26 34 24 38 16',
  'M-7 22C-10 32 -20 36 -28 33',
  'M7 22C10 32 20 36 28 33',
] as const;

/** Eight arms, one turn, plenty of time left. */
export const quickHands: DrawScene = ({ g, uid }) => ({
  horizon: -45,
  inside: (
    <>
      <Waves y={-28} />
      <P f="#ffffff" s="none" o={0.12} d="M-30 -50L-12 -50L-24 50H-50zM6 -50H22L34 50H12z" />
      <L c="#3f8a45" w={3.4} d="M-34 44Q-40 32 -34 24T-35 10M33 44Q38 34 33 26T35 14" />
      <P f="#d8c48f" s="none" d="M-50 34Q-20 27 6 34T50 32V60H-50z" />
      {[
        [-20, -22, 2],
        [22, -30, 1.6],
        [-26, -30, 1.3],
        [28, -16, 2.2],
      ].map(([x = 0, y = 0, r = 0]) => (
        <C key={x} f="none" x={x} y={y} r={r} s="#ffffffaa" w={0.8} />
      ))}
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={-2} r={36} uid={uid} /> : undefined,
  over: (
    <>
      {ARMS.map((d) => (
        <L key={d} c="#8a2414" w={8} d={d} />
      ))}
      {ARMS.map((d) => (
        <L key={d} c="#f0785a" w={5.8} d={d} />
      ))}
      <M k="pop" at={0.2} t={0.5} o="50% 100%">
        <P
          f="#f0785a"
          s="#8a2414"
          w={1.3}
          d="M-15 18C-22 -2 -20 -28 0 -28S22 -2 15 18Q0 27 -15 18z"
        />
        <P
          f="#d9583a"
          s="none"
          d="M10 -24C20 -16 19 4 14.5 17.5Q10 20.5 5 21.5C12 8 14 -10 10 -24z"
        />
        <C f="#ffb39a" x={-8} y={-19} r={3.6} ry={2.2} />
        <Face mood="grin" y={1} s={2.1} />
      </M>
      <M k="pop" at={0.5}>
        <At x={-31} y={-14}>
          <L c="#7a4a22" w={2.6} d="M-7 -11H7M-7 11H7" />
          <P f="#e6f4fb" s="#5a6771" d="M-5 -10H5Q5 -3 1 0Q5 3 5 10H-5Q-5 3 -1 0Q-5 -3 -5 -10z" />
          <P
            f="#e8b93c"
            s="none"
            d="M-4 -6H4Q3 -2.5 0 -.5Q-3 -2.5 -4 -6zM-4.3 9.3Q-3 5 0 5T4.3 9.3z"
          />
        </At>
      </M>
      <M k="pop" at={0.65}>
        <At x={31} y={-13} s={1.5} r={14}>
          <Card f={goods(0)} />
        </At>
      </M>
      {g >= 2 && (
        <M k="pop" at={0.8}>
          <At x={-38} y={12} s={0.72} r={-14}>
            <Die n={4} />
          </At>
        </M>
      )}
      {g >= 2 && (
        <M k="pop" at={0.9}>
          <At x={38} y={13} s={1.35} r={-10}>
            <Card f={goods(4)} />
          </At>
        </M>
      )}
      {g >= 3 && (
        <M k="pop" at={1}>
          <At x={-29} y={33} s={0.95}>
            <House roof="#2f62d8" />
          </At>
        </M>
      )}
      {g >= 3 && (
        <M k="pop" at={1.1}>
          <At x={30} y={31} s={0.95}>
            <Sheep />
          </At>
        </M>
      )}
      {g === 4 && (
        <M k="drop" at={1.3} o="50% 100%">
          <At x={2} y={-26} s={0.75} r={8}>
            <Cup />
          </At>
        </M>
      )}
    </>
  ),
});

/** The same two, the same table, for so long that it has grown over. */
export const oldRivals: DrawScene = ({ g, uid }) => ({
  horizon: -6,
  inside: (
    <>
      <Land f="#8fc46a" y={-3} />
      <P f="#7a4a22" s="#4a2a10" d="M-4 6Q-2 -14 -8 -26H8Q3 -14 6 6z" />
      <P
        f="#3f8a45"
        s="#1d5426"
        w={1.1}
        d="M-30 -24Q-36 -36 -22 -38Q-14 -50 0 -46Q16 -52 22 -40Q36 -38 31 -26Q26 -16 14 -20Q2 -12 -8 -19Q-24 -14 -30 -24z"
      />
      <P
        f="#5cae52"
        s="none"
        d="M-26 -28Q-28 -35 -20 -35Q-12 -45 0 -42Q-10 -36 -12 -30Q-20 -32 -26 -28z"
      />
      <Land f="#6fae4c" y={18} dip={4} />
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={-6} r={30} uid={uid} /> : undefined,
  over: (
    <>
      <At x={-23} y={31} s={1.35} r={5}>
        <Pawn c={RED} mood="cross" />
      </At>
      <At x={23} y={31} s={1.35} r={-5}>
        <Pawn c={BLUE} mood="cross" />
      </At>
      <M k="rock" at={0.2} t={1.3} o="50% 100%">
        <L c={RED.s} w={6.4} d="M-17 17L-4 12L-1 -2" />
        <L c={BLUE.s} w={6.4} d="M17 17L4 12L1 -2" />
        <L c={RED.f} w={4.2} d="M-17 17L-4 12L-1 -2" />
        <L c={BLUE.f} w={4.2} d="M17 17L4 12L1 -2" />
        <P f="#ff9a78" s={RED.s} w={1.1} d="M-5 -5Q-2 -10 3 -8Q7 -5 4 0Q-1 3 -5 0z" />
        <L c={RED.s} d="M4 -4H0M4 -1.5H0" />
      </M>
      <P f="#b5713a" s="#4a2a10" w={1.3} d="M-15 17H15Q18 27 14 37H-14Q-18 27 -15 17z" />
      <P f="#d99a55" s="#4a2a10" w={1.2} d="M-16 14.5Q0 11.5 16 14.5V18Q0 21 -16 18z" />
      <L c="#5a6771" w={1.8} d="M-16 24Q0 27 16 24" />
      <L c="#4a2a10" w={1.3} d="M-9 28V33M-6 28V33M-3 28V33M0 28V33M-10.5 32L1.5 29" />
      {g >= 2 && (
        <>
          <P f="#e2502b" s="#5c1706" d="M-41 32Q-40 25 -35 25T-29 32z" />
          <P f="#fffaf0" s="#7d6a43" d="M-37 32H-33V37H-37z" />
          <C f="#fffaf0" x={-37} y={29} r={1.2} />
          <C f="#fffaf0" x={-33} y={29.5} r={1} />
          <L c="#2f8f3e" w={1.8} d="M31 34Q36 26 31 19T33 6" />
          <P
            f="#6fb53a"
            s="#2f6b1c"
            w={0.7}
            d="M31 26q6 -5 7 1q-3 3 -7 -1zM33 14q-6 -4 -6 1q3 3 6 -1zM32 20q6 -4 7 1q-3 2 -7 -1zM33 7q5 -5 6 0q-2 3 -6 0z"
          />
        </>
      )}
      {g >= 3 && (
        <M k="peep" at={1} t={0.9} y={-22}>
          <L c="#fffaf0" w={0.9} d="M-13 -20V-15" />
          <L c="#1f2a33" w={0.9} d="M-18 -15l3 2.5M-18 -10l3 -1.5M-8 -15l-3 2.5M-8 -10l-3 -1.5" />
          <C f="#523390" x={-13} y={-12} r={3.2} s="#1f2a33" />
          <C f="#fff" x={-14.2} y={-12} r={1} />
          <C f="#fff" x={-11.8} y={-12} r={1} />
        </M>
      )}
      {g === 4 && (
        <At x={23} y={-3} s={0.8}>
          <P f="#8c5522" s="#4a2a10" d="M-9 -1H9Q7 6 0 6T-9 -1z" />
          <L c="#4a2a10" w={0.9} d="M-7 2H6M-5 4H7" />
          <P f="#fbc02a" s="#7a4a00" d="M-6 -1Q-7 -8 0 -8Q1 -13 5 -12Q9 -11 7 -6Q8 -1 4 -1z" />
          <P f="#e2502b" s="none" d="M8 -9.5l4 1.5 -4 1.5z" />
          <C f="#1f2a33" x={5.2} y={-9} r={0.9} />
        </At>
      )}
    </>
  ),
});

/** It had worked out everything except this. */
export const outsmarted: DrawScene = ({ g, uid }) => ({
  horizon: -4,
  inside: (
    <>
      <Land f="#8fc46a" y={0} />
      <Tree2 />
      <Land f="#d9bd84" y={20} dip={4} />
      {[
        [6, -30, 1],
        [-6, -37, 0.8],
        [17, -36, 0.9],
      ]
        .slice(0, g)
        .map(([x = 0, y = 0, s = 1]) => (
          <P
            key={x}
            f="#5a6771"
            s="none"
            o={0.75}
            d={`M${x - 9 * s} ${y + 5 * s}a5 5 0 0 1 2 -9a7 7 0 0 1 13 -1a5 5 0 0 1 3 10z`}
          />
        ))}
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={2} r={36} uid={uid} /> : undefined,
  over: (
    <>
      <M k="sail" at={0.1} t={0.7} x={46}>
        <At x={30} y={33} s={1.05}>
          <Pawn c={SAND} mood="grin" arms="M-5 -8L-12 -13M5 -8L11 -15" />
        </At>
        <At x={16} y={18} s={1.15} r={-10}>
          <Card f="#e2502b" />
        </At>
      </M>
      <M k="tilt" at={0.3} t={1.6} o="50% 100%">
        <P f="#523390" s="#2c1a52" w={1.3} d="M-24 23H4L7 37H-27z" />
        <P f="#ffe583" s="#2c1a52" d="M-17 27H-3V33H-17z" />
        <L c="#c22d1a" w={1.5} d="M-15 31l3 -2.5 3 2 5 -2.5" />
        <L c="#2c1a52" w={4} d="M-24 27L-34 20" />
        <L c="#7f57c9" w={2.2} d="M-24 27L-34 20" />
        <g transform="rotate(-9 -10 8)">
          <P f="#523390" s="#2c1a52" w={1.2} d="M-31 0L-36 3V12L-31 15zM11 0L16 3V12L11 15z" />
          <P f="#7f57c9" s="#2c1a52" w={1.4} d="M-24 -14H4L12 -6V15L4 24H-24L-32 15V-6z" />
          <P f="#fff6de" s="#2c1a52" w={1.2} d="M-24 -4L-21 -7H1L4 -4V12L0 17H-20L-24 12z" />
          <L
            c="#2c1a52"
            w={2}
            d="M-19.5 -1l5.5 5.5M-14 -1l-5.5 5.5M-6 -1l5.5 5.5M-.5 -1l-5.5 5.5"
          />
          <L c="#2c1a52" w={1.6} d="M-17 12q2 -3 4 0t4 0t4 0t3 -1" />
          <L c="#c9b2f5" w={2} d="M-28 0V-4L-22 -10.5H-15" />
          <L c="#5a6771" w={1.8} d="M-10 -14L-5 -16L-15 -19L-5 -22L-15 -25L-6 -28L-10 -30" />
          <P f="#ffc531" s="#93650f" d="M-10 -41L-4.5 -35.5L-10 -30L-15.5 -35.5z" />
        </g>
      </M>
      {g >= 2 && (
        <M k="fly" at={1.1} x={16} y={6} r={200}>
          <Cog x={-34} y={33} r={5.5} />
        </M>
      )}
      {g >= 3 && (
        <M k="fly" at={1.2} x={-10} y={10} r={200}>
          <Cog x={13} y={35} r={4.5} />
          <L c="#5a6771" w={1.5} d="M-42 24q3 -3 4 0t4 0" />
        </M>
      )}
      {g === 4 && (
        <g>
          <L c="#6b3d17" w={1.8} d="M-34 21L-43 -30" />
          <P
            f="#fffaf0"
            s="#5a6771"
            d="M-43 -30Q-38 -35 -33 -31T-23 -33L-21 -22Q-26 -19 -31 -21T-41 -19z"
          />
        </g>
      )}
    </>
  ),
});

function Tree2() {
  return (
    <>
      <path d="M-30 4L-37 4L-33 -14zM34 4L28 4L32 -12z" fill="#2f7a34" />
      <path d="M-30 4L-33 4L-33 -14zM36 4L32 4L32 -12z" fill="#22602b" />
    </>
  );
}

function Cog({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <At x={x} y={y}>
      <circle
        r={r}
        fill="none"
        stroke="#3c4249"
        strokeWidth="3.4"
        strokeDasharray={`${round(r * 0.52)} ${round(r * 0.527)}`}
      />
      <C f="#b3bbc3" r={r * 0.85} s="#3c4249" />
      <C f="#3c4249" r={r * 0.3} />
    </At>
  );
}

/** Everybody has rowed home. The sheep keeps the prize. */
export const nobodysIsland: DrawScene = ({ g, uid }) => ({
  horizon: -8,
  inside: (
    <>
      <Waves y={0} />
      {upTo(3).map((i) => (
        <At key={i} x={[-29, 30, 22][i] ?? 0} y={[2, 4, -7][i] ?? 0} s={[0.62, 0.7, 0.42][i] ?? 1}>
          <M k="sail" at={0.4 + i * 0.2} t={1.6} x={i ? -18 : 18}>
            <Boat sail={['#e2502b', '#2f62d8', '#d0409a'][i] ?? ''} />
          </M>
        </At>
      ))}
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={4} r={34} uid={uid} /> : undefined,
  over: (
    <>
      <C f="#fffaf0" y={29} r={35} ry={11} o={0.55} />
      <P f="#ecd08c" s="#a8843c" w={1.2} d="M-31 29Q-20 14 0 14T31 29Q16 38 0 38T-31 29z" />
      <M k="rock" at={0.2} t={1.4} o="50% 100%">
        <Palm x={-14} y={22} s={1.45} />
      </M>
      <M k="drop" at={0.5} t={0.5} o="50% 100%">
        <At x={-1} y={19} s={1.25}>
          <Sheep />
        </At>
      </M>
      <M k="drop" at={0.8} t={0.5} o="50% 100%">
        <At x={27} y={29} s={0.82} r={9}>
          <Cup />
        </At>
      </M>
      <P f="#7fb98a" s="#2c5a38" d="M-29 33L-18 30L-16 33L-27 37z" />
      <P f="#c98a4a" s="#4a2a10" w={0.8} d="M-18 30L-14.5 29L-13.5 31.5L-16 33z" />
    </>
  ),
});
