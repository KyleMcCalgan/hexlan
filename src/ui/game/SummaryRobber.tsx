import { useState, type ReactNode } from 'react';
import type { GameStats, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';
import { RESOURCE_LIST } from './format';
import { SeatLabel } from './SeatLabel';
import { WhoTiles } from './SummaryRows';
import { blockedOf, robbedOf, takenBy } from './summary';

/** One way of losing cards: the number, large, and where it came from. */
function Loss({
  art,
  n,
  title,
  children,
}: {
  art: ArtName;
  n: number;
  title: string;
  children?: ReactNode;
}) {
  return (
    <li className="loss" data-faint={n === 0}>
      <Art name={art} size={36} />
      <b className="loss-number">{n}</b>
      <span className="loss-title">{title}</span>
      {n === 0 ? null : children}
    </li>
  );
}

/** What the robber and the sevens cost one player, and who was behind it. */
export function RobberPage({ view, stats }: { view: GameView; stats: GameStats }) {
  const [who, setWho] = useState<SeatId>(
    view.forSeat === 'public' ? (view.seatOrder[0] ?? 's0') : view.forSeat,
  );
  const s = stats.seats[who];
  if (s === undefined) return null;
  const blocked = blockedOf(s);
  const thieves = view.seatOrder.flatMap((seat) => {
    const by = s.robbedBy[seat];
    return by === undefined || by.seven + by.knight === 0 ? [] : [{ seat, ...by }];
  });
  return (
    <div className="recap-split">
      <ul className="losses" data-testid="losses">
        <Loss art="robber" n={blocked.total} title={t('sum.blocked')}>
          <ul className="loss-cards">
            {RESOURCE_LIST.filter((r) => blocked.cards[r] > 0).map((r) => (
              <li key={r}>
                <Art name={r} size={20} />
                <span className="sr-only">{t(`resource.${r}`)}</span>
                {blocked.cards[r]}
              </li>
            ))}
          </ul>
          <ul className="loss-by">
            {blocked.by.map((b) => (
              <li key={b.seat}>
                <span className="sr-only">{t('sum.blocked.by')}</span>
                <SeatLabel view={view} seat={b.seat} size={16} />
                <b>{b.cards}</b>
              </li>
            ))}
          </ul>
        </Loss>
        <Loss art="hand" n={robbedOf(s)} title={t('sum.stolen')}>
          <ul className="loss-by">
            {thieves.map(({ seat, seven, knight }) => (
              <li key={seat}>
                <SeatLabel view={view} seat={seat} size={16} />
                {seven === 0 ? null : (
                  <span className="loss-how">
                    <i aria-hidden="true">7</i>
                    <span className="sr-only">{t('sum.stolen.seven')}</span>
                    <b>{`×${seven}`}</b>
                  </span>
                )}
                {knight === 0 ? null : (
                  <span className="loss-how">
                    <Art name="knight" size={18} />
                    <span className="sr-only">{t('dev.knight')}</span>
                    <b>{`×${knight}`}</b>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Loss>
        <Loss art="cards" n={s.discarded.cards} title={t('sum.discarded')}>
          <span className="recap-word">
            {t(s.discarded.times === 1 ? 'sum.discarded.once' : 'sum.discarded.times', {
              n: s.discarded.times,
            })}
          </span>
        </Loss>
      </ul>
      <WhoTiles
        view={view}
        label={t('sum.robber.who')}
        value={who}
        onChange={setWho}
        options={view.seatOrder.flatMap((seat) => {
          const x = stats.seats[seat];
          if (x === undefined) return [];
          const lost = blockedOf(x).total + robbedOf(x) + x.discarded.cards;
          return [{ who: seat, note: t('sum.robber.note', { lost, took: takenBy(stats, seat) }) }];
        })}
      />
    </div>
  );
}
