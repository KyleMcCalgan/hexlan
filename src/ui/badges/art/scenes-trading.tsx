import { Brick, Logs, Ore, Sheaf } from './goods';
import { Land } from './land';
import { BLUE, Gull, House, LEAF, Pawn, RED, Sheep, Tree, Zzz } from './parts';
import { At, C, Glow, L, M, P } from './prims';
import type { DrawScene } from './types';

function Awning({ y, colours }: { y: number; colours: readonly [string, string] }) {
  return (
    <>
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M${i * 12 - 6} ${y - 24}h12v24a6 6 0 0 1 -12 0z`}
          fill={i % 2 ? colours[1] : colours[0]}
          stroke="#00000033"
          strokeWidth=".7"
        />
      ))}
    </>
  );
}

function Sign({ text, struck = false }: { text: string; struck?: boolean }) {
  return (
    <>
      <L c="#6b3d17" d="M-6 -13V-6M6 -13V-6" />
      <rect
        x="-10"
        y="-7"
        width="20"
        height="13"
        rx="2.5"
        fill="#fdf0da"
        stroke="#6b3d17"
        strokeWidth="1.2"
      />
      <text className="ba-num" y="3.6" textAnchor="middle" fontSize="10" fill="#1f2a33">
        {text}
      </text>
      {struck && <L c="#c22d1a" w={1.6} d="M-8 3L8 -4" />}
    </>
  );
}

/** Four sheep in one pan, one brick in the other, and the scales think that is fair. */
export const fourSheep: DrawScene = ({ g, uid }) => ({
  horizon: -8,
  inside: (
    <>
      <Land f="#8fc46a" y={-5} />
      <Land f="#6fae4c" y={13} />
      {g >= 2 && <L c="#d99a55" w={1.6} d="M-42 9V0M-34 8V-1M34 8V-1M42 9V0M-46 4H-30M30 3H46" />}
      <Awning y={-26} colours={['#1f8f8a', '#fffaf0']} />
      <L c="#0e5557" w={2} d="M-50 -48H50" />
      <At x={17} y={-13}>
        <Sign text="4:1" />
      </At>
      {g === 4 &&
        [-30, 34].map((x) => (
          <At key={x} x={x} y={-19}>
            <L c="#1f2a33" d="M0 -4V0" />
            <rect x="-2.5" width="5" height="7" rx="1.5" fill="#ffe27a" stroke="#1f2a33" />
          </At>
        ))}
    </>
  ),
  lights:
    g === 4 ? (
      <>
        <Glow x={-30} y={-15} r={14} uid={uid} />
        <Glow x={34} y={-15} r={14} uid={uid} />
        <Glow x={18} y={9} r={17} uid={uid} />
      </>
    ) : undefined,
  over: (
    <>
      <P f="#7a4a22" s="#4a2a10" d="M-3 19H3L6 37H-6z" />
      <P f="#a86b00" s="#4a2a10" d="M-11 35H11V39H-11z" />
      <M k="tilt" at={0.35} t={2.3} o="50% 86%">
        <L c="#4a2a10" w={4.6} d="M-24 19H24" />
        <L c="#fbc02a" w={2.6} d="M-24 19H24" />
        <P f="#fbc02a" s="#7a4a00" d="M-30 15H-5L-8 18.5H-27z" />
        <P f="#fbc02a" s="#7a4a00" d="M5 15H30L27 18.5H8z" />
        {g >= 3 && <P f="#8a2f5f" d="M8 10.5Q17 8 27 10.5L28 15H7z" />}
        {[8, -0.8, -9.6, -18.4].map((y, i) => (
          <At key={y} x={i % 2 ? -16.2 : -18.3} y={y}>
            <M k="drop" at={0.1 + i * 0.34} t={0.5} o="50% 100%">
              <Sheep cross={i === 3} />
            </M>
          </At>
        ))}
        <At x={17} y={g >= 3 ? 10.3 : 14.8}>
          <M k="drop" at={1.85} t={0.5} o="50% 100%">
            <Brick glad={g >= 3} />
          </M>
        </At>
      </M>
      <C f="#ffe583" y={19} r={3} s="#7a4a00" />
    </>
  ),
});

/** They shake on it. Nobody asked the sheep. */
export const letsMakeADeal: DrawScene = ({ g, uid }) => ({
  horizon: -6,
  inside: (
    <>
      <Land f="#8fc46a" y={-2} />
      <At x={-28} y={0}>
        <House roof="#c2412a" lit={g === 4} />
      </At>
      <At x={27} y={-1}>
        <House roof="#2f62d8" lit={g === 4} />
      </At>
      <Land f="#d9bd84" y={14} dip={4} />
      {g >= 3 && (
        <>
          <L c="#1f2a33" w={0.9} d="M-40 -24Q0 -8 40 -24" />
          {[-28, -14, 0, 14, 28].map((x, i) => (
            <P
              key={x}
              f={['#e2502b', '#fbc02a', '#4a7cf0'][i % 3] ?? ''}
              d={`M${x - 3.5} ${-16 - Math.abs(x) * 0.12}h7l-3.5 7z`}
            />
          ))}
        </>
      )}
    </>
  ),
  lights: g === 4 ? <Glow x={0} y={2} r={30} uid={uid} /> : undefined,
  over: (
    <>
      {g >= 2 && (
        <At x={37} y={30} s={0.95}>
          <Brick />
        </At>
      )}
      {g >= 3 && (
        <At x={-37} y={31} s={0.9}>
          <Logs />
        </At>
      )}
      {g === 4 && (
        <>
          <At x={37} y={19} s={0.85}>
            <Ore />
          </At>
          <At x={-38} y={20} s={0.7}>
            <Sheaf />
          </At>
        </>
      )}
      <M k="sail" t={0.7} x={-40}>
        <At x={-19} y={27} s={1.25}>
          <Pawn c={RED} mood="grin" />
        </At>
      </M>
      <M k="sail" t={0.7} x={40}>
        <At x={19} y={27} s={1.25} flip>
          <Pawn c={BLUE} mood="grin" />
        </At>
      </M>
      <M k="hop" at={0.8} t={0.6}>
        <L c={RED.s} w={6.6} d="M-15 13Q-8 15 -1 11" />
        <L c={BLUE.s} w={6.6} d="M15 13Q8 15 1 11" />
        <L c={RED.f} w={4.4} d="M-15 13Q-8 15 -1 11" />
        <L c={BLUE.f} w={4.4} d="M15 13Q8 15 1 11" />
        <P f="#ff9a78" s={RED.s} w={1.1} d="M-5 9Q-3 4 2 6L5 9Q4 15 -1 15Q-5 14 -5 9z" />
        <L c={RED.s} d="M0 14.5L3.5 10.5M-2.5 14L1 9.5" />
        <L c="#fbc02a" w={1.8} d="M0 0V-6M-7 1L-10 -4M7 1L10 -4" />
      </M>
      <At x={-1} y={27.5} s={1.25}>
        <M k="drop" at={1.2} t={0.5} o="50% 100%">
          <Sheep cross />
        </M>
      </At>
    </>
  ),
});

/** Three for one, two for one, one for one. The gull only wants to know where the fish is. */
export const noTakers: DrawScene = ({ g }) => ({
  horizon: -8,
  inside: (
    <>
      <Land f="#d9bd84" y={-2} />
      <Tree x={-36} y={2} s={0.8} />
      <Land f="#c7a566" y={22} dip={4} />
    </>
  ),
  over: (
    <>
      <L c="#4a2a10" w={4.4} d="M-28 34V-22M28 34V-22" />
      <L c="#b5713a" w={2.4} d="M-28 34V-22M28 34V-22" />
      <P f="#6b4a2a" s="none" o={0.35} d="M-27 -20H27V16H-27z" />
      {g >= 2 && (
        <L
          c="#fffaf0"
          w={0.8}
          o={0.9}
          d="M27 -14Q18 -12 14 -20M27 -8Q14 -6 8 -20M27 -19L10 -8M27 -19L17 -3M27 -19L5 -15"
        />
      )}
      <At x={-9} y={20} s={1.25}>
        <Pawn c={LEAF} mood={g === 3 ? 'asleep' : 'sad'} />
      </At>
      {g === 3 && <Zzz x={-4} y={-6} s={0.75} c="#fffaf0" />}
      <At x={14} y={-4} s={0.95}>
        <Sign text={g === 1 ? '3:1' : g === 2 ? '2:1' : '1:1'} />
      </At>
      <P f="#b5713a" s="#4a2a10" w={1.3} d="M-33 12H33V18H-33z" />
      <P f="#8c5522" s="#4a2a10" w={1.2} d="M-30 18H30V35H-30z" />
      <L c="#5b3a18" d="M-15 18V35M0 18V35M15 18V35" />
      <L c={LEAF.s} w={5} d="M-20 13Q-17 9 -13 11M3 13Q-1 9 -5 11" />
      <L c={LEAF.f} w={3} d="M-20 13Q-17 9 -13 11M3 13Q-1 9 -5 11" />
      <At x={23} y={12.5} s={0.62}>
        <Brick />
      </At>
      <M k="drop" at={0.1} t={0.5} o="50% 0">
        {[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => (
          <path
            key={i}
            d={`M${i * 10 - 5} -37L${i * 12 - 6} -20a6 5.5 0 0 0 12 0L${i * 10 + 5} -37z`}
            fill={Math.floor(i) % 2 ? '#c2412a' : '#fffaf0'}
            stroke="#5c1706"
            strokeWidth=".9"
          />
        ))}
      </M>
      <At x={-13} y={-43.5}>
        <M k="sail" at={0.6} t={0.9} x={40} y={-26}>
          <Gull x={0} y={0} />
        </M>
      </At>
      {g >= 2 && (
        <M k="roll" at={0.9} t={1.2} x={60} r={400}>
          <C f="#c99a4a" x={-33} y={31} r={7.5} s="#7a5418" />
          <L
            c="#7a5418"
            w={1.1}
            d="M-39 29Q-33 24 -28 32Q-33 37 -37 32Q-35 27 -30 29M-38 34Q-33 31 -28 27"
          />
        </M>
      )}
      {g === 3 && (
        <P
          f="#6fb53a"
          s="#2f6b1c"
          d="M24 36Q22 27 26 23Q27 29 28 30Q30 24 34 22Q33 30 35 30Q38 28 39 30Q36 36 34 36z"
        />
      )}
    </>
  ),
});
