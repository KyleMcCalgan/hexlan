import type { BadgeId, Grade } from '@/badges';
import { named } from './BadgeArt';
import { Defs, Picture } from './Tile';
import { hexPath } from './geometry';
import { C, L, P } from './prims';
import { SCENES } from './scenes';
import { SEVEN_AND_SHADOW } from './scenes-flight';
import type { Scene } from './types';
import { useUid } from './use-uid';

export interface UnknownBadgeProps {
  id: BadgeId;
  size: number;
  /** Shows only a mark or a hint, nothing of the badge. */
  secret?: boolean | undefined;
  label: string | null;
}

/** The scene as it is at the second grade: enough to be curious about. */
const SEEN: Grade = 2;

/** Here be something. */
const MYSTERY: Scene = {
  horizon: 60,
  inside: (
    <>
      <rect x="-50" y="-55" width="100" height="115" fill="#d8d8d8" />
      <L c="#9a9a9a" w={1} d="M-40 -24H40M-40 0H40M-40 24H40M-24 -44V44M0 -44V44M24 -44V44" />
      <P f="#8a8a8a" s="#444" w={1.2} d="M-36 25q3 -13 9 -13t8 13zM19 25q3 -13 9 -13t8 13z" />
      <L c="#5a5a5a" w={1.4} d="M-38 29q4 -3 8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0" />
    </>
  ),
  over: (
    <>
      <L c="#e8e8e8" w={15} d="M-12 -13C-12 -28 13 -29 13 -13C13 -3 0 -3 0 9" />
      <L c="#333" w={8} d="M-12 -13C-12 -28 13 -29 13 -13C13 -3 0 -3 0 9" />
      <C f="#333" y={21} r={5} s="#e8e8e8" w={3} />
    </>
  ),
};

/** What a secret shows instead of its scene; one without a hint has the mark. */
const HINTS: Partial<Record<BadgeId, Scene>> = { 'when-sheep-fly': SEVEN_AND_SHADOW };

/** Not earned yet: the tile as an old, faded chart has it. */
export function UnknownBadge({ id, size, secret = false, label }: UnknownBadgeProps) {
  const uid = useUid();
  const scene = secret ? (HINTS[id] ?? MYSTERY) : SCENES[id]({ g: SEEN, uid });
  return (
    <svg
      viewBox="-64 -66 128 134"
      width={size}
      height={(size * 134) / 128}
      className="ba"
      {...named(label)}
    >
      <Defs g={SEEN} uid={uid} />
      <path d={hexPath(54)} fill="#e6d8b4" />
      <g className="ba-chart">
        <Picture g={SEEN} uid={uid} scene={scene} />
        {scene.over}
      </g>
      <path d={hexPath(43.5)} fill="none" stroke="#8a7a55" strokeWidth="1.2" />
      <path
        d={hexPath(54)}
        fill="none"
        stroke="#8a7a55"
        strokeWidth="1.8"
        strokeDasharray="6 4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
