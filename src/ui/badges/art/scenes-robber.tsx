import { Land } from './land';
import { BLUE, BanditHead, Card, Face, House, Pawn, RED, SAND, Zzz, goods } from './parts';
import { upTo } from './geometry';
import { At, C, Glow, L, Loop, M, P } from './prims';
import type { DrawScene } from './types';

const CLOAK = { f: '#5b4a8a', s: '#231a40', w: 1.2 };

/** Down a rope, past two sleepers, into their cards. */
export const lightFingers: DrawScene = ({ g, uid }) => ({
  horizon: 10,
  inside: (
    <>
      <rect x="-50" y="-55" width="100" height="85" fill="#c99a62" />
      <L
        c="#a87a45"
        w={1.2}
        d="M-50 -30H50M-50 -12H50M-50 6H50M-24 -30V-12M22 -30V-12M-10 -12V6M34 -12V6M-34 6V24M8 6V24"
      />
      <rect
        x="-31"
        y="-20"
        width="15"
        height="17"
        rx="1.5"
        fill={`url(#${uid}sky)`}
        stroke="#6b3d17"
        strokeWidth="2"
      />
      <L c="#6b3d17" w={1.4} d="M-23.5 -20V-3M-31 -11.5H-16" />
      <P f="#8c5522" s="#4a2a10" d="M-50 28H50V60H-50z" />
    </>
  ),
  lights: g === 4 ? <Glow x={-23} y={-11} r={16} uid={uid} /> : undefined,
  over: (
    <>
      <M k="peep" at={0.2} t={0.8} y={-60}>
        <Loop k="sway" origin="0px -48px">
          <L c="#6b3d17" w={2.4} d="M0 -48V-22" />
          <L c="#e7cf9c" w={1.2} d="M0 -48V-22" dash="2 1.5" />
          <P {...CLOAK} d="M-4 -29H4L8 -25C14 -14 13 -4 9 2H-9C-13 -4 -14 -14 -8 -25z" />
          <L c="#231a40" w={5} d="M-9 -8C-20 -6 -22 4 -19 12M9 -8C20 -6 22 4 19 12" />
          <L c="#6d5aa3" w={3} d="M-9 -8C-20 -6 -22 4 -19 12M9 -8C20 -6 22 4 19 12" />
          <L c="#fbc02a" w={2} d="M-9 -20H9" />
          <At y={-5} r={180}>
            <BanditHead />
          </At>
          {(
            [
              [-24, 9, -24],
              [24, 9, 24],
              [-31, 13, -52],
              [31, 13, 52],
            ] as const
          )
            .slice(0, g)
            .map(([x, y, r], i) => (
              <At key={x} x={x} y={y} s={1.5} r={r}>
                <M k="fly" at={1 + i * 0.14} y={16} x={0} r={r * 3}>
                  <Card f={goods(i)} />
                </M>
              </At>
            ))}
          <C f="#8b78c4" x={-19} y={12} r={3} s="#231a40" />
          <C f="#8b78c4" x={19} y={12} r={3} s="#231a40" />
        </Loop>
      </M>
      <At x={-26} y={36} s={0.8} r={-8}>
        <Pawn c={RED} mood="asleep" />
      </At>
      <At x={26} y={36} s={0.8} r={8}>
        <Pawn c={BLUE} mood="asleep" />
      </At>
      <Zzz x={33} y={8} s={0.8} c="#fffaf0" />
    </>
  ),
});

