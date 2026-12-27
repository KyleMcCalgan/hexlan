import type { BadgeId, Grade } from '@/badges';
import type { ShownBadge } from '@/protocol';
import { Dialog } from '../components/Dialog';
import { BadgeArt, hasArt } from './art';
import { known } from './order';
import { b, badgeLabel, gradeName, nameOf } from './text';

/** The grade as a word with its dots, one to four, as on the token of the badge. Never by colour alone. */
export function GradeMark({ grade }: { grade: Grade }) {
  return (
    <span className="grade-mark" data-grade={grade}>
      <span className="grade-dots" aria-hidden="true">
        {Array.from({ length: grade }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      {gradeName(grade)}
    </span>
  );
}

/** A few badges side by side with their names. */
export function BadgeRow({
  badges,
}: {
  badges: readonly { id: BadgeId; grade: Grade; count: number }[];
}) {
  return (
    <ul className="badge-row">
      {badges.map((badge) => (
        <li key={badge.id}>
          <BadgeArt {...badge} size={132} label={null} />
          <span className="badge-name">{nameOf(badge.id)}</span>
          <GradeMark grade={badge.grade} />
          {badge.count > 1 ? (
            <span className="sr-only">{b('times', { n: badge.count })}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The badges under a name in the lobby: small and still. A tap shows them large. */
export function SeatPins({
  name,
  badges,
  open,
  onOpen,
  onClose,
}: {
  name: string;
  badges: readonly ShownBadge[];
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const mine = known(badges, hasArt);
  if (mine.length === 0) return null;
  return (
    <>
      <button
        type="button"
        className="seat-pins"
        aria-haspopup="dialog"
        aria-label={b('open', {
          name,
          list: mine.map((x) => badgeLabel(x.id, x.grade, x.count)).join('; '),
        })}
        onClick={onOpen}
      >
        {mine.map((badge) => (
          <BadgeArt
            key={badge.id}
            id={badge.id}
            grade={badge.grade}
            size={36}
            label={null}
            bare
            still
          />
        ))}
      </button>
      {open ? (
        <Dialog title={b('of', { name })} onClose={onClose} testId="seat-badges">
          <BadgeRow badges={mine} />
        </Dialog>
      ) : null}
    </>
  );
}
