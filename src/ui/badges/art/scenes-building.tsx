import { round, upTo } from './geometry';
import { Land, Waves } from './land';
import { BLUE, Cup, House, Palm, Pawn, Puff, RED, Sheep, Tree, Wagon } from './parts';
import { At, C, Glow, L, Loop, M, P } from './prims';
import type { DrawScene } from './types';

const START = 108;
/** A point on the way round the mountain, from 0 at one house to 1 at the other. */
const wayPoint = (p: number): readonly [number, number] => {
  const a = ((START + p * 324) * Math.PI) / 180;
  return [round(Math.cos(a) * 26), round(10 + Math.sin(a) * 15)];
};
const PARTS = 10;
const WAY = upTo(PARTS).map((i) => {
  const [x, y] = wayPoint(i / PARTS);
  const [u, v] = wayPoint((i + 1) / PARTS);
  return `M${x} ${y}A26 15 0 0 1 ${u} ${v}`;
});
const LAMPS = [0.13, 0.27, 0.73, 0.87].map(wayPoint);

/** All the way round the mountain to the house next door. */
export const longWayHome: DrawScene = ({ g, uid }) => {
  const trees = (
    [
      [-34, 5],
      [34, 3],
      [-17, 21],
      [19, 20],
    ] as const
  ).slice(0, 1 + g);
  const [endX, endY] = wayPoint(0.86);
  return {
    horizon: -6,
    inside: (
      <>
        <C f="#ecd08c" y={17} r={46} ry={29} />
        <C f="#5fa53a" y={15} r={42} ry={26} />
        <C f="#478c30" y={13} r={17} ry={8} />
        {WAY.map((d, i) => (
          <M key={d} k="fade" at={0.1 + i * 0.11} t={0.2}>
            <L c="#7a4a22" w={7} d={d} />
          </M>
        ))}
        {WAY.map((d, i) => (
          <M key={d} k="fade" at={0.1 + i * 0.11} t={0.2}>
            <L c="#f0cf95" w={5} d={d} />
            <L c="#b98242" w={0.9} d={d} dash="2.5 3" />
          </M>
        ))}
        {trees.slice(0, 2).map(([x, y]) => (
          <Tree key={x} x={x} y={y} s={0.8} />
        ))}
        <g className="ba-m ba-ride">
          <At x={endX} y={endY - 4} s={0.95}>
            <Wagon />
          </At>
        </g>
        <P f="#8b6f62" s="none" d="M-18 13L-7 -14L0 -27L8 -16L19 13Q0 19 -18 13z" />
        <P f="#6a5249" s="none" d="M0 -27L8 -16L19 13Q12 16 4 16L2 -4z" />
        <P f="#fffaf0" s="none" d="M-7 -14L0 -27L8 -16L4 -11L1 -15L-3 -9z" />
        {trees.slice(2).map(([x, y]) => (
          <Tree key={x} x={x} y={y} s={0.75} />
        ))}
        {g >= 3 &&
          [0.2, 0.8].map((p) => {
            const [x, y] = wayPoint(p);
            return (
              <At key={p} x={x * 1.24} y={y - 1}>
                <L c="#6b3d17" d="M0 0V-12" />
                <P f={p < 0.5 ? '#2f62d8' : '#d0409a'} d="M0 -12L7 -9.5L0 -7z" />
              </At>
            );
          })}
        {g === 4 &&
          LAMPS.map(([x, y]) => <L key={x + y} c="#1f2a33" w={1.1} d={`M${x * 1.16} ${y}v-9`} />)}
      </>
    ),
    lights:
      g === 4 ? (
        <>
          {LAMPS.map(([x, y], i) => (
            <M key={x + y} k="fade" at={0.4 + i * 0.4} t={0.3}>
              <Glow x={x * 1.16} y={y - 10} r={8} uid={uid} />
              <C f="#ffe27a" x={x * 1.16} y={y - 10} r={1.8} />
            </M>
          ))}
        </>
      ) : undefined,
    over: (
      <>
        <At x={-10} y={28} s={1.05}>
          <House roof="#c2412a" lit={g === 4} />
        </At>
        <At x={9} y={28} s={1.05}>
          <House roof="#2f62d8" lit={g === 4} />
        </At>
        {g >= 2 && (
          <At y={31}>
            <L c="#6b3d17" w={1.2} d="M0 0V-8" />
            <P f="#d99a55" s="#6b3d17" d="M-4 -8.5H4V-5H-4z" />
          </At>
        )}
      </>
    ),
  };
};

