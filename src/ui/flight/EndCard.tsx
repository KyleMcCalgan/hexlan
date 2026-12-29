import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { badgesEn, type BadgeKey } from '@/i18n';
import { Button } from '../components/Button';
import { f } from './text';
import { BARS, gradeOf } from './world';

export interface Run {
  score: number;
  /** The best score before this run. */
  before: number;
}

/** Fingers are still tapping when the card comes, and none of them means a button. */
const GRACE_MS = 350;

/** The end of a run: how far it went, how much is missing for the next grade, and the way back into the sky. */
export function EndCard({
  run,
  badge,
  again,
  onAgain,
  onHome,
}: {
  run: Run;
  badge: ReactNode;
  /** The button for the next run, for the space bar (FlightGame). */
  again: RefObject<HTMLButtonElement | null>;
  onAgain: () => void;
  onHome: () => void;
}) {
  const { score, before } = run;
  const isNew = score > before;
  const best = Math.max(score, before);
  const [asleep, setAsleep] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAsleep(false);
    }, GRACE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, []);
  const grade = gradeOf(best);
  const next = BARS[grade];
  return (
    <div className="fl-end" inert={asleep}>
      <section
        className={`fl-card ${badge === null ? '' : 'fl-card-badge'}`}
        data-testid="flight-end"
      >
        <h2 className="ribbon fl-splash">{f('splash')}</h2>
        {badge === null ? null : <div className="fl-badge">{badge}</div>}
        <div className="fl-result">
          <div className="fl-points" role="status">
            <p className={isNew ? 'fl-new' : ''}>
              {f(isNew ? 'newBest' : 'score')}
              <b data-testid="flight-score">{score}</b>
            </p>
            {isNew ? null : (
              <p>
                {f('bestScore')}
                <b>{before}</b>
              </p>
            )}
          </div>
          {next === undefined ? (
            <p>{f('top')}</p>
          ) : (
            <>
              <svg
                className="fl-bar"
                viewBox="0 0 100 1"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect width={Math.max(4, (score / next) * 100)} height="1" />
              </svg>
              <p>
                {f('more', {
                  count: next - score,
                  grade: badgesEn[`grade.${grade + 1}` as BadgeKey],
                })}
              </p>
            </>
          )}
          <div className="fl-row">
            <Button ref={again} variant="primary" onClick={onAgain}>
              {f('again')}
            </Button>
            <Button onClick={onHome}>{f('home')}</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
