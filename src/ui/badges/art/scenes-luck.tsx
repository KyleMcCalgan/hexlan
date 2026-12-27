import { Brick, Logs, Ore, Sheaf } from './goods';
import { Land } from './land';
import { BLUE, BanditHead, Card, Die, Face, Flag, Pawn, Sack, Sheep, Tree, Wheel } from './parts';
import { At, C, Glow, L, Loop, M, P } from './prims';
import type { DrawScene } from './types';

/** The robber peeps over the 7 that called for them. */
export const luckySeven: DrawScene = ({ g }) => ({
  horizon: -2,
  inside: (
    <>
      <P f="#b98e5a" s="none" d="M-50 0L-33 -9L-22 -3L-12 -7L2 0z" />
      <Land f="#e8ddb8" y={3} />
      <Land f="#d8c48f" y={26} dip={-8} />
      {(
        [
          ['#e2502b', -27, -10, -24],
          ['#e6c96a', 28, -18, 20],
          ['#7c9a6e', -24, -27, 14],
          ['#a3abb2', 26, -1, -14],
        ] as const
      )
        .slice(0, g)
        .map(([c, x, y, r], i) => (
          <At key={c} x={x} y={y} s={1.05} r={r}>
            <M k="fly" at={1 + i * 0.09} x={-x * 0.8} y={26 - y} r={r * 9}>
              <Card f={c} />
            </M>
          </At>
        ))}
    </>
  ),
  lights: (
    <g transform={`translate(0 ${[17, 9, 1, 0][g - 1] ?? 0})`}>
      <M k="peep" at={0.8} t={0.45} y={46}>
        {g >= 3 && <Sack x={17} y={4} />}
        <P f="#5b4a8a" s="#231a40" w={1.2} d="M-17 34C-17 8 -11 -4 0 -4S17 8 17 34z" />
        <BanditHead eyes={false} />
        {g === 4 && (
          <>
            <C f="#ffe27a" x={-5} y={-11.5} r={3.3} ry={2.7} />
            <C f="#ffe27a" x={5} y={-11.5} r={3.3} ry={2.7} />
          </>
        )}
        <M k="look" at={1.3} t={1.3}>
          <C f="#12181d" x={-5} y={-11.3} r={1.5} />
          <C f="#12181d" x={5} y={-11.3} r={1.5} />
        </M>
      </M>
    </g>
  ),
  over: (
    <>
      <At x={-13.5} y={22} s={1.12} r={-11}>
        <M k="roll" t={0.8} x={-60} r={-500}>
          <Die n={3} />
        </M>
      </At>
      <At x={12.5} y={24} s={1.12} r={9}>
        <M k="roll" at={0.18} t={0.8} x={62} r={460}>
          <Die n={4} />
        </M>
      </At>
    </>
  ),
});

/** A promise on paper instead of a card. */
function Slip() {
  return (
    <>
      <P f="#fffaf0" s="#7d6a43" d="M-8 -9.5H5L8 -6.5V9.5H-8z" />
      <path
        d="M-5 -6.5H1.5V2H-5z"
        fill="none"
        stroke="#c22d1a"
        strokeWidth="1.2"
        strokeDasharray="2 1.5"
      />
      <L c="#1f2a33" w={1.1} d="M-5 6q1.5 -3 3 0t3 0t3 -1" />
    </>
  );
}

