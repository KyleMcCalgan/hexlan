import type { Grade } from '@/badges';
import type { ShownBadge } from '@/protocol';
import { useFlightStore } from '@/stores';
import { Dialog } from '../components/Dialog';
import { BadgeArt, hasArt, type BadgeArtProps } from './art';
import type { SeenId } from './hidden';
import { othersBadges, ownBadges } from './order';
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

/** A badge of this player, on this player's own phone: the one of the hidden game shows who flew the best run. */
export function OwnBadge(props: Omit<BadgeArtProps, 'flyer'>) {
  const flyer = useFlightStore((s) => s.bestFlyer);
  return <BadgeArt {...props} flyer={flyer} />;
}

/** A few badges side by side with their names. */
export function BadgeRow({
  badges,
  mine,
}: {
  badges: readonly { id: SeenId; grade: Grade; count: number }[];
  mine: boolean;
}) {
  const Picture = mine ? OwnBadge : BadgeArt;
  return (
    <ul className="badge-row">
      {badges.map((badge) => (
        <li key={badge.id}>
          <Picture {...badge} size={132} label={null} />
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
  mine,
  open,
  onOpen,
  onClose,
}: {
  name: string;
  badges: readonly ShownBadge[];
  /** Under this player's own name. To the others a secret badge stays a secret. */
  mine: boolean;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const list = mine ? ownBadges(badges, hasArt) : othersBadges(badges, hasArt);
  if (list.length === 0) return null;
  const Picture = mine ? OwnBadge : BadgeArt;
  return (
    <>
      <button
        type="button"
        className="seat-pins"
        aria-haspopup="dialog"
        aria-label={b('open', {
          name,
          list: list.map((x) => badgeLabel(x.id, x.grade, x.count)).join('; '),
        })}
        onClick={onOpen}
      >
        {list.map((badge) => (
          <Picture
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
          <BadgeRow badges={list} mine={mine} />
        </Dialog>
      ) : null}
    </>
  );
}
