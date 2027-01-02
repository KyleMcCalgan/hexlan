import type { ColourId, GameRecord, SecretId } from '@/engine';
import { computerLevel, paintOf } from '@/session';

// Counts the leaderboard from the finished games (D-081), without React, so it can be tested.

/** One player over all games of a rivalry. */
export interface Tally {
  id: SecretId;
  /** The name, shape and colour of their latest game. */
  name: string;
  colour: ColourId;
  paint: string;
  wins: number;
  averagePoints: number;
  bestPoints: number;
  longestRoad: number;
  /** Cards taken from others with the robber. */
  stolen: number;
  sevens: number;
  /** Cards from the dice above or below what their places bring on average. */
  luck: number;
}

export interface Streak {
  id: SecretId;
  wins: number;
}

/** Everything between the same set of people. */
export interface Rivalry {
  /** The other players' ids, in a fixed order. */
  key: string;
  /** Newest first. Never empty. */
  games: GameRecord[];
  /** This player first, then the others by wins. */
  players: Tally[];
  /** Against the computer: counted apart, and never the main one (D-105). */
  computer: boolean;
  /** Played with the Seas rules: counted apart, as the two games do not compare (D-132). */
  seas: boolean;
  /** Who has won the latest games in a row. */
  current: Streak;
  /** The most games anybody has won in a row; the later one when two are equal. */
  longest: Streak;
}

/**
 * The people in a game, when it counts: everybody has an id of their own and `me` took part. A guest cannot be told
 * apart from another with the same name, so a game with one is kept on the device but not counted.
 */
function idsOf(record: GameRecord, me: SecretId): SecretId[] | null {
  const ids = record.players.flatMap((p) => p.playerId ?? []);
  const distinct = new Set(ids);
  return ids.length === record.players.length && distinct.size === ids.length && distinct.has(me)
    ? ids
    : null;
}

const isSeas = ({ rules }: GameRecord): boolean => rules.seas !== undefined;

const keyOf = (record: GameRecord, ids: readonly SecretId[], me: SecretId): string =>
  [...(isSeas(record) ? ['seas'] : []), ...ids.filter((id) => id !== me).sort()].join(' ');

const newestFirst = (a: GameRecord, b: GameRecord): number =>
  b.finishedAt - a.finishedAt || (a.gameId < b.gameId ? -1 : 1);

const tenth = (n: number): number => Math.round(n * 10) / 10;

export const winnerId = (record: GameRecord): SecretId | null =>
  record.players.find((p) => p.seat === record.winner)?.playerId ?? null;

function streaks(games: readonly GameRecord[]): { current: Streak; longest: Streak } {
  let run: Streak = { id: '', wins: 0 };
  let longest = run;
  for (const game of [...games].reverse()) {
    const id = winnerId(game) ?? '';
    run = { id, wins: run.id === id ? run.wins + 1 : 1 };
    if (run.wins >= longest.wins) longest = run;
  }
  return { current: run, longest };
}

function tally(games: readonly GameRecord[], id: SecretId, name: string): Tally {
  const played = games.flatMap((g) => g.players.filter((p) => p.playerId === id));
  const total = (pick: (p: (typeof played)[number]) => number) =>
    played.reduce((sum, p) => sum + pick(p), 0);
  return {
    id,
    name,
    colour: played[0]?.colour ?? 'c1',
    paint: paintOf(played[0] ?? { colour: 'c1' }),
    wins: games.filter((g) => winnerId(g) === id).length,
    averagePoints: tenth(total((p) => p.points) / Math.max(1, played.length)),
    bestPoints: Math.max(0, ...played.map((p) => p.points)),
    longestRoad: Math.max(0, ...played.map((p) => p.roadLength)),
    stolen: total((p) => p.stolen),
    sevens: total((p) => p.sevens),
    luck: tenth(total((p) => p.produced - p.expected)),
  };
}

/**
 * One entry per set of opponents: the people with the most games on top, other people by their latest game, then the
 * computer opponents, then everything with the Seas rules. `myName` is what this player is called now. Every game counts, whatever its rules (owner's decision, D-081).
 */
export function rivalries(
  records: readonly GameRecord[],
  me: SecretId | null,
  myName = '',
): Rivalry[] {
  if (me === null) return [];
  const names = new Map<SecretId, string>(myName === '' ? [] : [[me, myName]]);
  const groups = new Map<string, { ids: SecretId[]; games: GameRecord[] }>();
  for (const record of [...records].sort(newestFirst)) {
    const ids = idsOf(record, me);
    if (ids === null) continue;
    for (const p of record.players)
      if (p.playerId !== null && !names.has(p.playerId)) names.set(p.playerId, p.name);
    const key = keyOf(record, ids, me);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { ids, games: [record] });
    else group.games.push(record);
  }
  const list = [...groups].map(([key, { ids, games }]): Rivalry => {
    const players = ids
      .map((id) => tally(games, id, names.get(id) ?? ''))
      .sort(
        (a, b) =>
          Number(b.id === me) - Number(a.id === me) ||
          b.wins - a.wins ||
          (a.name < b.name ? -1 : 1),
      );
    const computer = ids.some((id) => computerLevel(id) !== null);
    const seas = games.some(isSeas);
    return { key, games, players, computer, seas, ...streaks(games) };
  });
  // The groups are in the order of their latest games already.
  const people = list.filter((r) => !r.computer && !r.seas);
  const main = people.reduce<Rivalry | undefined>(
    (best, r) => (best === undefined || r.games.length > best.games.length ? r : best),
    undefined,
  );
  return [
    ...(main === undefined ? [] : [main]),
    ...people.filter((r) => r !== main),
    ...list.filter((r) => r.computer && !r.seas),
    ...list.filter((r) => r.seas),
  ];
}

/** Somebody from earlier games who could be the player in a seat. */
export interface KnownPlayer {
  id: SecretId;
  name: string;
  /** Finished games together. */
  games: number;
}

/**
 * Who a player in the lobby could be when their phone has lost its id (D-083): everybody `me` has finished a game with,
 * except who is in the lobby already and who has played against that very phone. Most games first.
 */
export function couldBe(
  records: readonly GameRecord[],
  me: SecretId,
  playerId: SecretId,
  seated: readonly SecretId[],
): KnownPlayer[] {
  const found = new Map<SecretId, KnownPlayer>();
  const others = new Set<SecretId>(seated);
  for (const record of [...records].sort(newestFirst)) {
    const ids = idsOf(record, me);
    if (ids === null) continue;
    for (const p of record.players) {
      if (p.playerId === null || p.playerId === me) continue;
      if (ids.includes(playerId)) others.add(p.playerId);
      const known = found.get(p.playerId);
      if (known === undefined) found.set(p.playerId, { id: p.playerId, name: p.name, games: 1 });
      else known.games += 1;
    }
  }
  return [...found.values()]
    .filter((p) => p.id !== playerId && !others.has(p.id) && computerLevel(p.id) === null)
    .sort((a, b) => b.games - a.games);
}

/** The rivalry a game belongs to, with that game counted, whether it has been stored yet or not. */
export function rivalryOf(
  records: readonly GameRecord[],
  game: GameRecord,
  me: SecretId | null,
): Rivalry | null {
  const ids = me === null ? null : idsOf(game, me);
  if (me === null || ids === null) return null;
  const all = records.some((r) => r.gameId === game.gameId) ? records : [...records, game];
  return rivalries(all, me).find((r) => r.key === keyOf(game, ids, me)) ?? null;
}