/** On your tile, in a deckchair, with no plans. */
export const robbersFavourite: DrawScene = ({ g, uid }) => ({
  horizon: -6,
  inside: (
    <>
      <Land f="#e6c25a" y={0} />
      <L c="#b98a22" w={1.4} d="M-36 6l2 -6M-28 11l2 -6M30 5l2 -6M36 13l2 -6M24 10l2 -6" />
      {g >= 2 && (
        <At x={28} y={-1} s={0.75}>
          <House roof="#c2412a" lit={g === 4} />
        </At>
      )}
      <Land f="#d9ae45" y={22} dip={4} />
      {g === 4 && <L c="#1f2a33" w={0.9} d="M-40 -20Q-24 -10 -8 -24M-2 -26Q16 -12 40 -20" />}
    </>
  ),
  lights:
    g === 4 ? (
      <>
        {[
          [-31, -15.5],
          [-20, -16],
          [12, -19],
          [24, -16.5],
          [33, -18],
        ].map(([x = 0, y = 0]) => (
          <g key={x}>
            <Glow x={x} y={y + 2} r={7} uid={uid} />
            <C f="#ffe27a" x={x} y={y + 2} r={1.7} />
          </g>
        ))}
      </>
    ) : undefined,
  over: (
    <>
      <M k="drop" at={0.1} t={0.6} o="50% 100%">
        <L c="#5b3a18" w={2.6} d="M-24 32L-17 -28" />
        <P
          f="#e2502b"
          s="#5c1706"
          w={1.1}
          d="M-45 -17C-42 -36 -26 -42 -14 -38C0 -36 10 -25 10 -11z"
        />
        <path
          d="M-34 -15.8C-31 -31 -24 -39 -17.5 -38.6C-19 -30 -20 -23 -21 -14.5zM-8 -13C-7 -24 -10 -33 -14 -38C-5 -36 1 -24 1.5 -12z"
          fill="#fffaf0"
        />
        <C f="#fbc02a" x={-16.6} y={-39.5} r={2} s="#7a4a00" />
      </M>
      <L c="#4a2a10" w={3} d="M-22 6L16 33M20 9L-14 33" />
      <L c="#b5713a" w={1.6} d="M-22 6L16 33M20 9L-14 33" />
      <M k="peep" at={0.6} t={0.5} y={-40}>
        <P
          f="#2f9fb0"
          s="#0e4b56"
          w={1.1}
          d="M-24 4C-18 18 -6 25 24 14L25 19C-6 33 -24 22 -28 7z"
        />
        <P {...CLOAK} d="M-16 8C-14 -6 0 -6 6 4L20 8L21 15C4 22 -10 21 -16 8z" />
        <L c="#231a40" w={5} d="M18 11L30 9" />
        <L c="#fffaf0" w={3.2} d="M18 11L30 9" />
        <L c="#e2502b" w={3.2} d="M22 10.3l.1 0M27 9.5l.1 0" />
        <P f="#7a4a22" s="#231a40" d="M29 12L28 1Q34 -1 34 4L34 11z" />
        <At x={-12} y={7} s={0.82} r={-16}>
          <BanditHead mood="calm" />
        </At>
      </M>
      {g >= 2 && (
        <M k="pop" at={1.2} o="50% 100%">
          <At x={32} y={30}>
            <P f="#8c5522" s="#4a2a10" d="M-7 -4H7V-1H-7zM-5 -1H-3V6H-5zM3 -1H5V6H3z" />
            <P f="#ffb52e" s="#7a4a00" d="M-3.5 -14H4L3 -4H-2.5z" />
            <L c="#e2502b" w={1.3} d="M1 -10L5 -20" />
            <P f="#d0409a" s="#5e1744" w={0.8} d="M-6 -14.5Q-3 -20.5 3 -16.5z" />
          </At>
        </M>
      )}
      {g >= 3 && (
        <At x={-35} y={30} r={-8}>
          <circle r="7.5" fill="none" stroke="#5e1744" strokeWidth="6.4" />
          <circle r="7.5" fill="none" stroke="#f58ac8" strokeWidth="4.6" />
          <circle
            r="7.5"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="4.6"
            strokeDasharray="5.9 5.9"
          />
        </At>
      )}
    </>
  ),
});

const SPILT = [
  [-9, -7, -24, 0],
  [10, -8, 22, 1],
  [-17, 34, -62, 2],
  [27, 28, 40, 4],
  [-14, 3, -40, 3],
  [16, 2, 48, 2],
  [-31, 13, 24, 0],
  [32, 9, -20, 1],
] as const;

