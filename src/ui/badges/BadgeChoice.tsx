import type { ShownBadge } from '@/protocol';
import { emotesEn, fill } from '@/i18n';
import type { Emote } from '@/session';
import { useBadgeStore } from '@/stores';
import { Art } from '../art';
import { BadgeArt, hasArt } from './art';
import { othersBadges } from './order';
import { OwnBadge } from './parts';
import { badgeLabel, nameOf } from './text';

/** The most a message can carry (`shownBadgeSchema`). */
const MAX_COUNT = 9_999;

/** The badges on this player's own shelf, any of which can be shown to the others (D-117). */
export function BadgeChoice({
  onBack,
  onSend,
}: {
  onBack: () => void;
  onSend: (emote: Emote) => void;
}) {
  const shelf = useBadgeStore((s) => s.shelf) ?? [];
  const mine = shelf.flatMap(({ id, grade, count }) =>
    grade === null ? [] : [{ id, grade, count: Math.min(MAX_COUNT, Math.max(1, count)) }],
  );
  return (
    <>
      <div className="emote-head">
        <button type="button" className="btn btn-round" aria-label={emotesEn.back} onClick={onBack}>
          <Art name="chevron" size={18} className="rotate-180" />
        </button>
        <h2>{emotesEn.yours}</h2>
        {mine.length === 0 ? null : (
          <span>{fill(emotesEn.of, { n: mine.length, all: shelf.length })}</span>
        )}
      </div>
      {mine.length === 0 ? (
        <div className="emote-none">
          <BadgeArt id="king-of-the-hill" grade={1} size={56} label={null} still />
          <p>{emotesEn.none}</p>
        </div>
      ) : (
        <div className="emote-many">
          {mine.map((badge) => (
            <button
              key={badge.id}
              type="button"
              className="emote-cell"
              aria-label={badgeLabel(badge.id, badge.grade, badge.count)}
              onClick={() => {
                onSend({ kind: 'badge', badge });
              }}
            >
              <OwnBadge id={badge.id} grade={badge.grade} size={54} label={null} still />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** A badge somebody shows. One this app does not know is left out, and a secret one is hidden from everybody. */
export function ShownBadgeArt({ badge }: { badge: ShownBadge }) {
  const [mine] = othersBadges([badge], hasArt);
  return mine === undefined ? null : (
    <BadgeArt id={mine.id} grade={mine.grade} size={92} label={null} still bare />
  );
}

/** Its name, for the line below it. */
export function BadgeName({ id }: { id: string }) {
  const [mine] = othersBadges([{ id, grade: 1, count: 1 }], hasArt);
  return mine === undefined ? null : nameOf(mine.id);
}