/** One city house: a wall with windows and a steep roof. Stands on 0 0. */
function Tower({ w, h, roof, lit }: { w: number; h: number; roof: string; lit: boolean }) {
  const rows = Math.max(1, Math.floor((h - 5) / 8));
  return (
    <>
      <P f="#f1f5ff" s="#2b3a5c" d={`M${-w} 0V${-h}H${w}V0z`} />
      <P f="#c6d2ee" s="none" d={`M${w * 0.35} -.5V${-h}H${w - 0.5}V-.5z`} />
      <P f={roof} s="#2b1a3c" d={`M${-w - 2} ${-h}L0 ${-h - w * 1.9}L${w + 2} ${-h}z`} />
      {upTo(rows).map((i) => (
        <path
          key={i}
          d={`M${-w * 0.6} ${-h + 4 + i * 8}h3v4h-3zM${w * 0.15} ${-h + 4 + i * 8}h3v4h-3z`}
          fill={lit ? '#ffe27a' : '#4a5a80'}
        />
      ))}
    </>
  );
}

const TOWERS = [
  [2, 24, 8, '#c2412a'],
  [-17, 17, 7, '#2f62d8'],
  [20, 32, 7, '#d0409a'],
  [-31, 27, 6, '#1f8f8a'],
  [33, 18, 6, '#c2412a'],
] as const;

/** The plan is under the stones at the front. The sheep was not in the plan. */
export const cityPlanner: DrawScene = ({ g, uid }) => ({
  horizon: 4,
  inside: (
    <>
      <Land f="#8fc46a" y={6} />
      {TOWERS.slice(0, g + 1)
        .reverse()
        .map(([x, h, w, roof]) => (
          <At key={x} x={x} y={18}>
            <M k="peep" at={0.1} t={0.6} y={50}>
              <Tower w={w} h={h} roof={roof} lit={g === 4} />
            </M>
          </At>
        ))}
      <Land f="#6fae4c" y={19} dip={4} />
    </>
  ),
  lights: g === 4 ? <Glow x={3} y={2} r={30} uid={uid} /> : undefined,
  over: (
    <>
      <L c="#7a4a00" w={4} d="M-36 34V-30M-42 -26H6M-36 -36L-10 -26M-36 -36L-42 -26M-36 -36V-28" />
      <L
        c="#fbc02a"
        w={2.2}
        d="M-36 34V-30M-42 -26H6M-36 -36L-10 -26M-36 -36L-42 -26M-36 -36V-28"
      />
      <M k="sail" at={0.6} t={1.2} x={-30}>
        <Loop k="sway" origin="2px -26px">
          <L c="#1f2a33" w={1.1} d="M2 -26V-17M2 -17L-4 -10M2 -17L8 -10" />
          <At x={2} y={-7} s={1.05}>
            <Sheep />
          </At>
          <P f="#e2502b" s="#5c1706" w={0.8} d="M-4 -10.5H8V-6.5H-4z" />
        </Loop>
      </M>
      <M k="pop" at={0.2} o="50% 100%">
        <P f="#2f62d8" s="#122a66" w={1.2} d="M-26 21L25 18L30 34L-28 36z" />
        <L
          c="#cfe0ff"
          w={1.1}
          d="M-18 32V26L-14 23L-10 26V32zM-5 32V24H2V32M2 28H8V32M14 31L16 23L20 24L21 31z"
        />
        <C f="#8b949d" x={-27} y={22} r={3.6} s="#3c4249" />
        <C f="#8b949d" x={29} y={33} r={3.6} s="#3c4249" />
      </M>
    </>
  ),
});

/** Yours until a moment ago. */
export const mineNow: DrawScene = ({ g, uid }) => ({
  horizon: -8,
  inside: (
    <>
      <Land f="#8fc46a" y={-3} />
      <Tree x={-34} y={0} s={0.9} />
      {g >= 2 && <Tree x={35} y={0} s={1} />}
      <Land f="#dcc08a" y={17} dip={4} />
      <At x={-29} y={17} s={0.72}>
        <Pawn c={RED} mood="gasp" arms="M-5 -9L-13 -19M5 -9L13 -19" />
      </At>
      <P f="#c3cad1" s="#3c4249" d="M-13 17H-1V8H-13z" />
      <P f="#e4e8ec" s="#3c4249" d="M-15 8H1V5H-15z" />
      <path
        d="M-11 4h8v-2.5h-2v-3q4 -2 4 -8h-12q0 6 4 8v3h-2z"
        fill="none"
        stroke="#1f2a33"
        strokeWidth=".9"
        strokeDasharray="1.8 1.6"
        opacity=".7"
      />
    </>
  ),
  lights: g === 4 ? <Glow x={17} y={-16} r={28} uid={uid} /> : undefined,
  over: (
    <>
      <L c="#fffaf0" w={2} o={0.9} d="M-8 22H-20M-6 28H-24M-3 34H-16" />
      <M k="sail" at={0.2} t={0.7} x={-46}>
        <g transform="rotate(9 18 32)">
          <L c={BLUE.s} w={5} d="M15 27L9 35L4 33M21 27L26 33L31 31" />
          <L c={BLUE.s} w={5} d="M13 17L5 -1M23 17L31 -1" />
          <L c={BLUE.f} w={3} d="M13 17L5 -1M23 17L31 -1M15 27L9 35M21 27L26 33" />
          <At x={18} y={30} s={1.12}>
            <Pawn c={BLUE} mood="grin" />
          </At>
          <At x={18} y={3} s={[1.15, 1.3, 1.45, 1.55][g - 1] ?? 1}>
            <Cup />
            {g >= 3 && (
              <P
                f="#fff6d0"
                s="#7a4a00"
                w={0.7}
                d="M0 -22l1.5 3.3 3.5 .4-2.6 2.4 .7 3.5-3.1-1.8-3.1 1.8 .7-3.5-2.6-2.4 3.5-.4z"
              />
            )}
          </At>
        </g>
      </M>
      <Puff x={-3} y={33} s={0.9} />
      <Puff x={-13} y={34} s={0.65} />
      {g >= 2 && (
        <L c={g === 4 ? '#ffe27a' : '#fffaf0'} w={1.8} d="M-4 -30l-5 -4M41 -24l5 -3M40 -9l6 1" />
      )}
    </>
  ),
});

