import { replayTables, type GameRecord, type GameReplay } from '../engine';
import type { StoredReplay } from '../persistence';
import { paintOf } from '../protocol';

/** What the list of replays shows of a game, from the replay and the record every phone keeps of it (D-096). */
export function describeReplay(game: GameReplay, record: GameRecord): StoredReplay {
  const end = replayTables(game).at(-1) ?? game.start;
  const { pieces } = end.dyn;
  const board = record.rules.board as { map?: { name?: unknown } } | undefined;
  const name = board?.map?.name;
  return {
    gameId: record.gameId,
    name: '',
    kept: false,
    finishedAt: record.finishedAt,
    durationMs: record.durationMs,
    turns: record.turns,
    moves: game.moves.length,
    winner: record.winner,
    players: record.players.map((p) => ({
      seat: p.seat,
      name: p.name,
      colour: p.colour,
      paint: paintOf(p),
      points: p.points,
    })),
    map: typeof name === 'string' ? name.slice(0, 80) : null,
    picture: {
      hexes: Object.entries(game.board.hexes).map(([hex, { terrain }]) => [hex, terrain]),
      harbours: game.board.harbours.map((h) => h.edge),
      ...(game.board.sea === undefined ? {} : { sea: game.board.sea }),
      ...(pieces.ships === undefined ? {} : { ships: Object.entries(pieces.ships) }),
      roads: Object.entries(pieces.roads),
      buildings: Object.entries(pieces.buildings).map(([at, b]) => [at, b.seat, b.kind]),
    },
  };
}
