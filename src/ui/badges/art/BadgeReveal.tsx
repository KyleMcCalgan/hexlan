import type { BadgeId, Grade } from '@/badges';
import type { Flyer } from '@/stores';
import { PlayedBadge } from './BadgeArt';
import { SMALL, SmallBadge } from './SmallBadge';

export interface BadgeRevealProps {
  id: BadgeId;
  grade: Grade;
  count: number;
  size: number;
  label: string | null;
  /** Milliseconds before it drops in. */
  delay?: number | undefined;
  /** Who flew it, for the badge of the hidden game: the sheep if nobody says. */
  flyer?: Flyer | undefined;
}

/** The quiet way to get a badge: it drops onto the panel, settles, and tells its story once. */
export function BadgeReveal({ id, grade, count, size, label, delay = 0, flyer }: BadgeRevealProps) {
  const start = delay / 1000;
  return (
    <span className="ba-reveal" style={{ ['--d' as string]: `${start}s` }}>
      {size <= SMALL ? (
        <SmallBadge id={id} grade={grade} size={size} label={label} flyer={flyer} />
      ) : (
        <PlayedBadge
          id={id}
          grade={grade}
          count={count}
          size={size}
          label={label}
          flyer={flyer}
          bare
          story={start + 0.35}
        />
      )}
    </span>
  );
}
