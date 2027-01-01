import { useMemo } from 'react';
import { dailySeen, type Daily } from '@/session';
import { ReplayPicture } from '../replays/ReplayPicture';

/** The island of the day, as it lies before anybody has built on it: on a day with fog, in fog. */
export function DailyIsland({ daily }: { daily: Daily }) {
  const game = useMemo(() => {
    const board = dailySeen(daily.config, daily.seed);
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
