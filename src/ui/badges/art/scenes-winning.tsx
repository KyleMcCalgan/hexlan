import { upTo } from './geometry';
import { Land } from './land';
import { BLUE, Cup, Face, Flag, LEAF, PINK, Pawn, Puff, RED, SAND, Sheep, Tree } from './parts';
import { At, C, Glow, L, Loop, M, P } from './prims';
import { Bun, Crown } from './things';
import type { DrawScene } from './types';

/** Up at last. Somebody was there first. */
export const kingOfTheHill: DrawScene = ({ g, uid }) => ({
  horizon: 6,
  inside: (
    <>
      <P f="#a9bf8a" s="none" d="M-50 12L-34 -2L-20 10L20 8L36 -6L50 8V30H-50z" />
      <Land f="#8fc46a" y={24} />
      <P f="#8b6f62" s="#4a372f" d="M-29 44C-20 30 -21 6 -15 -9H15C21 8 20 30 31 44z" />
      <P f="#6a5249" s="none" d="M6 -9H15C21 8 20 30 30 43.5H8C12 26 10 8 6 -9z" />
      <L c="#5b453c" w={1.2} d="M-16 6l7 3M-19 20l8 2M-4 14l7 2M-7 29l9 2" />
      <P
        f="#7ab558"
        s="#2f6b1c"
        d="M-20 -8Q-16 -14 0 -14T20 -8Q18 -3 14 -5Q12 1 8 -4Q4 -1 0 -4Q-4 2 -8 -4Q-13 0 -14 -5Q-18 -3 -20 -8z"
      />
      {(
        [
          [-17, 12, '#2f62d8'],
          [16, 24, '#d0409a'],
          [-21, 30, '#fbc02a'],
        ] as const
      )
        .slice(0, g - 1)
        .map(([x, y, f]) => (
          <Flag key={x} x={x} y={y} h={12} f={f} />
        ))}
    </>
  ),
  lights: g === 4 ? <Glow x={5} y={-34} r={20} uid={uid} /> : undefined,
  over: (
    <>
      <M k="drop" at={0.2} t={0.6} o="50% 100%">
        <At x={-4} y={-20} s={1.35}>
          <Sheep />
          <At x={8.2} y={-5.2} s={0.62} r={10}>
            <Crown />
          </At>
        </At>
      </M>
      <M k="peep" at={0.8} t={0.6} y={34}>
        <At x={21} y={19} s={0.92} r={-4}>
          <Pawn c={BLUE} mood="gasp" arms="M-6 -8L-11.5 -25M6 -8L9.5 -26" />
        </At>
        <P f="#8fd0ee" s="#2b5f8a" w={0.7} d="M31 -8q3 4 0 5.5q-3 -1.5 0 -5.5z" />
      </M>
    </>
  ),
});

/** Freshly baked, and there is no stopping it. */
export const onARoll: DrawScene = ({ g, uid }) => ({
  horizon: -2,
  inside: (
    <>
      <P f="#a9cf86" s="none" d="M-50 4Q-20 -8 10 8T50 10V60H-50z" />
      <P f="#7ab558" s="#4f8a32" d="M-52 -14C-26 -6 -6 26 52 34V62H-52z" />
      <P f="#ecd08c" s="none" d="M-52 -6C-28 4 -12 34 40 46L-52 60z" />
      <Tree x={27} y={12} s={0.9} />
      {upTo(g - 1).map((i) => (
        <At key={i} x={[-33, 32, -20][i] ?? 0} y={[-12, 26, 28][i] ?? 0} s={0.6} r={30}>
          <Bun />
        </At>
      ))}
      <L c="#fffaf0" w={2.2} o={0.9} d="M-24 -20L-37 -29M-27 -10L-39 -17M-17 -29L-26 -38" />
    </>
  ),
  lights: g === 4 ? <Glow x={5} y={-2} r={36} uid={uid} /> : undefined,
  over: (
    <M k="sail" at={0.1} t={0.9} x={-44} y={-30}>
      <Loop k="bob">
        <At x={-1} y={-6} s={1.02} r={-7}>
          <Pawn c={PINK} mood="grin" arms="M-5 -8L-16 -13M5 -8L16 -14" />
        </At>
        <At x={3} y={10}>
          <M k="roll" at={0.1} t={1} r={-540} x={0}>
            <g transform="rotate(28) scale(1.55)">
              <Bun />
            </g>
          </M>
        </At>
      </Loop>
      <Puff x={-19} y={19} s={0.95} />
      <Puff x={-29} y={12} s={0.6} />
    </M>
  ),
});