/** Nobody spent them, so the bin got them, and somebody found the bin. */
export const shouldHaveSpentIt: DrawScene = ({ g }) => ({
  horizon: -4,
  inside: (
    <>
      <Land f="#7ab558" y={2} />
      <At x={-25} y={4} s={1.3}>
        <House roof="#c2412a" lit={g === 4} />
      </At>
      <At x={24} y={2} s={1.3}>
        <House roof="#2f62d8" lit={g === 4} />
      </At>
      <Land f="#cdb68a" y={20} dip={3} />
    </>
  ),
  over: (
    <>
      {SPILT.slice(0, 2 + g * 1.5).map(([x, y, r, c], i) => (
        <At key={x} x={x} y={y} r={r} s={1.35}>
          <M k="fly" at={0.7 + i * 0.09} x={-x * 0.6} y={10 - y} r={r * 5}>
            <Card f={goods(c)} />
          </M>
        </At>
      ))}
      <M k="peep" at={0.2} t={0.5} y={34}>
        <Loop k="bob">
          <P f="#9aa3ab" s="#28303a" w={1.2} d="M-16 -12L-17 -30L-4 -22zM16 -12L17 -30L4 -22z" />
          <P
            f="#e9b7b0"
            s="none"
            d="M-13.5 -18L-14.5 -25.5L-8 -21.5zM13.5 -18L14.5 -25.5L8 -21.5z"
          />
          <P
            f="#9aa3ab"
            s="#28303a"
            w={1.2}
            d="M-17 -8C-17 -20 -8 -24 0 -24S17 -20 17 -8C17 0 8 6 0 6S-17 0 -17 -8z"
          />
          <P f="#fffaf0" s="none" d="M-15 -13Q-8 -19 0 -13Q8 -19 15 -13Q15 3 0 5Q-15 3 -15 -13z" />
          <P
            f="#2f3a44"
            s="none"
            d="M-16 -7Q-12 -15 -5 -13Q-1 -9 -4 -5Q-10 -2 -16 -7zM16 -7Q12 -15 5 -13Q1 -9 4 -5Q10 -2 16 -7z"
          />
          <C f="#fff" x={-7} y={-9} r={2.5} />
          <C f="#fff" x={7} y={-9} r={2.5} />
          <C f="#12181d" x={-6.4} y={-8.7} r={1.4} />
          <C f="#12181d" x={7.6} y={-8.7} r={1.4} />
          <C f="#12181d" y={-3.6} r={2.4} ry={1.7} />
          <At x={2} y={3.5} r={82} s={1.35}>
            <Card f="#e6c96a" />
          </At>
        </Loop>
      </M>
      <P f="#8b949d" s="#28303a" w={1.3} d="M-17 8H17L14 36H-14z" />
      <P f="#6a747d" s="none" d="M6 9H16.3L13.4 35.4H5z" />
      <L c="#525b64" w={1.4} d="M-9 11L-8 34M0 11V34M9 11L8 34" />
      <P f="#b3bbc3" s="#28303a" w={1.2} d="M-19 5H19V10H-19z" />
      <At x={-29} y={25} r={14}>
        <C f="#8b949d" r={8} ry={12.5} s="#28303a" w={1.2} />
        <C f="#b3bbc3" x={-1.6} r={6.4} ry={10.8} s="#5a6771" />
        <L c="#28303a" w={2.2} d="M-2.500 -4Q-6 0 -2.500 4" />
      </At>
    </>
  ),
});

