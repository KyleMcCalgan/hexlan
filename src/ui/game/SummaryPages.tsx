import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import type { GameSummary } from '@/session';
import { Art, type ArtName } from '../art';
import { CARD_ART } from './DevCard';
import { RESOURCE_LIST } from './format';
import { Fact, SeatRows } from './SummaryRows';
import {
  boughtBy,
  cardCount,
  durationText,
  luckOf,
  pointSources,
  signed,
  standings,
  sum,
  type PointSource,
} from './summary';

const SOURCE_ART: Record<PointSource, ArtName> = {
  settlements: 'settlement',
  cities: 'city',
  road: 'road',
  army: 'knight',
  cards: 'trophy',
};

/** Everybody's points, and what they are made of. */
export function PointsPage({
  view,
  summary: { stats, durationMs },
}: {
  view: GameView;
  summary: GameSummary;
}) {
  const list = standings(view);
  const total = (seat: SeatId) => list.find((s) => s.seat === seat)?.total ?? 0;
  return (
    <>
      <SeatRows
        view={view}
        seats={list.map((s) => s.seat)}
        first={view.winner}
        testId="final-points"
        end={(seat) => (
          <>
            <span className="sr-only">{t('players.points', { n: total(seat) })}</span>
            <span className="recap-total" aria-hidden="true">
              {total(seat)}
              <Art name="star" size={20} />
            </span>
          </>
        )}
      >
        {(seat) =>
          pointSources(stats.seats[seat]).map(({ from, points }) => (
            <Fact
              key={from}
              art={SOURCE_ART[from]}
              value={`+${points}`}
              label={t(`sum.from.${from}`)}
            />
          ))
        }
      </SeatRows>
      <p className="recap-foot">
        <span className="chip">{t('sum.turns', { n: stats.turns })}</span>
        <span className="chip">{durationText(durationMs)}</span>
      </p>
    </>
  );
}

/** What the dice brought each player, and whether that was more or less than usual. */
export function CardsPage({ view, stats }: { view: GameView; stats: GameStats }) {
  return (
    <>
      <SeatRows
        view={view}
        seats={view.seatOrder}
        even
        testId="received"
        end={(seat) => {
          const s = stats.seats[seat];
          const luck = s === undefined ? 0 : Math.round(luckOf(s));
          return (
            <>
              <span className="recap-total">{s === undefined ? 0 : cardCount(s.produced)}</span>
              <span className={`delta recap-luck ${luck < 0 ? 'delta-loss' : ''}`}>
                <span className="sr-only">{t('sum.luck')}</span> {signed(luck)}
              </span>
            </>
          );
        }}
      >
        {(seat) =>
          RESOURCE_LIST.map((r) => {
            const n = stats.seats[seat]?.produced[r] ?? 0;
            return (
              <Fact key={r} art={r} value={n} label={t(`resource.${r}`)} faint={n === 0} tall />
            );
          })
        }
      </SeatRows>
      <p className="recap-foot">
        <span className="delta" aria-hidden="true">
          +
        </span>
        <span className="delta delta-loss" aria-hidden="true">
          −
        </span>
        {t('sum.luck.help')}
      </p>
    </>
  );
}

/** Every development card that was bought: a tick when it was used, faded when it stayed in the hand. */
export function DevCardsPage({ view, stats }: { view: GameView; stats: GameStats }) {
  return (
    <>
      <SeatRows view={view} seats={view.seatOrder} testId="bought-cards">
        {(seat) => {
          const groups = boughtBy(stats.seats[seat]);
          if (groups.length === 0) return <li className="recap-word">{t('sum.cards.none')}</li>;
          return groups.map(({ type, fate, n }) => (
            <li key={`${type}-${fate}`} className="recap-fact" data-fate={fate}>
              <span className="mini-card">
                <Art name={CARD_ART[type]} size={28} />
                {fate === 'never' ? null : (
                  <Art
                    name={fate === 'point' ? 'star' : 'check'}
                    size={16}
                    className="mini-badge"
                  />
                )}
                {n === 1 ? null : <b className="mini-count">{`×${n}`}</b>}
              </span>
              <span className="recap-word">{t(`sum.card.${type}`)}</span>
              <span className="sr-only">{t(`sum.fate.${fate}`)}</span>
            </li>
          ));
        }}
      </SeatRows>
      <ul className="recap-foot" aria-hidden="true">
        <li>
          <Art name="check" size={16} className="mini-badge" />
          {t('sum.fate.used')}
        </li>
        <li>
          <Art name="star" size={16} className="mini-badge" />
          {t('sum.fate.point')}
        </li>
        <li data-fate="never">
          <span className="mini-card" />
          {t('sum.fate.never')}
        </li>
      </ul>
    </>
  );
}

/** Pieces built and trades made. */
export function BuildsPage({ view, stats }: { view: GameView; stats: GameStats }) {
  return (
    <SeatRows view={view} seats={view.seatOrder} even testId="built">
      {(seat) => {
        const s = stats.seats[seat];
        if (s === undefined) return null;
        const facts: [string, ArtName, number][] = [
          [t('sum.roads'), 'road', s.built.roads],
          [t('sum.from.settlements'), 'settlement', s.built.settlements],
          [t('sum.from.cities'), 'city', s.built.cities],
          [t('sum.trades.players'), 'trade', sum(Object.values(s.trades))],
          [t('sum.trades.bank'), 'harbour', s.bank.trades],
        ];
        return facts.map(([label, art, n]) => (
          <Fact key={label} art={art} value={n} label={label} faint={n === 0} />
        ));
      }}
    </SeatRows>
  );
}