/** A hand of honest cards. The rest is only just coming out. */
export const upMySleeve: DrawScene = ({ g, uid }) => ({
  horizon: 60,
  inside: (
    <>
      <P f="#8a2f5f" s="none" d="M-50 -55H50V60H-50z" />
      <P
        f="#a13f72"
        s="none"
        d="M-50 -55H-36Q-30 0 -40 60H-50zM-22 -55H-10Q-4 0 -14 60H-26zM6 -55H18Q24 0 14 60H2zM32 -55H44Q48 0 40 60H28z"
      />
      <P
        f="#fbc02a"
        s="#7a4a00"
        d="M-50 -55H50V-34Q40 -27 30 -34Q20 -27 10 -34Q0 -27 -10 -34Q-20 -27 -30 -34Q-40 -27 -50 -34z"
      />
    </>
  ),
  lights: g === 4 ? <Glow x={12} y={-10} r={36} uid={uid} /> : undefined,
  over: (
    <>
      {(
        [
          [-9, -17, 12],
          [17, 11, 76],
          [-19, -12, -12],
          [13, 21, 98],
        ] as const
      )
        .slice(0, g)
        .map(([x, y, r], i) => (
          <M key={x} k="fly" at={0.7 + i * 0.16} t={0.5} x={-16} y={14} r={0}>
            <At x={x} y={y} r={r} s={1.55}>
              <Prize />
            </At>
          </M>
        ))}
      <M k="sail" at={0.1} t={0.7} x={-30} y={26}>
        <P f="#1f3f8f" s="#0c1c4a" w={1.4} d="M-46 24L-18 -4L4 18L-22 42Q-38 40 -46 24z" />
        <P f="#17306e" s="none" d="M-26 41L3 17L-3 11L-34 38z" />
        <L c="#fbc02a" w={1.4} d="M-41 28L-15 1M-27 40L0 14" />
        <P f="#fffaf0" s="#5a6771" w={1.3} d="M-20 -5L-14 -11L9 12L3 18z" />
        <C f="#fbc02a" x={-3.5} y={4.5} r={2} s="#7a4a00" />
        <P
          f="#fffaf0"
          s="#5a6771"
          w={1.4}
          d="M-11 -9C-6 -17 2 -22 9 -20C16 -24 24 -19 21 -14C27 -14 27 -8 22 -7C25 -4 22 0 18 -1C18 6 12 11 6 9z"
        />
        <L c="#b4bcc3" w={1.2} d="M12 -14L21 -14M13 -8L22 -7M11 -2L18 -1" />
      </M>
      <At x={21} y={-22} r={16} s={2.1}>
        <Prize />
      </At>
      <P f="#fffaf0" s="#5a6771" w={1.3} d="M8 -19Q13 -24 17 -19Q18 -14 11 -12z" />
      {g >= 3 && <L c="#ffe583" w={1.8} d="M36 -34l4 -4M38 -22h6M30 -40l1 -5" />}
    </>
  ),
});

/** A card with a point on it. */
function Prize() {
  return (
    <>
      <rect x="-5" y="-7" width="10" height="14" rx="1.8" fill="#fff6dc" stroke="#a86b00" />
      <path
        d="M0 -4.6l1.5 3 3.2 .4-2.4 2.2 .6 3.2-2.9-1.6-2.9 1.6 .6-3.2-2.4-2.2 3.2-.4z"
        fill="#e8a50c"
      />
    </>
  );
}

