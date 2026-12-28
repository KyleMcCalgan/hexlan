import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type { Earned, TableSize } from '@/badges';
import type { GameView, SecretId } from '@/engine';
import { useBadgeStore, useScreenStore, useSoundStore, type SoundName } from '@/stores';
import { Art } from '../art';
import { seatName } from '../game/format';
import { BadgeArt, BadgeReveal, StarlightScene, hasArt, stepRate, type StarlightStep } from './art';
import { isQuiet, othersBadges } from './order';
import { GradeMark } from './parts';
import { b, badgeLabel, gradeName, listText, nameOf, takes } from './text';

/** The winner has a moment of their own before a Starlight takes the screen. */
const SCENE_AFTER_MS = 2200;
/** After the fanfare of the winner. */
const CHIME_AFTER_MS = 1100;
const NEWS_MS = 7000;
/** Badges beside the best one. */
const BESIDE = 3;

const SOUND: Record<StarlightStep, SoundName> = {
  road: 'badge-road',
  rise: 'badge-rise',
  lantern: 'badge-lantern',
  done: 'badge-done',
};

/** The games whose moment is over: going to the summary and back does not play it again. */
const celebrated = new Set<SecretId>();

/** On the winner screen: what this game brought the player, and who else earned a Starlight. */
export function GameBadges({ view, gameId }: { view: GameView; gameId: SecretId }) {
  const latest = useBadgeStore((s) => s.latest);
  const rules = useBadgeStore((s) => s.rules);
  const earned = latest?.gameId === gameId ? latest.earned.filter((e) => hasArt(e.id)) : [];
  const [best, ...others] = earned;
  const [over, setOver] = useState(() => celebrated.has(gameId));
  const [scene, setScene] = useState(false);
  const here = useRef<HTMLDivElement>(null);
  const waits = best?.grade === 4 && !over;
  const play = useSoundStore((s) => s.play);

  useEffect(() => {
    if (!waits) return;
    const timer = window.setTimeout(() => {
      celebrated.add(gameId);
      setScene(true);
    }, SCENE_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [waits, gameId]);

  const chimes = best !== undefined && best.how !== 'again' && !waits;
  useEffect(() => {
    if (!chimes || celebrated.has(gameId)) return;
    const timer = window.setTimeout(() => {
      celebrated.add(gameId);
      play('badge');
    }, CHIME_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [chimes, gameId, play]);

  // Once the scene is gone, the keyboard is back on the winner's dialog.
  useEffect(() => {
    const dialog = scene ? here.current?.closest('dialog') : null;
    return () => {
      dialog?.focus();
    };
  }, [scene]);

  const step = useCallback(
    (what: StarlightStep, n?: number) => {
      play(SOUND[what], 0, stepRate(what, n));
    },
    [play],
  );
  const size: TableSize = view.seatOrder.length === 2 ? 'two' : 'more';
  const reason = (e: Earned): string => {
    const rule = rules?.find((r) => r.id === e.id);
    return (rule === undefined ? null : takes(rule, e.grade, size)) ?? '';
  };

  return (
    <div ref={here} className="contents">
      {best === undefined || waits ? null : isQuiet(earned) ? (
        <QuietLine best={best} more={others.length} />
      ) : (
        <Strip best={best} others={others} reason={reason(best)} />
      )}
      {scene && waits ? (
        // React passes these two on to the winner's dialog around it, which would close as well.
        <div className="contents" {...KEEP}>
          <StarlightScene
            badge={best}
            title={nameOf(best.id)}
            line={b('reason', { grade: gradeName(best.grade), takes: reason(best) })}
            beside={others.slice(0, 2)}
            skipLabel={b('skip')}
            onStep={step}
            onDone={() => {
              setScene(false);
              setOver(true);
            }}
          />
        </div>
      ) : null}
      <Heard
        text={
          earned.length === 0 || waits
            ? ''
            : b('heard', {
                list: listText(
                  earned.map((e) =>
                    b('heardOne', { grade: gradeName(e.grade), name: nameOf(e.id) }),
                  ),
                ),
              })
        }
      />
      {waits ? null : <News view={view} />}
    </div>
  );
}

const stop = (event: SyntheticEvent): void => {
  event.stopPropagation();
};
const KEEP = { onCancel: stop, onClose: stop };

/** Says a text a moment after it appears: a live region has to be there before its words are. */
function Heard({ text }: { text: string }) {
  const [said, setSaid] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSaid(text);
    }, 400);
    return () => {
      window.clearTimeout(timer);
    };
  }, [text]);
  return (
    <p role="status" className="sr-only">
      {said}
    </p>
  );
}

function QuietLine({ best, more }: { best: Earned; more: number }) {
  return (
    <p className="earned-quiet" data-testid="earned" data-quiet="true">
      <BadgeArt id={best.id} grade={best.grade} size={36} label={null} bare still />
      <span>
        {b('again', { name: nameOf(best.id), n: best.count })}
        {more === 0 ? null : <> {b('others', { n: more })}</>}
      </span>
    </p>
  );
}

function Strip({
  best,
  others,
  reason,
}: {
  best: Earned;
  others: readonly Earned[];
  reason: string;
}) {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <button
      type="button"
      className="earned"
      data-testid="earned"
      onClick={() => {
        navigate('badges');
      }}
    >
      <span className="sr-only">{b('strip')}: </span>
      <span className="earned-best">
        <BadgeReveal
          id={best.id}
          grade={best.grade}
          count={best.count}
          size={110}
          label={null}
          delay={300}
        />
      </span>
      <span className="earned-text">
        <span className="earned-head">
          <span className="badge-name">{nameOf(best.id)}</span>
          <span className={best.how === 'again' ? 'chip px-2' : 'chip chip-award px-2'}>
            {b(`how.${best.how}`, { n: best.count })}
          </span>
        </span>
        <GradeMark grade={best.grade} />
        <span className="earned-why">{reason}</span>
      </span>
      {others.length === 0 ? null : (
        <span className="earned-more">
          <span className="sr-only">
            {others.map((e) => badgeLabel(e.id, e.grade, e.count)).join('; ')}
          </span>
          {others.slice(0, BESIDE).map((e, i) => (
            <span key={e.id} data-fresh={e.how !== 'again'}>
              <BadgeReveal
                id={e.id}
                grade={e.grade}
                count={e.count}
                size={52}
                label={null}
                delay={650 + i * 150}
              />
            </span>
          ))}
          {others.length > BESIDE ? (
            <span className="earned-count" aria-hidden="true">
              +{others.length - BESIDE}
            </span>
          ) : null}
        </span>
      )}
      <Art name="chevron" size={14} />
    </button>
  );
}

/** Somebody else has earned a Starlight. It lies over the cup, where there is nothing to tap, and goes by itself. */
function News({ view }: { view: GameView }) {
  const news = useBadgeStore((s) => s.news);
  const clear = useBadgeStore((s) => s.clearNews);
  useEffect(() => {
    if (news === null) return;
    const timer = window.setTimeout(clear, NEWS_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [news, clear]);
  const badge = news === null ? undefined : othersBadges([news.badge], hasArt)[0];
  const text =
    news === null || badge === undefined
      ? ''
      : b('news', {
          name: seatName(view, news.seat),
          grade: gradeName(badge.grade),
          badge: nameOf(badge.id),
        });
  return (
    <>
      {badge === undefined ? null : (
        <div className="badge-news" data-testid="badge-news" aria-hidden="true">
          <BadgeArt id={badge.id} grade={badge.grade} size={48} label={null} bare still />
          <span>{text}</span>
        </div>
      )}
      <Heard text={text} />
    </>
  );
}
