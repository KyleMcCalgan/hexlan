import { useEffect, useState, type CSSProperties } from 'react';
import type { BadgeId, BadgeRule, BadgeState } from '@/badges';
import { t } from '@/i18n';
import { useBadgeStore, useHistoryStore, useScreenStore, useSessionStore } from '@/stores';
import { BadgeCard } from '../badges/BadgeCard';
import { UnknownBadge, hasArt } from '../badges/art';
import { byGroup, ownBadges, spotsOf } from '../badges/order';
import { OwnBadge } from '../badges/parts';
import { b, badgeLabel, nameOf } from '../badges/text';
import { MenuPage, Waiting } from '../components/MenuPage';

/** The rules come from the app's own files, so this long means that they will not come. */
const GIVE_UP_MS = 12_000;

/** All badges as one island (D-111): what the player has earned in colour, the rest still on the old chart. */
export function BadgesScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const rules = useBadgeStore((s) => s.rules);
  const shelf = useBadgeStore((s) => s.shelf);
  const durable = useHistoryStore((s) => s.durable);
  const session = useSessionStore((s) => s.session);
  const [open, setOpen] = useState<BadgeId | null>(null);

  useEffect(() => {
    // Home may have been scrolled down to the button.
    window.scrollTo(0, 0);
  }, []);
  const back = () => {
    // From the winner screen it goes back there, as from the leaderboard.
    const over = session !== null && session.summary.get() !== null;
    navigate(over ? 'game' : 'home');
  };

  const rule = rules?.find((r) => r.id === open);
  return (
    <MenuPage title={t('badges.title')} wide testId="badges" onBack={back}>
      {rules === null || shelf === null ? (
        <Loading />
      ) : (
        <>
          {durable === false ? (
            <p role="status" className="menu-notice text-sm">
              {b('notKept')}
            </p>
          ) : null}
          <Head shelf={shelf} all={rules.length} onOpen={setOpen} />
          <div className="isle">
            {byGroup(rules).map((g) => (
              <Group key={g.group} {...g} shelf={shelf} onOpen={setOpen} />
            ))}
          </div>
          <p className="badge-small">{b('since')}</p>
          {rule === undefined ? null : (
            <BadgeCard
              rule={rule}
              state={shelf.find((s) => s.id === rule.id)}
              onClose={() => {
                setOpen(null);
              }}
            />
          )}
        </>
      )}
    </MenuPage>
  );
}

function Loading() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLate(true);
    }, GIVE_UP_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);
  return late ? (
    <p role="alert" className="menu-notice">
      {b('loadFailed')}
    </p>
  ) : (
    <Waiting>{b('loading')}</Waiting>
  );
}

/** What the others see beside the player's name, and how much of the island is there. */
function Head({
  shelf,
  all,
  onOpen,
}: {
  shelf: readonly BadgeState[];
  all: number;
  onOpen: (id: BadgeId) => void;
}) {
  const shown = ownBadges(
    useBadgeStore((s) => s.shown),
    hasArt,
  );
  const n = shelf.filter((s) => s.grade !== null).length;
  if (n === 0)
    return (
      <div className="isle-empty" data-testid="no-badges">
        <p>{b('empty')}</p>
        <p>{b('emptyHelp')}</p>
      </div>
    );
  return (
    <div className="isle-head">
      <section aria-labelledby="badges-shown">
        <h2 id="badges-shown">{b('yours')}</h2>
        {shown.length === 0 ? (
          <p>{b('yoursEmpty')}</p>
        ) : (
          <ul data-testid="shown-badges">
            {shown.map((badge) => (
              <li key={badge.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    onOpen(badge.id);
                  }}
                >
                  <OwnBadge
                    {...badge}
                    size={76}
                    label={badgeLabel(badge.id, badge.grade, badge.count)}
                    still
                    bare
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="isle-count" data-testid="badge-count">
        <span className="sr-only">{b('countLabel', { n, all })}</span>
        <span aria-hidden="true">{b('count', { n, all })}</span>
      </p>
    </div>
  );
}

function Group({
  group,
  rules,
  shelf,
  onOpen,
}: {
  group: BadgeRule['group'];
  rules: readonly BadgeRule[];
  shelf: readonly BadgeState[];
  onOpen: (id: BadgeId) => void;
}) {
  const { spots, width, height } = spotsOf(rules.length);
  return (
    <section aria-labelledby={`badges-${group}`}>
      <h2 id={`badges-${group}`}>{b(`group.${group}`)}</h2>
      <ul style={{ '--w': width, '--h': height } as CSSProperties}>
        {rules.map((rule, i) => {
          const spot = spots[i] ?? { x: 0, y: 0 };
          const state = shelf.find((s) => s.id === rule.id);
          return (
            <li
              key={rule.id}
              data-earned={state !== undefined && state.grade !== null}
              // The token of a badge hangs over the tiles below it.
              style={{ '--x': spot.x, '--y': spot.y, zIndex: height - spot.y } as CSSProperties}
            >
              <Tile
                rule={rule}
                state={state}
                onOpen={() => {
                  onOpen(rule.id);
                }}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Tile({
  rule,
  state,
  onOpen,
}: {
  rule: BadgeRule;
  state: BadgeState | undefined;
  onOpen: () => void;
}) {
  const grade = state?.grade ?? null;
  const secret = grade === null && rule.secret === true;
  return (
    <button
      type="button"
      className="isle-tile"
      data-testid={`badge-${rule.id}`}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className="sr-only">
        {secret ? b('secret') : badgeLabel(rule.id, grade, state?.count ?? 0)}
      </span>
      {grade !== null ? (
        <OwnBadge
          id={rule.id}
          grade={grade}
          count={state?.count}
          size={130}
          label={null}
          still
          bare
        />
      ) : (
        <UnknownBadge id={rule.id} size={130} secret={secret} label={null} />
      )}
      {/* Only the six-sided middle takes a tap: the corners belong to the neighbours. */}
      <span className="isle-hit" />
      {grade !== null || secret ? null : (
        <span className="isle-name" aria-hidden="true">
          {nameOf(rule.id)}
        </span>
      )}
    </button>
  );
}
