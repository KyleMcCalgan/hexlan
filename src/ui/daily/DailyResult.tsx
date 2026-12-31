import { t } from '@/i18n';
import type { DailyGame } from '@/stores';
import { Art } from '../art';
import { ShareDay, Streaks } from './parts';
import { shareText, triesLine, useDailyCount, wonLine } from './today';

/** After a game on the daily island: the stars of this game, how many tries the day has taken, and both streaks. */
export function DailyResult({ game, date }: { game: DailyGame; date: string }) {
  const count = useDailyCount(date);
  const { tries, wonOn } = count.today;
  const text = shareText(date, count);
  return (
    <section className="daily-result" data-testid="daily-result">
      <div className="daily-stars" role="img" aria-label={t('daily.stars', { n: game.stars })}>
        {[1, 2, 3].map((n) => (
          <span key={n} data-earned={n <= game.stars}>
            <Art name="star" size={34} />
          </span>
        ))}
      </div>
      <p className="font-bold">
        {t('daily.turns', { n: game.turns })} · {wonOn === null ? triesLine(tries) : wonLine(wonOn)}
      </p>
      <Streaks played={count.played} won={count.won} />
      {text === null ? null : <ShareDay text={text} />}
    </section>
  );
}