/** Written off, dug in, and on the way up again. */
export const backFromTheDead: DrawScene = ({ g, uid }) => ({
  horizon: 2,
  inside: (
    <>
      <Land f="#7d9a6a" y={3} />
      <L
        c="#3c4249"
        w={2}
        d="M-44 12V-4M-36 11V-5M-28 10V-4M28 10V-4M36 11V-5M44 12V-4M-48 0H-24M24 0H48"
      />
      {g >= 3 && (
        <>
          <L c="#4a372f" w={3} d="M31 12L30 -14M30 -6L38 -16M30 -12L24 -22" />
          <P
            f="#2f2a4a"
            s="none"
            d="M-6 -28q4 -6 7 -1q1 -2 2 0q3 -5 7 1q-4 -2 -6 1l-2 2l-2 -2q-2 -3 -6 -1z"
          />
        </>
      )}
      <Land f="#6a8a54" y={20} dip={4} />
    </>
  ),
  lights: g === 4 ? <Glow x={12} y={6} r={26} uid={uid} /> : undefined,
  over: (
    <>
      <g transform="rotate(-11 -16 24)">
        <P f="#6b757e" s="#28303a" w={1.3} d="M-34 28V-8C-34 -24 -6 -24 -6 -8V28z" />
        <P f="#a4adb5" s="#28303a" w={1.3} d="M-36 28V-8C-36 -24 -10 -24 -10 -8V28z" />
        <Face mood="gasp" x={-23} y={-6} s={1.7} />
        <L c="#7f8892" w={1.4} d="M-31 8H-15M-31 13H-19" />
        <P
          f="#6fb53a"
          s="#2f6b1c"
          w={0.8}
          d="M-37 -10Q-35 -19 -29 -20Q-30 -15 -33 -14Q-33 -8 -36 -6z"
        />
      </g>
      <g transform={`translate(0 ${[13, 8, 3, 0][g - 1] ?? 0})`}>
        <M k="peep" at={0.5} t={0.6} y={44}>
          <L c={LEAF.s} w={5.4} d="M10 8L-1 2M19 8L28 -9" />
          <L c={LEAF.f} w={3.4} d="M10 8L-1 2M19 8L28 -9" />
          <At x={15} y={26} s={1.2}>
            <Pawn c={LEAF} mood="grin" />
          </At>
          <P f="#fffaf0" s="#7d6a43" d="M8 -3L22 -6L23 -2L9 1.5z" />
          <At x={28} y={-9} s={0.85} r={14}>
            <Cup />
          </At>
        </M>
      </g>
      <P
        f="#6b4a2a"
        s="#3a2412"
        w={1.3}
        d="M-14 37Q-10 27 -2 29Q2 22 10 26Q17 20 24 26Q32 23 36 31Q39 33 39 37Q12 42 -14 37z"
      />
      <P
        f="#8a6238"
        s="none"
        d="M-8 32Q-3 28 1 31Q6 25 11 29Q17 24 22 29L19 31Q12 29 6 33Q-1 32 -8 34z"
      />
      <C f="#a8a08f" x={27} y={31} r={2.4} s="#3a2412" />
    </>
  ),
});