/** The war can wait until the feet have been seen to. */
export const atEaseGeneral: DrawScene = ({ g, uid }) => ({
  horizon: -6,
  inside: (
    <>
      <Land f="#8fc46a" y={0} />
      <P f="#fdf0da" s="#7d6a43" d="M-46 6L-30 -20L-13 6z" />
      <P f="#e2502b" s="#5c1706" d="M-37.5 -8L-30 -20L-22 -8L-26 6H-34z" />
      <L c="#6b3d17" w={1.4} d="M-30 -20V-28" />
      <P f="#fbc02a" s="#7a4a00" d="M-30 -28L-21 -25.5L-30 -23z" />
      <Land f="#6fae4c" y={17} dip={5} />
    </>
  ),
  lights: g === 4 ? <Glow x={-29} y={0} r={15} uid={uid} /> : undefined,
  over: (
    <>
      <At x={30} y={33}>
        <L c="#3c4249" w={3.6} d="M0 0V-32" />
        <L c="#d3d9de" w={2} d="M0 0V-32" />
        <L c="#7a4a00" w={3.4} d="M-6 -33H6" />
        <L c="#fbc02a" w={1.8} d="M-6 -33H6" />
        <L c="#6b3d17" w={3} d="M0 -34V-39" />
        <P f="#fffaf0" s="#5a6771" d="M-5.5 -32H-.5V-24Q-1 -20 -8 -20Q-11 -23 -7 -25H-5.5z" />
        <L c="#e2502b" w={1.4} d="M-5.3 -30H-.8" />
      </At>
      <M k="rock" at={0.2} t={1.2} o="50% 100%">
        <P f="#8c5522" s="#4a2a10" w={1.2} d="M-14 8H14L12 28H-12z" />
        <L c="#231d1a" w={5.6} d="M-6 14V24M6 14V24" />
        <L c="#f2cfa6" w={3.8} d="M-6 14V24M6 14V24" />
        <L c="#3c4249" w={6.6} d="M-12 -1Q-21 5 -14 12M12 -1Q21 5 14 12" />
        <L c="#b3bbc3" w={4.4} d="M-12 -1Q-21 5 -14 12M12 -1Q21 5 14 12" />
        <P
          f="#a4adb5"
          s="#3c4249"
          w={1.3}
          d="M-13 -5H13C15 6 14 14 10 17H-10C-14 14 -15 6 -13 -5z"
        />
        <P f="#7f8892" s="none" d="M5 -4.5H12.5C14 6 13 13 9.5 16.5H4z" />
        {upTo(g).map((i) => (
          <At key={i} x={(i - (g - 1) / 2) * 6} y={4}>
            <P f={i % 2 ? '#2f62d8' : '#c2412a'} s="none" d="M-1.8 -4.5H1.8V0H-1.8z" />
            <C f="#fbc02a" y={2} r={2.5} s="#7a4a00" />
          </At>
        ))}
        <M k="tilt" at={0.4} t={1.8} o="50% 100%">
          <P f="#e2502b" s="#5c1706" w={1.1} d="M0 -34C2 -47 20 -46 21 -31C16 -37 8 -36 3 -31z" />
          <P
            f="#c3cad1"
            s="#3c4249"
            w={1.3}
            d="M-14 -6C-16 -27 -8 -35 0 -35S16 -27 14 -6Q0 0 -14 -6z"
          />
          <P f="#8b949d" s="none" d="M7 -32C14 -28 14.5 -16 13 -6L8 -4.5C11 -14 11 -24 7 -32z" />
          <P f={SAND.f} s="#3c4249" d="M-9.5 -20Q0 -24 9.5 -20Q10 -7 0 -5Q-10 -7 -9.5 -20z" />
          <Face mood="asleep" y={-13} s={1.35} />
          <P
            f="#a4adb5"
            s="#3c4249"
            w={1.1}
            d="M-13 -19Q0 -30 13 -19L11.5 -16.5Q0 -24 -11.5 -16.5z"
          />
        </M>
      </M>
      <Zzz x={-22} y={-22} s={1.05} c={g === 4 ? '#fffaf0' : '#1f2a33'} />
      <P f="#b5713a" s="#4a2a10" w={1.3} d="M-22 22H22L18 37H-18z" />
      <L c="#fbc02a" w={2} d="M-20.5 30Q0 33 20.5 30" />
      <P f="#8fd0ee" s="#2b5f8a" d="M-22 22Q0 17 22 22Q0 27 -22 22z" />
      {[
        [-14, 20, 4],
        [-8, 18, 3],
        [13, 20, 4.4],
        [7, 22, 3],
        [0, 21, 2.6],
        [-19, 23, 2.6],
      ].map(([x = 0, y = 0, r = 0]) => (
        <C key={x} f="#fffffff0" x={x} y={y} r={r} s="#8fb8d0" w={0.7} />
      ))}
      {[-14, 14].map((x) => (
        <At key={x} x={x} y={24} r={x * 1.6} s={1.2}>
          <M k="look" at={1.2} t={1.2}>
            <P f="#f2cfa6" s="#6b4415" w={1.1} d="M-4.5 6V-3Q-4 -7 0 -7T4.5 -3V6z" />
            {[-3.6, -1.2, 1.2, 3.6].map((toe) => (
              <C
                key={toe}
                f="#f2cfa6"
                x={toe}
                y={-7.5 + Math.abs(toe) * 0.4}
                r={1.7}
                s="#6b4415"
                w={0.8}
              />
            ))}
          </M>
        </At>
      ))}
    </>
  ),
});
