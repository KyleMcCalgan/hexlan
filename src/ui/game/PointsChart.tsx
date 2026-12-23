import type { GameStats, GameView } from '@/engine';
import { t } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import { colourIndex, seatName } from './format';
import { SeatLabel } from './SeatLabel';
import { pointSteps, standings } from './summary';

const STROKE = {
  1: 'stroke-seat-1',
  2: 'stroke-seat-2',
  3: 'stroke-seat-3',
  4: 'stroke-seat-4',
} as const;

/** The points written beside the plot, below the target. Up to 30 are played for, and the numbers need their room. */
export function pointTicks(target: number): number[] {
  const [step, gap] = target > 20 ? [5, 2] : [2, 1];
  return Array.from({ length: Math.ceil((target - gap) / step) }, (_, i) => i * step);
}

/**
 * Everybody's points turn by turn. The lines are the players' colours in a dark casing, because one of them is as
 * light as the paper, and each change carries the player's shape. The names stand beside it, the winner on top.
 */
export function RacePage({ view, stats }: { view: GameView; stats: GameStats }) {
  const turns = Math.max(1, stats.turns);
  const lines = view.seatOrder.map((seat, i) => ({
    seat,
    colour: colourIndex(view.seats[seat]?.colour ?? 'c1'),
    steps: pointSteps(stats, seat),
    // Players are often level; a hair apart, all their lines can be seen.
    shift: (i - (view.seatOrder.length - 1) / 2) * 0.13,
  }));
  const target = view.config.victoryTarget;
  const top = Math.max(target, ...lines.flatMap((l) => l.steps.map((s) => s.points))) + 0.6;
  const x = (at: number) => (at / turns) * 100;
  const y = (points: number) => 100 - (points / top) * 100;
  const ticks = pointTicks(target);
  const list = standings(view);
  return (
    <div className="recap-split" data-testid="points-chart">
      <div className="recap-picture">
        <div
          className="race-plot"
          role="img"
          aria-label={`${t('sum.race.help')} ${list
            .map((s) => `${seatName(view, s.seat)} ${s.total}`)
            .join(', ')}`}
        >
          {ticks.map((n) => (
            <span key={n} className="race-tick" style={{ top: `${y(n)}%` }}>
              <b>{n}</b>
            </span>
          ))}
          <span className="race-tick race-target" style={{ top: `${y(target)}%` }}>
            <b>{target}</b>
          </span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {lines.map((l) => {
              const path = l.steps
                .map((s, i) => {
                  const at = `${x(s.turn).toFixed(2)} ${y(s.points + l.shift).toFixed(2)}`;
                  return i === 0 ? `M${at}` : `H${x(s.turn).toFixed(2)}L${at}`;
                })
                .join('');
              return (
                <g key={l.seat} fill="none" strokeLinejoin="round">
                  <path d={`${path}H100`} className="race-casing" />
                  <path d={`${path}H100`} className={`race-line ${STROKE[l.colour]}`} />
                </g>
              );
            })}
          </svg>
          {lines.flatMap((l) =>
            l.steps.map((s) => (
              <span
                key={`${l.seat}-${String(s.turn)}`}
                className="race-mark"
                style={{ left: `${x(s.turn)}%`, top: `${y(s.points + l.shift)}%` }}
              >
                <SeatBadge seat={l.colour} size={16} />
              </span>
            )),
          )}
        </div>
        <p className="race-ends" aria-hidden="true">
          <span>{t('sum.race.start')}</span>
          <span>{t('sum.turn', { n: turns })}</span>
        </p>
      </div>
      <ol className="recap-who">
        {list.map((s) => (
          <li key={s.seat} className="recap-place" data-first={s.seat === view.winner}>
            <SeatLabel view={view} seat={s.seat} size={18} />
            <b>{s.total}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
