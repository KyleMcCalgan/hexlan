import type { ReactNode } from 'react';
import type { Flyer } from '@/stores';
import {
  DECO,
  cape,
  cardWing,
  cloud,
  gull,
  gullWing,
  robber,
  sheep,
  slab,
  type Terrain,
} from '../../flight/sprites';
import { hexPath } from './geometry';
import { Waves } from './land';
import { At, C, L, Loop, M, P } from './prims';
import type { DrawScene, Scene } from './types';

// The badge of the hidden game (D-123): the fliers of the game itself, and what is shown to those who may not know.

/** A drawing of the game, which is text. */
const Sprite = ({ svg }: { svg: string }) => <g dangerouslySetInnerHTML={{ __html: svg }} />;

const FLIERS: Readonly<Record<Flyer, ReactNode>> = {
  sheep: (
    <>
      <At x={-1} y={-6} r={34} s={0.92}>
        <Sprite svg={cardWing} />
      </At>
      <P f="#e2502b" s="#5c1706" w={1.3} d="M12 5Q-4 6 -14 0T-34 3L-33 9T-14 7T12 11z" />
      <Sprite svg={sheep()} />
      <At x={-3} y={-4} r={-20}>
        <Loop k="sway">
          <Sprite svg={cardWing} />
        </Loop>
      </At>
    </>
  ),
  gull: (
    <At s={0.94}>
      <At x={-1} y={2}>
        <Sprite svg={gull()} />
      </At>
      <At x={-2} y={-2}>
        <Loop k="sway">
          <Sprite svg={gullWing} />
        </Loop>
      </At>
    </At>
  ),
  robber: (
    <At x={-1} s={0.96}>
      <At x={8}>
        <Loop k="sway">
          <Sprite svg={cape} />
        </Loop>
      </At>
      <Sprite svg={robber()} />
    </At>
  ),
};

/** Tiles on top of each other, the lowest first. */
function Stack({ x, y, of }: { x: number; y: number; of: readonly Terrain[] }) {
  const top = of.at(-1);
  return (
    <At x={x} y={y} s={0.52}>
      {of.map((terrain, i) => (
        <At key={terrain} y={(of.length - 1 - i) * 21}>
          <Sprite svg={slab(terrain)} />
        </At>
      ))}
      {top === undefined ? null : <Sprite svg={DECO[top]} />}
    </At>
  );
}

/** Between two columns of the island, whoever flew the best run. */
export const whenSheepFly: DrawScene = ({ g, flyer = 'sheep' }) => ({
  horizon: 14,
  inside: (
    <>
      <Waves y={24} />
      <Stack x={-31} y={11} of={['brick', 'grain', 'lumber']} />
      <Stack x={33} y={21} of={['ore', 'brick', 'wool']} />
      <L c="#fff" w={1.8} o={0.85} dash="0.1 4.2" d="M-44 -4Q-36 -26 -27 -8" />
    </>
  ),
  over: (
    <At x={3} y={g > 2 ? -13 : -9} r={g > 2 ? -12 : -5} s={0.98}>
      <M k="sail" at={0.1} t={1.1} x={-46} y={16}>
        <Loop k="bob">{FLIERS[flyer]}</Loop>
      </M>
    </At>
  ),
});

/** The same for the smallest size. */
export const flierGlyph = (flyer: Flyer = 'sheep'): ReactNode => (
  <At x={1} y={-4} s={1.12}>
    {FLIERS[flyer]}
  </At>
);

function Question() {
  const hook = 'M-12 -13C-12 -28 13 -29 13 -13C13 -3 0 -3 0 9';
  return (
    <>
      <L c="#07343a" w={17} d={hook} />
      <C f="#07343a" y={23} r={8.4} />
      <L c="#ffe583" w={9} d={hook} />
      <C f="#ffe583" y={23} r={5} />
    </>
  );
}

const ALL = { x: -50, y: -55, width: 100, height: 115 };

/** What the others see: the frame it was earned in, and fog where the picture would be. */
export const theSecret: DrawScene = () => ({
  horizon: 60,
  inside: (
    <>
      <rect {...ALL} fill="#14716f" />
      <At x={-52} y={-26} s={0.72}>
        <Sprite svg={cloud} />
      </At>
      <At x={-6} y={-44} s={0.7}>
        <Sprite svg={cloud} />
      </At>
      <At x={-22} y={8} s={0.8}>
        <Sprite svg={cloud} />
      </At>
      <rect {...ALL} fill="#0e5557" opacity=".72" />
    </>
  ),
  over: <Question />,
});
export const SECRET_GLYPH: ReactNode = (
  <>
    <path d={hexPath(45)} fill="#0e5557" />
    <At s={1.05}>
      <Question />
    </At>
  </>
);

/** All in one colour, by the text itself: Safari has no filters inside a picture. */
const shadow = (svg: string) => svg.replace(/(fill|stroke)="#\w+"/g, '$1="#000"');

const PIPS = {
  3: [-1, -1, 0, 0, 1, 1],
  4: [-1, -1, 1, -1, -1, 1, 1, 1],
} as const;
function Die({ n }: { n: 3 | 4 }) {
  const at = PIPS[n];
  return (
    <>
      <rect x="-19" y="-17" width="38" height="38" rx="9" fill="#999" />
      <rect
        x="-19"
        y="-20"
        width="38"
        height="38"
        rx="9"
        fill="#fff"
        stroke="#444"
        strokeWidth="1.6"
      />
      {at.map((x, i) =>
        i % 2 === 1 ? null : (
          <C key={i} f="#222" x={x * 10} y={(at[i + 1] ?? 0) * 10 - 1} r={4.2} />
        ),
      )}
    </>
  );
}

/** Before it is earned, the hint on the old chart: two dice that make a seven, and somebody's shadow above them. */
export const SEVEN_AND_SHADOW: Scene = {
  horizon: 24,
  inside: (
    <>
      <g opacity=".6">
        <At x={-2} y={-10} s={1.35}>
          <At x={6}>
            <Sprite svg={shadow(cape)} />
          </At>
          <Sprite svg={shadow(robber())} />
        </At>
      </g>
      <At x={-14} y={25} r={-12} s={0.5}>
        <Die n={3} />
      </At>
      <At x={12} y={26} r={9} s={0.5}>
        <Die n={4} />
      </At>
    </>
  ),
};
