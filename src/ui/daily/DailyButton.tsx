import { useMemo, type Ref } from 'react';
import { t } from '@/i18n';
import { dailyOf } from '@/session';
import { Art } from '../art';
import islandPicture from '../home/pictures/play.webp';
import { DailyIsland } from './DailyIsland';
import { dayLine, useDailyCount, useToday } from './today';

/** The way to the daily island in the Play window: a picture, both streaks, and what today brings. */
export function DailyButton({ ref, onOpen }: { ref?: Ref<HTMLButtonElement>; onOpen: () => void }) {
  const date = useToday();
  const daily = useMemo(() => dailyOf(date), [date]);
  const { today, played, won } = useDailyCount(date);
  return (
    <button ref={ref} type="button" className="daily-button" data-testid="daily" onClick={onOpen}>
      <span className="daily-scene" aria-hidden="true">
        {daily.shape === null ? (
          <img src={islandPicture} alt="" width={840} height={640} draggable={false} />
        ) : (
          <DailyIsland daily={daily} />
        )}
      </span>
      <span className="daily-plate">
        <span className="flex min-w-0 grow flex-col">
          <span className="daily-name">{t('daily.title')}</span>
          <span className="daily-line">{dayLine(daily, today)}</span>
        </span>
        <Art name="chevron" size={22} />
      </span>
      <span className="daily-runs">
        <span className="daily-run">
          <Art name="dice" size={18} />
          {t('daily.playedRun', { n: played })}
        </span>
        <span className="daily-run">
          <Art name="laurel" size={18} />
          {t('daily.wonRun', { n: won })}
        </span>
      </span>
    </button>
  );
}
