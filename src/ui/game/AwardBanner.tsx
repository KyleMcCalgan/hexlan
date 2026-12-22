import type { GameView } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { seatName } from './format';
import type { Show } from './show';

/** Longest Road or Largest Army has gone to somebody: a medal, a ribbon and who it was taken from. */
export function AwardBanner({
  view,
  award,
}: {
  view: GameView;
  award: NonNullable<Show['award']>;
}) {
  const road = award.award === 'longestRoad';
  const mine = award.to === view.forSeat;
  return (
    <div className="shown award" data-testid="award">
      <span className="award-medal pop">
        <Art name="laurel" size={118} />
        <Art name={road ? 'road' : 'knight'} size={54} className="award-picture" />
      </span>
      <p className="award-ribbon">{t(road ? 'players.longestRoad' : 'players.largestArmy')}</p>
      <p role="status" className="bubble text-base">
        {mine ? t('award.mine') : t('award.other', { name: seatName(view, award.to) })}
        {award.from === null ? null : (
          <span className="block text-sm">
            {award.from === view.forSeat
              ? t('award.fromMe')
              : t('award.from', { name: seatName(view, award.from) })}
          </span>
        )}
      </p>
    </div>
  );
}