/** Won, washed, and at the table while the pot is still warm. */
export const homeBeforeSupper: DrawScene = ({ g, uid }) => ({
  horizon: -45,
  inside: (
    <>
      <rect x="-50" y="-50" width="100" height="75" fill="#e9cf9e" />
      <rect x="-50" y="24" width="100" height="30" fill="#a8713a" />
      <L c="#7a4a22" w={1.2} d="M-50 33H50M-50 41H50" />
      <L c="#d3b27a" w={1.2} d="M-38 -50V24M-20 -50V24M20 -50V24M38 -50V24" />
      <rect
        x="-13"
        y="-41"
        width="26"
        height="24"
        rx="2"
        fill={`url(#${uid}sky)`}
        stroke="#7a4a22"
        strokeWidth="2.4"
      />
      {g === 4 ? <C f="#fff3c4" x={5} y={-34} r={3} /> : <C f="#ffe9a0" x={5} y={-25} r={4.5} />}
      <L c="#7a4a22" w={1.4} d="M0 -41V-17M-13 -29H13" />
      <C f="#fffaf0" x={-26} y={-14} r={7} s="#7a4a22" w={1.6} />
      <L c="#1f2a33" w={1.3} d="M-26 -14V-18.5M-26 -14L-22.5 -12.5" />
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={4} r={40} uid={uid} /> : undefined,
  over: (
    <>
      <M k="sail" at={0.1} t={0.5} x={50}>
        <At x={-19} y={26} s={1.25}>
          <Pawn c={SAND} mood="grin" arms="M-5 -9L-13 -5M5 -9L12 -3" />
          <P f="#fffaf0" s="#5a6771" d="M-5.5 -11.5H5.5L2.5 -3L0 -5L-2.5 -3z" />
        </At>
        <L c="#3c4249" w={3} d="M-35 20V4M-39 4V-2M-35 4V-3M-31 4V-2M-39 1H-31" />
        <L c="#d3d9de" w={1.5} d="M-35 20V4M-39 4V-2M-35 4V-3M-31 4V-2M-39 1H-31" />
      </M>
      <P
        f="#fffaf0"
        s="#9d9486"
        w={1.2}
        d="M-42 20H42L38 31Q32 26 26 31Q19 26 13 31Q6 26 0 31Q-7 26 -13 31Q-20 26 -26 31Q-33 26 -38 31z"
      />
      <path d="M-40 20H40L39.3 23H-39.3z" fill="#e2502b" />
      <M k="drop" at={0.5} t={0.5} o="50% 100%">
        <L c="#28303a" w={3.4} d="M-2 7H-5V13H-1M28 7H31V13H27" />
        <P f="#5a6771" s="#28303a" w={1.3} d="M-2 3H28L26 18Q13 23 0 18z" />
        <P f="#8b949d" s="none" d="M1 5H6L7 17.5L2.5 17z" />
        <P f="#c97a2a" s="#28303a" w={1.2} d="M-3 3Q13 -3 29 3Q13 8 -3 3z" />
        <C f="#e2502b" x={8} y={2.6} r={2} ry={1.2} />
        <C f="#6fc04a" x={16} y={3.6} r={2} ry={1.1} />
        <C f="#fbe0ad" x={20} y={1.8} r={2.2} ry={1.2} />
        <L c="#6b3d17" w={2.4} d="M21 2L31 -13" />
      </M>
      <Loop k="bob">
        <L c="#fffaf0" w={2.8} o={0.85} d="M5 -5q-4 -5 0 -9t0 -9M14 -7q-4 -5 0 -9t0 -9" />
      </Loop>
      {g >= 2 && (
        <At x={-3} y={19} s={0.8}>
          <P f="#fffaf0" s="#5a6771" d="M-9 -2H9L6 1.5H-6z" />
          <P f="#d9903a" s="#7a4410" d="M-7 -2Q-6 -8 0 -8T7 -2z" />
        </At>
      )}
      {g >= 3 && (
        <At x={36} y={19}>
          <P f="#fbc02a" s="#7a4a00" d="M-3.5 -8H3.5L2 0H-2z" />
          <P f="#e2502b" s="#5c1706" d="M-3 -8Q-5 -14 0 -13Q5 -14 3 -8z" />
        </At>
      )}
      {g === 4 && (
        <At x={-9} y={20}>
          <P f="#fffaf0" s="#7d6a43" d="M-2 -9H2V0H-2z" />
          <Glow x={0} y={-13} r={11} uid={uid} />
          <P f="#f08a1e" s="#7a4a00" w={0.6} d="M0 -17q3 4.5 0 7q-3 -2.5 0 -7z" />
        </At>
      )}
    </>
  ),
});

/** The rest of the table is somewhere under there. */
export const landslide: DrawScene = ({ g, uid }) => ({
  horizon: 0,
  inside: (
    <>
      <Land f="#8fc46a" y={10} />
      <P f="#8b6f62" s="#4a372f" d="M52 -46L30 -34L18 -12L-4 6L-30 34H52z" />
      <P f="#6a5249" s="none" d="M52 -46L36 -30L30 -6L10 14L4 34H52z" />
      <L c="#4a372f" w={1.2} d="M30 -34l-3 9 -9 5M14 -8l1 8 -10 5M34 -6l-6 8" />
      <C f="#7a5f53" x={34} y={-20} r={5} s="#4a372f" />
      <C f="#a98a7b" x={24} y={-2} r={4} s="#4a372f" />
    </>
  ),
  lights: g === 4 ? <Glow x={8} y={-14} r={30} uid={uid} /> : undefined,
  over: (
    <>
      <L c="#fffaf0" w={2.2} o={0.9} d="M25 -28L35 -37M30 -18L41 -26M17 -36L23 -44" />
      <M k="sail" at={0.2} t={0.9} x={38} y={-40}>
        <Loop k="bob">
          <At x={3} y={-7} s={1.05} r={-10}>
            <Pawn c={BLUE} mood="grin" arms="M-5 -8L-15 -15M5 -8L13 -18" />
          </At>
          <P f="#a98a7b" s="#4a372f" w={1.3} d="M-13 3L-8 -9L5 -12L17 -6L19 7L9 16L-6 14z" />
          <P f="#c9ab9b" s="none" d="M-11 2L-7 -7.5L4 -10L1 -2z" />
          <P f="#7a5f53" s="none" d="M17 -5L18 7L9 15L6 5z" />
        </Loop>
      </M>
      {[
        [-27, 25, 6.5],
        [-13, 22, 8],
        [27, 25, 9],
        [15, 26, 7],
        [-33, 33, 6],
        [34, 34, 6],
      ].map(([x = 0, y = 0, r = 0], i) => (
        <M key={x} k="fly" at={0.4 + i * 0.07} t={0.5} x={24} y={-40} r={200}>
          <P
            f={i % 2 ? '#a98a7b' : '#8b6f62'}
            s="#4a372f"
            w={1.2}
            d={`M${x - r} ${y + 1}L${x - r * 0.5} ${y - r * 0.9}L${x + r * 0.6} ${y - r * 0.8}L${x + r} ${y + 2}L${x + r * 0.4} ${y + r}L${x - r * 0.7} ${y + r * 0.9}z`}
          />
        </M>
      ))}
      <L c={RED.s} w={5} d="M-25 18V6" />
      <L c={RED.f} w={3} d="M-25 18V6" />
      <L c="#6b3d17" w={1.4} d="M-25 7V-8" />
      <P f="#fffaf0" s="#5a6771" d="M-25 -8L-38 -6V2L-25 0z" />
      <L c={LEAF.s} w={5} d="M21 20L24 11" />
      <L c={LEAF.f} w={3} d="M21 20L24 11" />
      <C f={LEAF.f} x={24} y={10} r={2.4} s={LEAF.s} />
    </>
  ),
});

function Snail({ shell, mood }: { shell: string; mood: 'glad' | 'cross' | 'gasp' }) {
  return (
    <>
      <P
        f="#f0d29a"
        s="#6b4415"
        w={1.1}
        d="M-15 0Q-12 -4 -4 -4H4Q6 -6 6 -11Q8 -16 13 -14Q17 -11 15 -5Q13 0 7 0z"
      />
      <L c="#6b4415" w={1.2} d="M9 -14L7.5 -19M13.5 -14L15.5 -18.5" />
      <C f="#fff" x={7.3} y={-19.6} r={2} s="#6b4415" w={0.7} />
      <C f="#fff" x={15.8} y={-19.2} r={2} s="#6b4415" w={0.7} />
      <C f="#1f2a33" x={7.9} y={-19.5} r={0.9} />
      <C f="#1f2a33" x={16.4} y={-19.1} r={0.9} />
      {mood === 'glad' && <L c="#6b4415" d="M10 -7Q12.5 -5.5 14 -7.5" />}
      {mood === 'cross' && <L c="#6b4415" d="M10.5 -6Q12.5 -8 14 -6.5" />}
      {mood === 'gasp' && <C f="#5e1a14" x={13} y={-7} r={1.2} />}
      <C f={shell} x={-4} y={-9.5} r={8.5} s="#1f2a33" w={1.1} />
      <L c="#ffffffaa" w={1.7} d="M-4 -9.5q2.5 -2 3 1t-4 3.5q-5 -.5 -4.5 -5.5t6 -5q5 1 5.5 5" />
    </>
  );
}

/** All of them flat out. */
export const photoFinish: DrawScene = ({ g }) => {
  const gap = [14, 7, 0, 0][g - 1] ?? 0;
  const lanes = [
    [1, -7, '#2f62d8', 'cross'],
    [2, 10, '#d0409a', 'gasp'],
    [0, 27, '#e2502b', 'glad'],
  ] as const;
  return {
    horizon: -18,
    inside: (
      <>
        <Land f="#8fc46a" y={-15} />
        <P f="#e2c48c" s="none" d="M-50 -10H50V60H-50z" />
        <L c="#fffaf0" w={1.3} dash="5 4" d="M-50 4H50M-50 19H50" />
        <path
          d="M14 -10h5v5h-5zM19 -5h5v5h-5zM14 0h5v5h-5zM19 5h5v5h-5zM14 10h5v5h-5zM19 15h5v5h-5zM14 20h5v5h-5zM19 25h5v5h-5zM14 30h5v5h-5z"
          fill="#1f2a33"
        />
        <path
          d="M19 -10h5v5h-5zM14 -5h5v5h-5zM19 0h5v5h-5zM14 5h5v5h-5zM19 10h5v5h-5zM14 15h5v5h-5zM19 20h5v5h-5zM14 25h5v5h-5zM19 30h5v5h-5z"
          fill="#fffaf0"
        />
      </>
    ),
    over: (
      <>
        <At x={29} y={-15}>
          <L c="#5b3a18" w={2} d="M0 22L-6 38M0 22L6 38M0 22V38" />
          <P f="#5a6771" s="#1f2a33" w={1.2} d="M-9 6H9V22H-9z" />
          <P f="#8c5522" s="#1f2a33" w={1.1} d="M-13 8H-9V20H-13L-15 21V7z" />
          <C f="#8fd0ee" x={-14} y={14} r={3} ry={5} s="#1f2a33" />
          <L c="#1f2a33" w={1.6} d="M2 6V0" />
          <P f="#b3bbc3" s="#1f2a33" d="M-6 -4H7L5 0H-4z" />
          <M k="pop" at={1.5}>
            <P
              f="#fff6d0"
              s="#d99a12"
              w={0.9}
              d="M0 -22L3 -14L10 -18L7 -10L15 -8L7 -5L-7 -5L-14 -9L-6 -10L-9 -18L-2 -14z"
            />
          </M>
        </At>
        {lanes.map(([behind, y, shell, mood], i) => (
          <M key={y} k="sail" at={0.1 + i * 0.1} t={1.4} x={-30}>
            <At x={-10 - behind * gap * 0.6} y={y} s={0.8}>
              <Snail shell={shell} mood={mood} />
            </At>
          </M>
        ))}
      </>
    ),
  };
};

/** The bridge is finished, except for one plank. */
export const oneTurnAway: DrawScene = ({ g, uid }) => ({
  horizon: -6,
  inside: (
    <>
      <P f="#8fc46a" s="none" d="M50 -10Q34 -16 22 -4L14 8L20 60H50z" />
      <P f="#ecd08c" s="#a8843c" d="M50 6Q30 0 22 6Q17 9 18 14L50 20z" />
      {g >= 2 && <Tree x={34} y={-6} s={1.1} />}
      <L c="#ffffff66" w={1.2} d="M-34 2q3 -2.5 6 0t6 0M-18 -1q3 -2.5 6 0M-4 30q3 -2.5 6 0" />
    </>
  ),
  lights: g === 4 ? <Glow x={27} y={-9} r={26} uid={uid} /> : undefined,
  over: (
    <>
      <L c="#4a2a10" w={4.6} d="M-39 14V34M-20 14V34M-4 14V33M20 14V34M38 14V34" />
      <L c="#8c5522" w={2.8} d="M-39 14V34M-20 14V34M-4 14V33M20 14V34M38 14V34" />
      {[-41, -33.5, -26, -18.5, -11].map((x) => (
        <P key={x} f="#c98a4a" s="#4a2a10" w={1.1} d={`M${x} 9H${x + 7}V15H${x}z`} />
      ))}
      {[16, 23.5, 31].map((x) => (
        <P key={x} f="#c98a4a" s="#4a2a10" w={1.1} d={`M${x} 9H${x + 7}V15H${x}z`} />
      ))}
      <M k="drop" at={0.3} t={0.5} o="50% 100%">
        <At x={28} y={9} s={1.15}>
          <Cup />
        </At>
      </M>
      <M k="sail" at={0.1} t={0.8} x={-34}>
        <At x={-12} y={9} s={1.12}>
          <Pawn c={RED} mood="sad" arms="M5 -9L15 -13M5 -8L15 -8" />
        </At>
      </M>
      <M k="sail" at={0.8} t={0.9} x={-22} y={6}>
        <Loop k="bob">
          <g transform="rotate(-9 6 27)">
            <P f="#c98a4a" s="#4a2a10" w={1.2} d="M-1 25H15V30H-1z" />
          </g>
          <L c="#cfe8f5" w={1.4} d="M-5 32q3 -2.5 6 0t6 0t6 0t6 0" />
        </Loop>
      </M>
      {[-29, 12].slice(0, Math.max(0, g - 2)).map((x) => (
        <g key={x}>
          <L c="#1f2a33" w={1.5} d={`M${x} 9V-14`} />
          <C f="#ffe583" x={x} y={-16} r={3} s="#3b2500" />
        </g>
      ))}
    </>
  ),
});
