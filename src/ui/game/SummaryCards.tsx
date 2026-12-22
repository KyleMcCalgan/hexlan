import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { RESOURCE_LIST, seatName } from './format';
import { SeatLabel } from './SeatLabel';
import { Count, SeatTable, Section } from './SummaryTable';
import { blockedOf, cardCount, luckOf, robbedOf, signed, takenBy } from './summary';

/** Where everybody's resource cards came from, and where they went. */
export function SummaryCards({ view, stats }: { view: GameView; stats: GameStats }) {
  const seats = view.seatOrder;
  const of = (id: SeatId) => stats.seats[id];
  const most = Math.max(1, ...seats.map((s) => cardCount(of(s)?.produced ?? NONE)));
  return (
    <>
      <Section title={t('sum.income')} help={t('sum.income.help')}>
        <SeatTable
          view={view}
          seats={seats}
          label={t('sum.income')}
          columns={[
            ...RESOURCE_LIST.map((r) => ({
              id: r,
              label: t(`resource.${r}`),
              art: r,
              pictureOnly: true,
              cell: (s: SeatId) => <Count n={of(s)?.produced[r] ?? 0} />,
            })),
            {
              id: 'total',
              label: t('sum.all'),
              strong: true,
              cell: (s) => {
                const n = cardCount(of(s)?.produced ?? NONE);
                return (
                  <span className="sum-bar">
                    <i style={{ width: `${(n / most) * 100}%` }} aria-hidden="true" />
                    {n}
                  </span>
                );
              },
            },
            {
              id: 'expected',
              label: t('sum.expected'),
              cell: (s) => Math.round(of(s)?.expected ?? 0),
            },
            {
              id: 'luck',
              label: t('sum.luck'),
              strong: true,
              cell: (s) => {
                const mine = of(s);
                return mine === undefined ? 0 : signed(luckOf(mine));
              },
            },
            {
              id: 'best',
              label: t('sum.best'),
              cell: (s) => {
                const best = of(s)?.bestRoll ?? null;
                return best === null
                  ? '0'
                  : t('sum.best.value', { cards: best.cards, total: best.total });
              },
            },
          ]}
        />
      </Section>
      <div className="sum-pair">
        <Section title={t('sum.blocked')} help={t('sum.blocked.help')}>
          <ul className="flex flex-col gap-1.5" data-testid="blocked">
            {seats.map((s) => {
              const mine = of(s);
              const b = mine === undefined ? null : blockedOf(mine);
              return (
                <li key={s} className="sum-line">
                  <SeatLabel view={view} seat={s} />
                  <span className="font-extrabold">
                    {b === null || b.total === 0 ? t('sum.none') : b.total}
                  </span>
                  {b === null || b.total === 0 ? null : (
                    <span className="flex basis-full flex-wrap items-center gap-1 text-sm">
                      {RESOURCE_LIST.filter((r) => b.cards[r] > 0).map((r) => (
                        <span key={r} className="chip">
                          <Art name={r} size={18} />
                          <span className="sr-only">{t(`resource.${r}`)}</span>
                          {b.cards[r]}
                        </span>
                      ))}
                      <span>
                        {t('sum.blocked.by', {
                          list: b.by
                            .map((x) => `${seatName(view, x.seat)} ${String(x.cards)}`)
                            .join(', '),
                        })}
                      </span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
        <Section title={t('sum.stolen')} help={t('sum.stolen.help')}>
          <SeatTable
            view={view}
            seats={seats}
            label={t('sum.stolen')}
            columns={[
              ...seats.map((thief) => ({
                id: thief,
                label: t('sum.stolen.by', { name: seatName(view, thief) }),
                cell: (s: SeatId) => {
                  if (s === thief) return <span className="sum-zero">–</span>;
                  const x = of(s)?.robbedBy[thief];
                  if (x === undefined) return <Count n={0} />;
                  return (
                    <>
                      <span className="font-extrabold">{x.seven + x.knight}</span>
                      <span className="block text-xs whitespace-nowrap">
                        {t('sum.stolen.how', { seven: x.seven, knight: x.knight })}
                      </span>
                    </>
                  );
                },
              })),
              {
                id: 'lost',
                label: t('sum.lost'),
                strong: true,
                cell: (s) => {
                  const mine = of(s);
                  return <Count n={mine === undefined ? 0 : robbedOf(mine)} />;
                },
              },
              {
                id: 'taken',
                label: t('sum.taken'),
                strong: true,
                cell: (s) => <Count n={takenBy(stats, s)} />,
              },
            ]}
          />
        </Section>
      </div>
      <Section title={t('sum.other')} help={t('sum.other.help')}>
        <SeatTable
          view={view}
          seats={seats}
          label={t('sum.other')}
          columns={[
            {
              id: 'discarded',
              label: t('sum.discarded'),
              strong: true,
              cell: (s) => <Count n={of(s)?.discarded.cards ?? 0} />,
            },
            {
              id: 'times',
              label: t('sum.discarded.times'),
              cell: (s) => <Count n={of(s)?.discarded.times ?? 0} />,
            },
            {
              id: 'monopolyGained',
              label: t('sum.monopoly.gained'),
              cell: (s) => <Count n={of(s)?.monopoly.gained ?? 0} />,
            },
            {
              id: 'monopolyLost',
              label: t('sum.monopoly.lost'),
              cell: (s) => <Count n={of(s)?.monopoly.lost ?? 0} />,
            },
            {
              id: 'plenty',
              label: t('sum.plenty'),
              cell: (s) => <Count n={of(s)?.plenty ?? 0} />,
            },
          ]}
        />
      </Section>
    </>
  );
}

const NONE = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };
