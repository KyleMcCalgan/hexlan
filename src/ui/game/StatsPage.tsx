import { useState } from 'react';
import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import type { LiveStats } from '@/session';
import { Art, type ArtName } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { ComputerSign } from '../opponent/ComputerSign';
import { colourIndex, seatName } from './format';
import { DiceBars } from './SummaryDice';
import { rollRows, signed, sum } from './summary';

/**
 * The given value, but while `hold` is true the one from before. The totals arrive with the roll, so they are held
 * back until the dice on screen have stopped.
 */
export function useHeld<T>(value: T, hold: boolean): T {
  const [kept, setKept] = useState(value);
  if (!hold && kept !== value) setKept(value);
  return hold ? kept : value;
}

type Count = 'cards' | 'blocked' | 'stolen' | 'stole' | 'discarded' | 'trades' | 'bankTrades';

const ROWS: readonly (readonly [Count, ArtName])[] = [
  ['cards', 'dice'],
  ['blocked', 'robber'],
  ['stolen', 'hand'],
  ['stole', 'sacks'],
  ['discarded', 'cards'],
  ['trades', 'trade'],
  ['bankTrades', 'harbour'],
];

/** The statistics during the game (D-110): the rolls, and what each player got and lost. */
export function StatsPage({ view, stats }: { view: GameView; stats: LiveStats | null }) {
  const rolled = stats === null ? 0 : sum(stats.rolls);
  if (stats === null || rolled === 0)
    return (
      <div className="stats-empty" data-testid="stats-empty">
        <Art name="dice" size={64} />
        <p>{t('stats.none')}</p>
      </div>
    );
  // The player's own column first, the others after it in the order of play.
  const mine = view.seatOrder.findIndex((id) => id === view.forSeat);
  const seats: SeatId[] =
    mine < 0
      ? [...view.seatOrder]
      : [...view.seatOrder.slice(mine), ...view.seatOrder.slice(0, mine)];
  const rows = ROWS.filter(([id]) => id !== 'trades' || view.config.tradeMode !== 'bankOnly');
  return (
    <div className="stats-page">
      <section className="recap-picture stats-rolls">
        <div className="stats-head">
          <h3>{t('stats.rolls')}</h3>
          <span className="chip" data-testid="stats-count">
            {rolled === 1 ? t('stats.rollsOne') : t('stats.rollsMany', { n: rolled })}
          </span>
        </div>
        <DiceBars rows={rollRows(stats.rolls)} mark="tokens" testId="stats-chart" />
        <p className="recap-foot" aria-hidden="true">
          <i className="dice-key" />
          {t('sum.dice.average')}
        </p>
      </section>
      <table className="stats-table" data-players={seats.length} data-testid="stats-table">
        <caption className="sr-only">{t('stats.players')}</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{t('stats.what')}</span>
            </th>
            {seats.map((seat) => (
              <th key={seat} scope="col" data-mine={seat === view.forSeat}>
                <span className="stats-who">
                  <span className="stats-marks">
                    <SeatBadge seat={colourIndex(view.seats[seat]?.colour ?? 'c1')} size={22} />
                    <ComputerSign seat={seat} size={18} />
                  </span>
                  <span className="stats-name">{seatName(view, seat)}</span>
                  {seat === view.forSeat ? (
                    <span className="stats-you">({t('players.you')})</span>
                  ) : null}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, art]) => (
            <tr key={id} data-testid={`stats-${id}`}>
              <th scope="row">
                <span className="stats-label">
                  <Art name={art} size={22} />
                  {t(`stats.${id}`)}
                </span>
              </th>
              {seats.map((seat) => {
                const s = stats.seats[seat];
                const luck = s === undefined ? 0 : Math.round((s.cards - s.expected) * 10) / 10;
                return (
                  <td key={seat} data-mine={seat === view.forSeat} data-seat={seat}>
                    <b>{s?.[id] ?? 0}</b>
                    {id === 'cards' ? (
                      <small data-luck={Math.sign(luck)}>
                        <span aria-hidden="true">{signed(luck)}</span>
                        <span className="sr-only">{t('stats.luck', { d: signed(luck) })}</span>
                      </small>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="stats-explain">{t('stats.explain')}</p>
    </div>
  );
}