/** A new island. Any likeness to a sheep is on purpose. */
export const islandMaker: DrawScene = ({ g, uid }) => ({
  horizon: -45,
  inside: (
    <>
      <Waves y={-26} />
      <Waves y={14} />
      <path
        d="M-27 5C-34 -2 -30 -12 -22 -12C-21 -20 -10 -22 -5 -17C1 -23 11 -20 12 -14C16 -20 28 -18 28 -9C28 -2 21 1 16 -2C17 5 13 8 9 9L9 18H4L3 10H-10L-11 19H-16L-17 9C-22 10 -26 8 -27 5z"
        fill="#ecd08c"
        stroke="#fffaf0"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M-23.5 3C-29 -2 -26 -9 -19 -8.5C-18 -16 -10 -18 -5 -13C1 -18 9 -16 9 -9.5C10 0 8 5 4 5.5H-14C-19 7 -22 6 -23.5 3z"
        fill="#7ab558"
      />
      <P f="#5fa53a" s="none" d="M14.5 -12Q18 -16 23 -14Q26 -10 24 -6Q19 -3 15.5 -6z" />
      <C f="#1f2a33" x={21.5} y={-10.5} r={1.3} />
      <Tree x={-17} y={2} s={0.75} />
      {g >= 2 && (
        <>
          <P f="#8b6f62" d="M-10 -1L-3 -13L4 -1z" />
          <P f="#fffaf0" s="none" d="M-5.6 -8.5L-3 -13L-.4 -8.5L-3 -7z" />
          <Tree x={-10} y={4.5} s={0.6} />
        </>
      )}
      {g >= 3 && (
        <>
          <At x={-31} y={26} s={0.55}>
            <C f="#ecd08c" r={14} ry={6} s="#fffaf0" w={2} />
            <Palm x={0} y={0} s={0.9} />
          </At>
          <At x={3} y={3.5} s={0.6}>
            <House roof="#c2412a" lit={g === 4} />
          </At>
        </>
      )}
      {g === 4 && (
        <L c="#c22d1a" w={1.4} dash="2.6 2.4" d="M-31 22Q-24 24 -14 18M-28 -22Q-20 -30 -6 -27" />
      )}
      <P f="none" s="#fffaf0" w={1.2} o={0.8} d="M-30 -27l3 -5 3 5 -3 5zM-27 -34V-20M-34 -27H-20" />
    </>
  ),
  lights: g === 4 ? <Glow x={5} y={-1} r={12} uid={uid} /> : undefined,
  over: (
    <M k="rock" at={0.2} t={0.9} o="0% 100%">
      <g transform="translate(9 19) rotate(47)">
        <P f="#f2cfa6" s="#7a4a00" w={1.2} d="M0 0L-6 -12H6z" />
        <P f="#1f2a33" s="none" d="M0 0L-2.3 -4.6H2.3z" />
        <P f="#fbc02a" s="#7a4a00" w={1.2} d="M-6 -12L-3 -10L0 -12L3 -10L6 -12V-42H-6z" />
        <P f="#ffe583" s="none" d="M-5.2 -12.5L-3 -11L-1.5 -12V-41.5H-5.2z" />
        <P f="#d99a12" s="none" d="M2.5 -11L5.3 -12.5V-41.5H2.5z" />
        <P f="#b3bbc3" s="#3c4249" w={1.1} d="M-6.3 -47H6.3V-42H-6.3z" />
        <P f="#f08aa0" s="#8a2f4a" w={1.1} d="M-6 -47V-51Q0 -56 6 -51V-47z" />
      </g>
    </M>
  ),
});
