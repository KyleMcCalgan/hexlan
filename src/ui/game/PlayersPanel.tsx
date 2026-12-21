import type { GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { Panel } from '../components/Panel';
import { SEAT_BG, SEAT_GLYPH, colourIndex } from './format';

interface PlayersPanelProps {
  view: GameView;
  offline: readonly SeatId[];
}

export function PlayersPanel({ view, offline }: PlayersPanelProps) {
  return (
    <Panel title={t('players.title')}>
      <ul className="flex flex-col gap-3" data-testid="players">
        {view.seatOrder.map((id) => {
          const p = view.seats[id];
          if (p === undefined) return null;
          const idx = colourIndex(p.colour);
          return (
            <li
              key={id}
              className="flex flex-col gap-1 border-b border-ink-900/10 pb-2"
              data-testid={`player-${id}`}
            >
              <div className="flex flex-wrap items-center gap-2 font-bold">
                <span
                  aria-hidden="true"
                  className={`${SEAT_BG[idx]} inline-flex h-6 w-6 items-center justify-center rounded-sm text-paper-50`}
                >
                  {SEAT_GLYPH[idx]}
                </span>
                <span>{p.name}</span>
                {view.forSeat === id ? <span>({t('players.you')})</span> : null}
                {view.turn.activeSeat === id && view.turn.phase !== 'GAME_OVER' ? (
                  <span className="rounded-sm border border-ink-900 px-1 text-sm">
                    {t('players.active')}
                  </span>
                ) : null}
                {offline.includes(id) ? (
                  <span className="text-bad">{t('players.offline')}</span>
                ) : null}
                {view.awards.longestRoad.holder === id ? (
                  <span className="rounded-sm bg-paper-200 px-1 text-sm">
                    {t('players.longestRoad')}
                  </span>
                ) : null}
                {view.awards.largestArmy.holder === id ? (
                  <span className="rounded-sm bg-paper-200 px-1 text-sm">
                    {t('players.largestArmy')}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-x-4 text-sm">
                <span>{t('players.points', { n: p.publicVp })}</span>
                <span>{t('players.cards', { n: p.handCount })}</span>
                <span>{t('players.dev', { n: p.devCardCount })}</span>
                <span>{t('players.knights', { n: p.playedKnights })}</span>
                <span>{t('players.road', { n: p.longestRoadLength })}</span>
              </div>
              <div className="text-sm text-ink-700">
                {t('players.pieces', {
                  roads: p.remaining.roads,
                  settlements: p.remaining.settlements,
                  cities: p.remaining.cities,
                })}
              </div>
              {p.playedDevCards.length > 0 ? (
                <div className="text-sm text-ink-700">
                  {t('players.played', {
                    list: p.playedDevCards.map((c) => t(`dev.${c}`)).join(', '),
                  })}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