/** The dice turn their pockets out and hand over promises. */
export const diceOweMe: DrawScene = ({ g }) => ({
  horizon: -8,
  inside: (
    <>
      <Land f="#d9b04a" y={0} />
      <L
        c="#b98a22"
        w={1.4}
        d="M-34 6l2 -5M-26 14l2 -5M26 4l2 -5M34 13l2 -5M-36 24l2 -5M34 27l2 -5"
      />
      <Land f="#c08a4c" y={29} dip={4} />
    </>
  ),
  over: (
    <>
      <M k="hop" at={0.1} t={0.7} o="50% 100%">
        <L c="#7d6a43" w={5} d="M-9 24V32M9 24V32" />
        <L c="#3a2a1c" w={5} d="M-14 33H-8M14 33H8" />
        <L c="#7d6a43" w={5.4} d="M-18 -2C-27 0 -30 -8 -28 -15M18 -2C27 0 30 -8 28 -15" />
        <L c="#fffaf0" w={3.4} d="M-18 -2C-27 0 -30 -8 -28 -15M18 -2C27 0 30 -8 28 -15" />
        <rect
          x="-19"
          y="-20"
          width="38"
          height="46"
          rx="8"
          fill="#c9b48c"
          stroke="#7d6a43"
          strokeWidth="1.3"
        />
        <rect
          x="-19"
          y="-24"
          width="38"
          height="38"
          rx="8"
          fill="#fffaf0"
          stroke="#7d6a43"
          strokeWidth="1.3"
        />
        <path
          d="M-19 9H19V18Q19 26 11 26H-11Q-19 26 -19 18z"
          fill="#3a78b8"
          stroke="#1c3f66"
          strokeWidth="1.2"
        />
        <L c="#1c3f66" w={1.2} d="M-19 12.5H19M0 13V25" />
        <M k="pop" at={0.8} o="50% 0">
          <P f="#fdf0da" s="#7d6a43" w={1.1} d="M-19 14Q-31 15 -29 24Q-22 28 -17 18z" />
          <P f="#fdf0da" s="#7d6a43" w={1.1} d="M19 14Q31 15 29 24Q22 28 17 18z" />
          <L c="#c9b48c" d="M-26 18l-1 5M26 18l1 5" />
        </M>
        <C f="#1f2a33" x={-12.5} y={-17.5} r={2.4} />
        <C f="#1f2a33" x={12.5} y={-17.5} r={2.4} />
        <Face mood="sad" y={-6} s={1.9} />
      </M>
      {[
        [30, -20, 12],
        [-31, -22, -14],
        [-34, 30, -18],
        [34, 31, 16],
      ]
        .slice(0, g)
        .map(([x = 0, y = 0, r = 0], i) => (
          <At key={x} x={x} y={y} r={r} s={0.95}>
            <M k="fly" at={1 + i * 0.12} x={-x * 0.7} y={6} r={r * 6}>
              <Slip />
            </M>
          </At>
        ))}
    </>
  ),
});

/** One card for a sail, a very large wave, and first at the buoy. */
export const againstTheOdds: DrawScene = ({ g, uid }) => {
  const up = [9, 5, 1, 0][g - 1] ?? 0;
  return {
    horizon: 2,
    inside: (
      <>
        <P f="#2a6fae" s="none" d="M-50 14Q-34 2 -18 12T16 8T50 6V60H-50z" />
        <g transform={`translate(0 ${up})`}>
          <P
            f="#1f7fc4"
            s="#0e3f70"
            w={1.2}
            d="M-52 34C-36 28 -34 -6 -4 -8C18 -9 30 6 24 17C20 9 9 8 7 18C5 30 26 34 52 30V62H-52z"
          />
          <P
            f="#5fb4e8"
            s="none"
            d="M-30 14C-26 0 -18 -6 -6 -6C-16 -1 -20 10 -22 26C-26 30 -32 28 -30 14z"
          />
          <L
            c="#fffaf0"
            w={3.6}
            d="M-14 -5.5C-4 -9 16 -9 23 4Q26 10 24 17M24 17q-2 -5 -6 -5.5M19 7q-3 -2 -6 0"
          />
        </g>
        {g >= 3 && <P f="#525b64" s="#28303a" d="M-34 36Q-31 24 -22 22Q-25 30 -20 36z" />}
        {g === 4 && <P f="#525b64" s="#28303a" d="M-19 41Q-17 32 -10 30Q-12 36 -9 41z" />}
      </>
    ),
    lights: (
      <>
        {g === 4 && <Glow x={31} y={8} r={12} uid={uid} />}
        <g transform={`translate(0 ${up})`}>
          <M k="sail" at={0.2} t={1.3} x={-34} y={34}>
            <Loop k="bob">
              <At x={-6} y={-9} r={-9}>
                <L c="#5b3a18" w={1.6} d="M7 0V-27" />
                <At x={7} y={-16} s={2} r={4}>
                  <Card f="#e2502b" />
                </At>
                <At x={-5} y={-1} s={0.78}>
                  <Pawn
                    c={BLUE}
                    mood={g >= 3 ? 'gasp' : 'grin'}
                    arms="M-5 -8L-12 -17M5 -8L12 -14"
                  />
                </At>
                <P f="#a8713a" s="#4a2a10" w={1.1} d="M-15 -2H15V2.5H-15z" />
                <L c="#4a2a10" d="M-8 -2V2.5M0 -2V2.5M8 -2V2.5" />
              </At>
            </Loop>
          </M>
        </g>
      </>
    ),
    over: (
      <At x={31} y={26}>
        <L c="#7a4a22" w={1.8} d="M0 0V-22" />
        <P f="#fffaf0" s="#1f2a33" d="M0 -22H-13V-13H0z" />
        <path d="M-13 -22h4.3v4.5h4.4v-4.5H0v4.5h-4.3v4.5h-4.4v-4.5H-13z" fill="#1f2a33" />
        <P f="#e2502b" s="#5c1706" d="M-6 0H6L4 6H-4z" />
        <C f="#fffaf0" y={-1} r={6} ry={2.4} s="#5c1706" />
      </At>
    ),
  };
};

