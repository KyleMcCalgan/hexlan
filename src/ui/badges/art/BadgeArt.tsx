import type { CSSProperties } from 'react';
import type { Grade } from '@/badges';
import type { Flyer } from '@/stores';
import type { SeenId } from '../hidden';
import { SMALL, SmallBadge } from './SmallBadge';
import { Defs, Halo, Tile } from './Tile';
import { sceneOf } from './scenes';
import { Roads, Token } from './token';
import { usePause } from './use-pause';
import { useUid } from './use-uid';

export interface BadgeArtProps {
  id: SeenId;
  grade: Grade;
  /** How often it was earned. Without it the token has only the dots of the grade. */
  count?: number | undefined;
  /** Width in px. From 56 down a simpler drawing takes over, which never moves. */
  size: number;
  /** The accessible name; null when the text next to it says it all. */
  label: string | null;
  /** No motion at all. */
  still?: boolean | undefined;
  /** Without the roads and houses round it, which stand up to a seventh of the size outside the picture. */
  bare?: boolean | undefined;
  /** Who flew it, for the badge of the hidden game: the sheep if nobody says. */
  flyer?: Flyer | undefined;
}

/** From this width on the picture plays its little story once when it appears. */
const STORY = 140;

export const named = (label: string | null) =>
  label === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };

interface PlayedProps extends BadgeArtProps {
  /** Seconds before the story starts; null for no story. */
  story: number | null;
}

/** The full picture, with a say in when its story is told: for the reveals of this folder. */
export function PlayedBadge(props: PlayedProps) {
  const { id, grade, count, size, label, still = false, bare = false, story, flyer } = props;
  const uid = useUid();
  const pause = usePause(!still);
  const scene = sceneOf(id)({ g: grade, uid, flyer });
  const moves = still ? '' : story === null ? ' ba-live' : ' ba-live ba-story';
  return (
    <svg
      ref={pause}
      viewBox="-64 -66 128 134"
      width={size}
      height={(size * 134) / 128}
      className={`ba${moves}`}
      style={story === null ? undefined : ({ '--s': `${story}s` } as CSSProperties)}
      {...named(label)}
    >
      <Defs g={grade} uid={uid} />
      {grade === 4 && <Halo uid={uid} />}
      {!bare && count !== undefined && <Roads count={count} />}
      <Tile g={grade} uid={uid} scene={scene}>
        <Token g={grade} count={count} />
      </Tile>
    </svg>
  );
}

/** A badge somebody has. */
export function BadgeArt(props: BadgeArtProps) {
  const { id, grade, size, label, flyer } = props;
  if (size <= SMALL)
    return <SmallBadge id={id} grade={grade} size={size} label={label} flyer={flyer} />;
  return <PlayedBadge {...props} story={size >= STORY ? 0.2 : null} />;
}
