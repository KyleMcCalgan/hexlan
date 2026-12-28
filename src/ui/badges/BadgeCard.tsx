import type { BadgeRule, BadgeState, Grade } from '@/badges';
import { useBadgeStore } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { UnknownBadge } from './art';
import { withPick, withoutPick } from './order';
import { GradeMark, OwnBadge } from './parts';
import { b, forMore, gradeName, listText, nameOf, secretLine, takes, timesText } from './text';

const GRADES = [1, 2, 3, 4] as const satisfies readonly Grade[];
/** Wide enough for the large drawing; the page's own style says how large it is shown. */
const LARGE = 220;

/** One badge up close: the picture, the joke, and what each grade takes. */
export function BadgeCard({
  rule,
  state,
  onClose,
}: {
  rule: BadgeRule;
  state: BadgeState | undefined;
  onClose: () => void;
}) {
  const grade = state?.grade ?? null;
  if (rule.secret === true && grade === null)
    return (
      <Dialog title={b('secret')} onClose={onClose} testId="badge-card">
        <div className="badge-secret">
          <UnknownBadge id={rule.id} size={LARGE} secret label={null} />
          <p>{secretLine(rule)}</p>
        </div>
      </Dialog>
    );
  const more = forMore(rule);
  const times = state === undefined ? null : timesText(rule, state);
  const names = state?.names ?? [];
  return (
    <Dialog wide title={nameOf(rule.id)} onClose={onClose} testId="badge-card">
      <div className="badge-card">
        <div className="badge-side">
          {grade === null ? (
            <UnknownBadge id={rule.id} size={LARGE} label={null} />
          ) : (
            <OwnBadge id={rule.id} grade={grade} count={state?.count} size={LARGE} label={null} />
          )}
          <p className="badge-now">
            {grade === null ? b('notEarned') : <GradeMark grade={grade} />}
            {times === null ? null : <span>{times}</span>}
          </p>
          <p className="badge-line">{b(`${rule.id}.line`)}</p>
          {grade === null ? null : <ShowButton state={state} />}
        </div>
        <div className="badge-facts">
          <ol className="badge-ladder" aria-label={b('ladder')}>
            {GRADES.map((g) => {
              const what = takes(rule, g, 'two');
              if (what === null) return null;
              const reached = grade !== null && g <= grade;
              return (
                <li key={g} data-reached={reached} data-now={g === grade}>
                  <GradeMark grade={g} />
                  <span>{what}</span>
                  {reached ? (
                    <>
                      <Art name="check" size={18} />
                      <span className="sr-only">{b('reached')}</span>
                    </>
                  ) : null}
                </li>
              );
            })}
          </ol>
          {more === null ? null : <p className="badge-small">{more}</p>}
          {state === undefined || state.progress === null ? null : (
            <Progress {...state.progress} grade={grade} />
          )}
          {names.length === 0 ? null : (
            <p className="badge-small">{b('with', { list: listText(names) })}</p>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function Progress({ at, next, grade }: { at: number; next: number; grade: Grade | null }) {
  const goal = GRADES.find((g) => g > (grade ?? 0)) ?? 4;
  return (
    <div className="badge-progress">
      <div
        role="progressbar"
        aria-label={b('progressLabel', { grade: gradeName(goal), at, next })}
        aria-valuemin={0}
        aria-valuemax={next}
        aria-valuenow={Math.min(at, next)}
      >
        <i style={{ width: `${String(Math.min(100, (100 * at) / next))}%` }} />
      </div>
      <span aria-hidden="true">{b('progress', { at, next })}</span>
    </div>
  );
}

/** One tap puts the badge beside the player's name, one tap takes it away. */
function ShowButton({ state }: { state: BadgeState | undefined }) {
  const shown = useBadgeStore((s) => s.shown);
  const picks = useBadgeStore((s) => s.picks);
  const setPicks = useBadgeStore((s) => s.setPicks);
  if (state === undefined) return null;
  const { id } = state;
  // Only the player's own badges are here, so every id is one of this app.
  const now = shown.map((s) => s.id as BadgeRule['id']);
  const on = now.includes(id);
  return (
    <Button
      variant={on ? 'secondary' : 'primary'}
      onClick={() => {
        setPicks(on ? withoutPick(picks, now, id) : withPick(picks, now, id));
      }}
    >
      {b(on ? 'hide' : 'show')}
    </Button>
  );
}
