import { useState } from 'react';
import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { waysToRoll } from '@/session';
import { WhoTiles } from './SummaryRows';
import { diceRows, sum } from './summary';

interface BarRow {
  total: number;
  count: number;
  expected: number;
}

/** Where the count of a number stands: on its bar, or on the average line when that would run through it. */
const countAt = (r: BarRow, top: number, near: number) =>
  r.expected > r.count && r.expected - r.count < top * near ? r.expected : r.count;

/**
 * One bar for each total from 2 to 12, with a line where it should be on average. The summary marks the sevens;
 * the statistics during the game mark the numbers as on the tokens: pips, and 6 and 8 in red.
 */
export function DiceBars({
  rows,
  mark,
  testId,
}: {
  rows: readonly BarRow[];
  mark: 'seven' | 'tokens';
  testId?: string;
}) {
  const top = Math.max(1, ...rows.map((r) => Math.max(r.count, r.expected)));
  // How close, as a part of the height: the chart during the game is lower, so a number covers more of it.
  const near = mark === 'seven' ? 0.1 : 0.22;
  return (
    <ul className="dice-chart" data-testid={testId} data-mark={mark}>
      {rows.map((r) => (
        <li
          key={r.total}
          data-seven={mark === 'seven' && r.total === 7}
          data-hot={mark === 'tokens' && (r.total === 6 || r.total === 8)}
        >
          <span className="sr-only">
            {t('sum.dice.bar', { total: r.total, n: r.count, expected: r.expected.toFixed(1) })}
          </span>
          <span className="dice-area" aria-hidden="true">
            <span className="dice-bar" style={{ height: `${(r.count / top) * 100}%` }} />
            <span
              className="dice-count"
              style={{ bottom: `${(countAt(r, top, near) / top) * 100}%` }}
            >
              {r.count}
            </span>
            <span className="dice-expected" style={{ bottom: `${(r.expected / top) * 100}%` }} />
          </span>
          <span className="dice-total" aria-hidden="true">
            {r.total}
          </span>
          {mark === 'tokens' ? (
            <span className="dice-pips" aria-hidden="true">
              {Array.from({ length: r.total === 7 ? 0 : waysToRoll(r.total) }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** How often each number came, with a line where it should be on average. The sevens are red. */
export function DicePage({ view, stats }: { view: GameView; stats: GameStats }) {
  const [who, setWho] = useState<SeatId | 'all'>('all');
  const rows = diceRows(stats, who === 'all' ? null : who);
  const all = sum(diceRows(stats, null).map((r) => r.count));
  return (
    <div className="recap-split">
      <div className="recap-picture">
        <DiceBars rows={rows} mark="seven" testId="dice-chart" />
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
