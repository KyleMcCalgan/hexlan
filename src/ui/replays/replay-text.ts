import { t } from '@/i18n';
import type { useReplayStore } from '@/stores';

/** A game as the list knows it. */
export type ListedGame = ReturnType<typeof useReplayStore.getState>['games'][number];

/** The latest moment a Date can hold; a replay from another phone may say anything. */
const MAX_DATE = 8.64e15;

export function dateText(ms: number): string {
  if (ms > MAX_DATE) return '';
  const date = new Date(ms);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

/** What a game is called: the name it was given, or who won it. */
export function titleOf(game: ListedGame): string {
  const winner = game.players.find((p) => p.seat === game.winner)?.name ?? '';
  return game.name === '' ? t('replays.won', { name: winner }) : game.name;
}

export const whereText = (game: ListedGame): string =>
  `${dateText(game.finishedAt)} · ${game.map ?? t('replays.standard')}`;
