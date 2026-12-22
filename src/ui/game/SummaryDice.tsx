import { useId, useState } from 'react';
import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { SeatLabel } from './SeatLabel';
import { Count, SeatTable, Section } from './SummaryTable';
import { diceRows, extremes, sum } from './summary';

/** How often each number came, next to how often it should have. */
export function SummaryDice({ view, stats }: { view: GameView; stats: GameStats }) {
  const [who, setWho] = useState<SeatId | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const name = useId();
  const rows = diceRows(stats, who);
  const all = sum(rows.map((r) => r.count));
  const top = Math.max(1, ...rows.map((r) => Math.max(r.count, r.expected)));
  const { most, least } = extremes(rows);
  const row = rows.find((r) => r.total === (chosen ?? most[0]));
  const share = (n: number) => (all === 0 ? '0' : ((n / all) * 100).toFixed(0));
  return (
    <>
      <Section title={t('sum.dice')} help={t('sum.dice.help')}>
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">{t('sum.dice.who')}</legend>
          {[null, ...view.seatOrder].map((seat) => (
            <label key={seat ?? 'all'} className="tile min-h-12 min-w-12 px-2 text-sm">
              <input
                type="radio"
                name={name}
                checked={who === seat}
                onChange={() => {
                  setWho(seat);
                }}
              />
              {seat === null ? t('sum.dice.all') : <SeatLabel view={view} seat={seat} size={16} />}
            </label>
          ))}
        </fieldset>
        <ul className="dice-chart" data-testid="dice-chart">
          {rows.map((r) => (
            <li key={r.total}>
              <button
                type="button"
                aria-pressed={row?.total === r.total}
                onClick={() => {
                  setChosen(r.total);
                }}
              >
                <span className="sr-only">
                  {t('sum.dice.bar', {
                    total: r.total,
                    n: r.count,
                    expected: r.expected.toFixed(1),
                  })}
                </span>
                <span className="dice-area" aria-hidden="true">
                  <span className="dice-bar" style={{ height: `${(r.count / top) * 100}%` }}>
                    <span className="dice-count">{r.count}</span>
                  </span>
                  <span
                    className="dice-expected"
                    style={{ bottom: `${(r.expected / top) * 100}%` }}
                  />
                </span>
                <span aria-hidden="true">{r.total}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap justify-center gap-x-4 text-xs font-bold" aria-hidden="true">
          <span className="inline-flex items-center gap-1">
            <i className="dice-key" />
            {t('sum.dice.rolled')}
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="dice-key dice-key-expected" />
            {t('sum.dice.average')}
          </span>
        </p>
        {row === undefined ? null : (
          <p role="status" className="text-center text-sm font-bold" data-testid="dice-readout">
            {t('sum.dice.readout', {
              total: row.total,
              n: row.count,
              share: share(row.count),
              expected: row.expected.toFixed(1),
            })}
          </p>
        )}
      </Section>
      <ul className="sum-facts">
        {(
          [
            ['sum.dice.count', all],
            ['sum.dice.most', most.join(', ')],
            ['sum.dice.least', least.join(', ')],
          ] as const
        ).map(([label, value]) => (
          <li key={label} className="card-row">
            <span className="text-xs">{t(label)}</span>
            <span className="font-extrabold">{value}</span>
          </li>
        ))}
      </ul>
      <Section title={t('sum.sevens')}>
        <SeatTable
          view={view}
          seats={view.seatOrder}
          label={t('sum.sevens')}
          columns={[
            {
              id: 'sevens',
              label: t('sum.sevens.count'),
              strong: true,
              cell: (s) => <Count n={stats.seats[s]?.rolls[5] ?? 0} />,
            },
            {
              id: 'rolls',
              label: t('sum.dice.count'),
              cell: (s) => <Count n={sum(stats.seats[s]?.rolls ?? [])} />,
            },
          ]}
        />
      </Section>
    </>
  );
}
