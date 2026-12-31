import { useMemo } from 'react';
import { dailyBoard, type Daily } from '@/session';
import { ReplayPicture } from '../replays/ReplayPicture';

/** The island of the day, as it lies before anybody has built on it. */
export function DailyIsland({ daily }: { daily: Daily }) {
  const game = useMemo(() => {
    const board = dailyBoard(daily.config, daily.seed);
    return {
      players: [],
      picture: {
        hexes: Object.entries(board.hexes).map(([hex, h]): [string, string] => [hex, h.terrain]),
        harbours: board.harbours.map((h) => h.edge),
        roads: [],
        buildings: [],
      },
    };
  }, [daily]);
  return <ReplayPicture game={game} />;
}