/** One roll, and the wagon has never been so full. */
export const harvestFestival: DrawScene = ({ g, uid }) => ({
  horizon: -8,
  inside: (
    <>
      <Land f="#8fc46a" y={-2} />
      <Tree x={-33} y={4} s={0.8} />
      <Tree x={34} y={2} s={0.8} />
      <Land f="#e6c25a" y={16} />
      <L c="#b98a22" w={1.3} d="M-38 24l2 -6M-31 30l2 -6M33 24l2 -6M27 31l2 -6" />
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={-8} r={34} uid={uid} /> : undefined,
  over: (
    <M k="rock" at={1.3} t={0.7} o="50% 100%">
      <M k="sail" t={1.1} x={-50}>
        {g === 4 && (
          <M k="drop" at={1.5} t={0.5} o="50% 100%">
            <Flag x={-6} y={-30} h={12} f="#d0409a" />
            <At x={13} y={-14} s={0.95}>
              <Sheaf />
            </At>
          </M>
        )}
        {g >= 3 && (
          <M k="drop" at={1.3} t={0.5} o="50% 100%">
            <At x={-3} y={-21} s={1.15}>
              <Sheep />
            </At>
          </M>
        )}
        {g >= 2 && (
          <M k="drop" at={1.1} t={0.5} o="50% 100%">
            <At x={-14} y={0} s={0.95}>
              <Sheaf />
            </At>
            <At x={13} y={1} s={1.1}>
              <Logs />
            </At>
            <At x={0} y={-1} s={1.15}>
              <Ore />
            </At>
          </M>
        )}
        <M k="drop" at={0.9} t={0.5} o="50% 100%">
          <At x={-17} y={14} s={1.1}>
            <Logs />
          </At>
          <At x={18} y={14}>
            <Sheaf />
          </At>
          <At x={2} y={14} s={1.2}>
            <Brick glad />
          </At>
        </M>
        <P f="#b5713a" s="#4a2a10" w={1.3} d="M-29 10H29L25 24Q0 28 -25 24z" />
        <L c="#7a4a22" w={1.3} d="M-28 16Q0 19 28 16M-12 11L-11 25M12 11L11 25" />
        <L c="#4a2a10" w={3} d="M29 14L40 9" />
        <Wheel x={-18} y={27} r={7.5} />
        <Wheel x={18} y={27} r={7.5} />
      </M>
    </M>
  ),
});
