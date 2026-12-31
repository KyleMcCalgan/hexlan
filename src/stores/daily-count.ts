import type { GameRecord, SecretId } from '../engine';
import { computerLevel, dayBefore, fastWin, twistOf } from '../session';

export interface DailyGame {
  won: boolean;
  mine: number;
  theirs: number;
  /** The person's own turns. */
  turns: number;
  /** 1 for finishing it, 2 for a win, 3 for a fast one. */
  stars: 1 | 2 | 3;
}

export interface DailyDay {
  /** Games begun, also those that were given up. */
  tries: number;
  /** Which try was the first to be won. Null until one is. */
  wonOn: number | null;
  /** The best finished game. Null until one is finished. */
  best: DailyGame | null;
}

export interface DailyCount {
  today: DailyDay;
  /** Days in a row with a finished game, and with a win. Today counts once it is there, and breaks nothing until it is over. */
  played: number;
  won: number;
}

/** How a finished game on the daily island of this date went. */
export function dailyGame(record: GameRecord, date: string): DailyGame | null {
  const at = record.players.findIndex((p) => computerLevel(p.playerId) === null);
  const me = record.players[at];
  const other = record.players.find((p) => p !== me);
  if (me === undefined || other === undefined) return null;
  const won = record.winner === me.seat;
  // `players` is in turn order, and `turns` counts those of both.
  const turns = Math.floor((record.turns + 1 - at) / 2);
  const stars = !won ? 1 : turns <= fastWin(twistOf(date)) ? 3 : 2;
  return { won, mine: me.points, theirs: other.points, turns, stars };
}

const better = (a: DailyGame, b: DailyGame) =>
  a.stars - b.stars || (a.won ? b.turns - a.turns : a.mine - b.mine);

function dayFrom(
  date: string,
  ids: readonly SecretId[],
  records: ReadonlyMap<SecretId, GameRecord>,
): DailyDay {
  let best: DailyGame | null = null;
  let wonOn: number | null = null;
  ids.forEach((id, i) => {
    const record = records.get(id);
    const game = record === undefined ? null : dailyGame(record, date);
    if (game === null) return;
    if (game.won) wonOn ??= i + 1;
    if (best === null || better(game, best) > 0) best = game;
  });
  return { tries: ids.length, wonOn, best };
}

/** Today's tries and both streaks, counted from the finished games. A day is won by any of its tries. */
export function countDaily(
  days: Readonly<Record<string, readonly SecretId[]>>,
  games: readonly GameRecord[],
  today: string,
): DailyCount {
  const wanted = new Set(Object.values(days).flat());
  const records = new Map(games.filter((g) => wanted.has(g.gameId)).map((g) => [g.gameId, g]));
  const day = (date: string) => dayFrom(date, days[date] ?? [], records);
  const run = (counts: (d: DailyDay) => boolean) => {
    let n = 0;
    for (let date = today; ; date = dayBefore(date)) {
      if (counts(day(date))) n += 1;
      else if (date !== today) return n;
    }
  };
  return {
    today: day(today),
    played: run((d) => d.best !== null),
    won: run((d) => d.wonOn !== null),
  };
}
