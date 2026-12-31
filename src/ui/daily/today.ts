import { useEffect, useMemo, useState } from 'react';
import type { GameRecord, Resource } from '@/engine';
import { BRAND } from '@/brand';
import { t } from '@/i18n';
import { DAILY_POINTS, dailyOf, dayOf, planOf, type Daily } from '@/session';
import {
  countDaily,
  dailyGame,
  useDailyStore,
  useHistoryStore,
  type DailyCount,
  type DailyDay,
} from '@/stores';

/** Today's date; it follows midnight while the app is open. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayOf(Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setToday(dayOf(Date.now()));
    }, 20_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return today;
}

export function useDailyCount(date: string): DailyCount {
  const days = useDailyStore((s) => s.days);
  const games = useHistoryStore((s) => s.games);
  return useMemo(() => countDaily(days, games, date), [days, games, date]);
}

/** When this finished game was a try at a daily island: how it went, and whether a newer island is out by now. */
export function useDailyGame(record: GameRecord | undefined) {
  const days = useDailyStore((s) => s.days);
  const today = useToday();
  if (record === undefined) return null;
  const date = Object.keys(days).find((d) => days[d]?.includes(record.gameId));
  const game = date === undefined ? null : dailyGame(record, date);
  return date === undefined || game === null ? null : { date, game, next: date !== today };
}

/** What `playAgain` needs for the next try, at the island of the day it is by now. */
export function nextDaily(): { daily: Daily; botName: string } {
  const daily = dailyOf(dayOf(Date.now()));
  return { daily, botName: t(`computer.${daily.level}`) };
}

/** What stands under "Daily island": the opponent and the rule of the day, or how it went. */
export function dayLine(plan: Daily, day: DailyDay): string {
  if (day.wonOn !== null) return wonLine(day.wonOn);
  if (day.tries > 0) return triesLine(day.tries);
  const { shape, twist } = plan;
  const foe = t(`computer.${plan.level}`);
  const rule = twist === null ? null : t(`daily.${twist}`, uneven(plan));
  // There is room for two: a day with a shape and a rule names its opponent in the window.
  if (shape !== null) return t('daily.today', { name: t(`daily.map.${shape}`), what: rule ?? foe });
  return t('daily.today', { name: foe, what: rule ?? t('daily.short', { n: DAILY_POINTS }) });
}

/** The rule of the day in a sentence. Null when there is none. */
export const ruleOf = (plan: Daily): string | null =>
  plan.twist === null ? null : t(`daily.${plan.twist}.about`, uneven(plan));

const lower = (resource: Resource | null) =>
  resource === null ? '' : t(`resource.${resource}`).toLowerCase();
const uneven = ({ much, little }: Daily) => ({ much: lower(much), little: lower(little) });

export const triesLine = (n: number) => (n === 1 ? t('daily.try') : t('daily.tries', { n }));
export const wonLine = (n: number) => (n === 1 ? t('daily.wonFirst') : t('daily.won', { n }));

/** A few lines to send to somebody who has played it too. Null before a game is finished. */
export function shareText(date: string, { today, played, won }: DailyCount): string | null {
  const { best, wonOn, tries } = today;
  if (best === null) return null;
  const { shape } = planOf(date);
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(
    new Date(`${date}T12:00:00`),
  );
  return t(wonOn === null ? 'daily.shareText' : 'daily.shareWin', {
    app: t('daily.shareTitle', { app: BRAND.name }),
    date: shape === null ? day : t('daily.today', { name: day, what: t(`daily.map.${shape}`) }),
    stars: '★'.repeat(best.stars) + '☆'.repeat(3 - best.stars),
    a: best.mine,
    b: best.theirs,
    turns: best.turns,
    tries: wonOn ?? tries,
    played,
    won,
  });
}
