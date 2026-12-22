import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';
import { SeatBadge } from '../board/SeatMarker';
import { colourIndex } from './format';

interface PlayersPanelProps {
  view: GameView;
  offline: readonly SeatId[];
}

/** One card per player: points, what they hold, awards and the pieces they have left. */
export function PlayersPanel({ view, offline }: PlayersPanelProps) {
  return (
    <ul className="flex flex-col gap-2" data-testid="players">
      {view.seatOrder.map((id) => {
        const p = view.seats[id];
        if (p === undefined) return null;
        const active = view.turn.activeSeat === id && view.turn.phase !== 'GAME_OVER';
        const stats: [ArtName, string][] = [
          ['hand', t('players.cards', { n: p.handCount })],
          ['cards', t('players.dev', { n: p.devCardCount })],
          ['knight', t('players.knights', { n: p.playedKnights })],
          ['road', t('players.road', { n: p.longestRoadLength })],
        ];
        const pieces: [ArtName, string, number][] = [
          ['road', t('build.road'), p.remaining.roads],
          ['settlement', t('build.settlement'), p.remaining.settlements],
          ['city', t('build.city'), p.remaining.cities],
        ];
        return (
          <li
            key={id}
            className="card-row flex flex-col gap-1.5 px-3 py-2"
            data-testid={`player-${id}`}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <SeatBadge seat={colourIndex(p.colour)} size={28} />
              <span className="text-lg font-extrabold">{p.name}</span>
              {view.forSeat === id ? (
                <span className="text-sm text-ink-700">({t('players.you')})</span>
              ) : null}
              {active ? <span className="chip px-2">{t('players.active')}</span> : null}
              {offline.includes(id) ? (
                <span className="chip px-2 text-bad">{t('players.offline')}</span>
              ) : null}
              <span className="ml-auto flex items-center gap-1 font-extrabold">
                <Art name="star" size={20} />
                {t('players.points', { n: p.publicVp })}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stats.map(([art, text]) => (
                <span key={art} className="chip">
                  <Art name={art} size={20} />
                  {text}
                </span>
              ))}
              {view.awards.longestRoad.holder === id ? (
                <span className="chip chip-award">
                  <Art name="star" size={18} />
                  {t('players.longestRoad')}
                </span>
              ) : null}
              {view.awards.largestArmy.holder === id ? (
                <span className="chip chip-award">
                  <Art name="star" size={18} />
                  {t('players.largestArmy')}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 text-sm text-ink-700">
              <span>{t('players.pieces')}</span>
              {pieces.map(([art, piece, n]) => (
                <span key={art} className="flex items-center gap-1 font-extrabold">
                  <Art name={art} size={20} />
                  <span className="sr-only">{t('players.piecesOf', { piece, n })}</span>
                  <span aria-hidden="true">{n}</span>
                </span>
              ))}
            </div>
            {p.playedDevCards.length > 0 ? (
              <p className="text-sm text-ink-700">
                {t('players.played', {
                  list: p.playedDevCards.map((c) => t(`dev.${c}`)).join(', '),
                })}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
