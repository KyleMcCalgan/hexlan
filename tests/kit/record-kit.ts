import type { GameRecord, RecordPlayer, SeatId } from '../../src/engine';

/** A player's id for tests: the letter makes it readable. */
export const pid = (letter: string): string => letter.repeat(22);
export const gameId = (n: number): string => `g${String(n).padStart(21, '0')}`;

export function recordPlayer(
  seat: number,
  playerId: string | null,
  over: Partial<RecordPlayer> = {},
): RecordPlayer {
  return {
    seat: `s${seat}` as SeatId,
    playerId,
    name: playerId === null ? 'Guest' : playerId.charAt(0).toUpperCase(),
    colour: (['c1', 'c2', 'c3', 'c4'] as const)[seat] ?? 'c1',
    points: 8,
    settlements: 2,
    cities: 2,
    longestRoad: false,
    largestArmy: false,
    hiddenCards: 0,
    roadLength: 5,
    knights: 1,
    produced: 40,
    expected: 38.5,
    sevens: 3,
    stolen: 2,
    trades: 1,
    bankTrades: 4,
    ...over,
  };
}

/** Game number `n` between these players in seat order; later numbers are later games. */
export function gameRecord(
  n: number,
  ids: readonly (string | null)[],
  winner = 0,
  over: Partial<GameRecord> = {},
): GameRecord {
  return {
    schema: 1,
    gameId: gameId(n),
    finishedAt: 1_790_000_000_000 + n * 86_400_000,
    durationMs: 48 * 60_000,
    turns: 60,
    winner: `s${winner}` as SeatId,
    players: ids.map((id, seat) => recordPlayer(seat, id, { points: seat === winner ? 15 : 9 })),
    rules: { victoryTarget: 15 },
    ...over,
  };
}
