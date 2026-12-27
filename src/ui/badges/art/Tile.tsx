import type { ReactNode } from 'react';
import type { Grade } from '@/badges';
import { EDGE, Frame } from './frames';
import { hexPath } from './geometry';
import { LIGHT, Sky } from './sky';
import type { Scene } from './types';

const WINDOW = hexPath(43.5);
const RING = `${hexPath(56)}${hexPath(42.5)}`;
const TOP = hexPath(55);
const FOOT = hexPath(55, 6);

/** The colours of the hour, one set for each picture on the page. */
export function Defs({ g, uid }: { g: Grade; uid: string }) {
  const light = LIGHT[g];
  return (
    <defs>
      <linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={light.sky[0]} />
        <stop offset="1" stopColor={light.sky[1]} />
      </linearGradient>
      <linearGradient id={`${uid}sea`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={light.sea[0]} />
        <stop offset=".7" stopColor={light.sea[1]} />
      </linearGradient>
      <radialGradient id={`${uid}glow`}>
        <stop stopColor="#ffe27a" stopOpacity=".95" />
        <stop offset=".35" stopColor="#ffb52e" stopOpacity=".45" />
        <stop offset="1" stopColor="#ffb52e" stopOpacity="0" />
      </radialGradient>
      <clipPath id={`${uid}win`}>
        <path d={WINDOW} />
      </clipPath>
      <clipPath id={`${uid}ring`}>
        <path clipRule="evenodd" d={RING} />
      </clipPath>
    </defs>
  );
}

/** What is seen through the frame. */
export function Picture({ g, uid, scene }: { g: Grade; uid: string; scene: Scene }) {
  const { tint } = LIGHT[g];
  return (
    <g clipPath={`url(#${uid}win)`}>
      <Sky g={g} horizon={scene.horizon} uid={uid} />
      {scene.inside}
      {tint !== null && <rect x="-50" y="-55" width="100" height="115" fill={tint} />}
      {scene.lights}
    </g>
  );
}

/** One tile, framed. `children` stand in front: the token. */
export function Tile({
  g,
  uid,
  scene,
  children,
}: {
  g: Grade;
  uid: string;
  scene: Scene;
  children?: ReactNode;
}) {
  return (
    <>
      <path d={FOOT} fill={EDGE[g]} />
      <path d={TOP} fill={EDGE[g]} />
      <Picture g={g} uid={uid} scene={scene} />
      <Frame g={g} uid={uid} />
      {scene.over}
      {children}
    </>
  );
}

const RAYS = [0, 1, 2, 3, 4, 5]
  .map((i) => {
    const a = (i * Math.PI) / 3;
    const at = (b: number) => `${(Math.cos(b) * 78).toFixed(1)} ${(Math.sin(b) * 78).toFixed(1)}`;
    return `M0 0L${at(a)}L${at(a + 0.3)}z`;
  })
  .join('');

/** The slow rays behind a Starlight. */
export function Halo({ uid }: { uid: string }) {
  return (
    <>
      <radialGradient id={`${uid}halo`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="78">
        <stop offset=".5" stopColor="#ffd45c" stopOpacity=".75" />
        <stop offset="1" stopColor="#ffd45c" stopOpacity="0" />
      </radialGradient>
      <path className="ba-loop ba-rays" d={RAYS} fill={`url(#${uid}halo)`} />
    </>
  );
}
