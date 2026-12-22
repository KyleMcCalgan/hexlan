import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { CARD_ART } from './DevCard';
import { seatName } from './format';
import { SeatLabel } from './SeatLabel';
import { Count, SeatTable, Section } from './SummaryTable';
import { fateOf, sum } from './summary';

/** What everybody bought, built and traded. */
export function SummaryPlay({ view, stats }: { view: GameView; stats: GameStats }) {
  const seats = view.seatOrder;
  const of = (id: SeatId) => stats.seats[id];
  return (
    <>
      <Section title={t('sum.cards')} help={t('sum.cards.help')}>
        <ul className="flex flex-col gap-2" data-testid="bought-cards">
          {seats.map((s) => {
            const cards = of(s)?.cards ?? [];
            const never = cards.filter((c) => fateOf(c) === 'never').length;
            return (
              <li key={s} className="sum-line">
                <SeatLabel view={view} seat={s} />
                <span className="text-sm">
                  {cards.length === 0
                    ? t('sum.cards.none')
                    : t(never === 0 ? 'sum.cards.count' : 'sum.cards.countNever', {
                        n: cards.length,
                        never,
                      })}
                </span>
                {cards.length === 0 ? null : (
                  <ul className="mini-cards">
                    {cards.map((c, i) => {
                      const fate = fateOf(c);
                      return (
                        <li key={i} data-fate={fate}>
                          <span className="mini-card">
                            <Art name={CARD_ART[c.type]} size={34} />
                            {fate === 'never' ? null : (
                              <Art
                                name={fate === 'point' ? 'star' : 'check'}
                                size={20}
                                className="mini-badge"
                              />
                            )}
                          </span>
                          <span className="block font-extrabold">{t(`dev.${c.type}`)}</span>
                          <span className="block">{t(`sum.fate.${fate}`)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title={t('sum.built')}>
        <SeatTable
          view={view}
          seats={seats}
          label={t('sum.built')}
          columns={[
            {
              id: 'roads',
              label: t('sum.roads'),
              art: 'road',
              cell: (s) => <Count n={of(s)?.built.roads ?? 0} />,
            },
            {
              id: 'settlements',
              label: t('score.settlements'),
              art: 'settlement',
              cell: (s) => <Count n={of(s)?.built.settlements ?? 0} />,
            },
            {
              id: 'cities',
              label: t('score.cities'),
              art: 'city',
              cell: (s) => <Count n={of(s)?.built.cities ?? 0} />,
            },
            {
              id: 'longest',
              label: t('sum.longest'),
              cell: (s) => <Count n={of(s)?.longestRoad ?? 0} />,
            },
            {
              id: 'knights',
              label: t('sum.knights'),
              art: 'knight',
              cell: (s) => <Count n={of(s)?.knights ?? 0} />,
            },
          ]}
        />
        <p className="text-sm">
          {t('sum.awards', { road: stats.awards.longestRoad, army: stats.awards.largestArmy })}
        </p>
      </Section>
      <Section title={t('sum.trades')} help={t('sum.trades.help')}>
        <SeatTable
          view={view}
          seats={seats}
          label={t('sum.trades')}
          columns={[
            ...seats.map((other) => ({
              id: other,
              label: t('sum.trades.with', { name: seatName(view, other) }),
              cell: (s: SeatId) =>
                s === other ? (
                  <span className="sum-zero">–</span>
                ) : (
                  <Count n={of(s)?.trades[other] ?? 0} />
                ),
            })),
            {
              id: 'bank',
              label: t('sum.trades.bank'),
              cell: (s) => {
                const bank = of(s)?.bank;
                if (bank === undefined || bank.trades === 0) return <Count n={0} />;
                return (
                  <>
                    <span className="font-extrabold">{bank.trades}</span>
                    <span className="block text-xs whitespace-nowrap">
                      {t('sum.trades.bankCards', { given: bank.given, taken: bank.taken })}
                    </span>
                  </>
                );
              },
            },
            {
              id: 'all',
              label: t('sum.all'),
              strong: true,
              cell: (s) => (
                <Count n={sum(Object.values(of(s)?.trades ?? {})) + (of(s)?.bank.trades ?? 0)} />
              ),
            },
            {
              id: 'offers',
              label: t('sum.offers'),
              cell: (s) => <Count n={of(s)?.offers.made ?? 0} />,
            },
            {
              id: 'yes',
              label: t('sum.offers.yes'),
              cell: (s) => <Count n={of(s)?.offers.accepted ?? 0} />,
            },
            {
              id: 'no',
              label: t('sum.offers.no'),
              cell: (s) => <Count n={of(s)?.offers.declined ?? 0} />,
            },
          ]}
        />
      </Section>
    </>
  );
}
