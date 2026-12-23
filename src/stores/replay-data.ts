import type { GameRecord, GameReplay, ReplayLog } from '../engine';
import type { StoredReplayData } from '../persistence';
import { buildReplay, gameReplaySchema, hashState, replayTables } from '../session';

/** Packs text into bytes and back. Null when this browser cannot: then the text is stored as it is. */
export interface TextPacker {
  pack(text: string): Promise<Uint8Array | null>;
  unpack(bytes: Uint8Array): Promise<string | null>;
}

/** A replay as it is stored. */
export async function packReplay(game: GameReplay, packer: TextPacker): Promise<StoredReplayData> {
  const text = JSON.stringify(game);
  const hash = hashState(text);
  const packed = await packer.pack(text);
  return packed === null
    ? { gameId: game.gameId, hash, format: 'text', data: text }
    : { gameId: game.gameId, hash, format: 'deflate', data: new Uint8Array(packed) };
}

/** Null when anything is wrong with what was stored. */
export async function unpackReplay(
  stored: StoredReplayData,
  packer: TextPacker,
): Promise<GameReplay | null> {
  const { data, format } = stored;
  let text: string | null = null;
  if (format === 'text' && typeof data === 'string') text = data;
  if (format === 'deflate' && typeof data !== 'string') text = await packer.unpack(data);
  if (text === null || hashState(text) !== stored.hash) return null;
  try {
    const r = gameReplaySchema.safeParse(JSON.parse(text));
    return r.success && r.data.gameId === stored.gameId ? r.data : null;
  } catch {
    return null;
  }
}

/** The moves of a stored replay. Null when today's rules no longer make the same game of them. */
export function logOf(game: GameReplay): ReplayLog | null {
  const { rulesVersion, seed, players, moves } = game;
  // Stored loosely for later versions; rebuilding shows whether these rules can still read it.
  const config = game.config as ReplayLog['setup']['config'];
  const log: ReplayLog = { rulesVersion, setup: { config, seed, players }, moves };
  try {
    const again = buildReplay(game.gameId, log);
    return again !== null && hashState(again) === hashState(game) ? log : null;
  } catch {
    return null;
  }
}

/** The moves may come from another phone: the game they make has to be the one in this phone's record. */
export function matchesRecord(game: GameReplay, record: GameRecord): boolean {
  const end = replayTables(game).at(-1) ?? game.start;
  return (
    end.dyn.winner === record.winner &&
    record.players.length === game.seatOrder.length &&
    record.players.every((p, i) => {
      const set = game.players.find((q) => q.id === p.seat);
      return (
        p.seat === game.seatOrder[i] &&
        set?.name === p.name &&
        set.colour === p.colour &&
        end.open[p.seat]?.points === p.points
      );
    })
  );
}
