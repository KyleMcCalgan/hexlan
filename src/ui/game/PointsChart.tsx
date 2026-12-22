import { useState } from 'react';
import type { GameStats, GameView } from '@/engine';
import { t } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import { colourIndex, seatName } from './format';
import { SeatLabel } from './SeatLabel';
import { pointSteps, pointsAt } from './summary';

const STROKE = {
  1: 'stroke-seat-1',
  2: 'stroke-seat-2',
  3: 'stroke-seat-3',
  4: 'stroke-seat-4',
} as const;

/**
 * Everybody's points turn by turn. The lines are the players' colours in a dark casing, because one of them is as
 * light as the paper, and each change carries the player's shape. A slider lies over the picture: a finger, a mouse
 * or the arrow keys choose a turn, and the line above the picture says who had how many then.
 */
export function PointsChart({ view, stats }: { view: GameView; stats: GameStats }) {
  const turns = Math.max(1, stats.turns);
  const [turn, setTurn] = useState(turns);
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
  const ticks = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18].filter((n) => n < target);
  const said = lines
    .map((l) => `${seatName(view, l.seat)} ${String(pointsAt(l.steps, turn))}`)
    .join(', ');
  return (
    <div className="race" data-testid="points-chart">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm" aria-hidden="true">
        <span className="w-16 font-bold tabular-nums">{t('sum.turn', { n: turn })}</span>
        {lines.map((l) => (
          <span key={l.seat} className="inline-flex items-center gap-1">
            <SeatLabel view={view} seat={l.seat} size={16} />
            <span className="font-extrabold tabular-nums">{pointsAt(l.steps, turn)}</span>
          </span>
        ))}
      </p>
      <div className="race-plot">
        {ticks.map((n) => (
          <span key={n} className="race-tick" style={{ top: `${y(n)}%` }} aria-hidden="true">
            <b>{n}</b>
          </span>
        ))}
        <span className="race-tick race-target" style={{ top: `${y(target)}%` }} aria-hidden="true">
          <b>{target}</b>
        </span>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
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
              <SeatBadge seat={l.colour} size={13} />
            </span>
          )),
        )}
        <span className="race-cursor" style={{ left: `${x(turn)}%` }} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={turns}
          value={turn}
          aria-label={t('sum.race.slider')}
          aria-valuetext={`${t('sum.turn', { n: turn })}: ${said}`}
          onChange={(e) => {
            setTurn(Number(e.target.value));
          }}
        />
      </div>
      <p className="flex justify-between pl-5 text-xs" aria-hidden="true">
        <span>{t('sum.race.start')}</span>
        <span>{t('sum.turn', { n: turns })}</span>
      </p>
    </div>
  );
}
