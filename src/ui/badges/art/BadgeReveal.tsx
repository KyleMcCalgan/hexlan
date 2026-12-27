import type { BadgeId, Grade } from '@/badges';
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
}

/** The quiet way to get a badge: it drops onto the panel, settles, and tells its story once. */
export function BadgeReveal({ id, grade, count, size, label, delay = 0 }: BadgeRevealProps) {
  const start = delay / 1000;
  return (
    <span className="ba-reveal" style={{ ['--d' as string]: `${start}s` }}>
      {size <= SMALL ? (
        <SmallBadge id={id} grade={grade} size={size} label={label} />
      ) : (
        <PlayedBadge
          id={id}
          grade={grade}
          count={count}
          size={size}
          label={label}
          bare
          story={start + 0.35}
        />
      )}
    </span>
  );
}
