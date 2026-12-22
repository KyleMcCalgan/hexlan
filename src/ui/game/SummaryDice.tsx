import { useState } from 'react';
import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { WhoTiles } from './SummaryRows';
import { diceRows, sum } from './summary';

/** Where the count of a number stands: on its bar, or on the average line when that would run through it. */
const countAt = (r: { count: number; expected: number }, top: number) =>
  r.expected > r.count && r.expected - r.count < top / 10 ? r.expected : r.count;

/** How often each number came, with a line where it should be on average. The sevens are red. */
export function DicePage({ view, stats }: { view: GameView; stats: GameStats }) {
  const [who, setWho] = useState<SeatId | 'all'>('all');
  const rows = diceRows(stats, who === 'all' ? null : who);
  const top = Math.max(1, ...rows.map((r) => Math.max(r.count, r.expected)));
  const all = sum(diceRows(stats, null).map((r) => r.count));
  return (
    <div className="recap-split">
      <div className="recap-picture">
        <ul className="dice-chart" data-testid="dice-chart">
          {rows.map((r) => (
            <li key={r.total} data-seven={r.total === 7}>
              <span className="sr-only">
                {t('sum.dice.bar', { total: r.total, n: r.count, expected: r.expected.toFixed(1) })}
              </span>
              <span className="dice-area" aria-hidden="true">
                <span className="dice-bar" style={{ height: `${(r.count / top) * 100}%` }} />
                <span
                  className="dice-count"
                  style={{ bottom: `${(countAt(r, top) / top) * 100}%` }}
                >
                  {r.count}
                </span>
                <span
                  className="dice-expected"
                  style={{ bottom: `${(r.expected / top) * 100}%` }}
                />
              </span>
              <span className="dice-total" aria-hidden="true">
                {r.total}
              </span>
            </li>
          ))}
        </ul>
        <p className="recap-foot" aria-hidden="true">
          <i className="dice-key" />
          {t('sum.dice.average')}
        </p>
      </div>
      <WhoTiles
        view={view}
        label={t('sum.dice.who')}
        value={who}
        onChange={setWho}
        options={[
          { who: 'all', text: t('sum.dice.all'), note: t('sum.dice.rolls', { n: all }) },
          ...view.seatOrder.map((seat) => ({
            who: seat,
            note: t('sum.dice.sevens', { n: stats.seats[seat]?.rolls[5] ?? 0 }),
          })),
        ]}
      />
    </div>
  );
}
