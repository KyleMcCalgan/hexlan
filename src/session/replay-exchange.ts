import { MAX_MOVES, type Move, type ReplayLog, type SecretId } from '../engine';
import {
  MAX_MESSAGE_BYTES,
  REPLAY_MAX_PARTS,
  REPLAY_MOVES_PER_PART,
  utf8ByteLength,
  type MessageBody,
} from '../protocol';

type ReplayBody = Extract<MessageBody, { t: 'REPLAY' }>;
type ReplayPart = ReplayBody['d'];

/**
 * The most the noted moves of one game may weigh. They always fit in the parts then, and in a saved game beside the
 * state. A game of a few thousand moves takes a tenth of it.
 */
export const MAX_LOG_BYTES = 1_400_000;

const PART_BYTES = 12 * 1024;
/** For the version, type and number around a part's data. */
const ENVELOPE_BYTES = 128;

const size = (value: unknown): number => utf8ByteLength(JSON.stringify(value));

/** The moves of a finished game as messages, filled by size. None when they cannot be sent. */
export function replayMessages(gameId: SecretId, log: ReplayLog): ReplayBody[] {
  const { rulesVersion, setup, moves } = log;
  const head = { gameId, rulesVersion, part: REPLAY_MAX_PARTS, parts: REPLAY_MAX_PARTS, moves: [] };
  const plain = ENVELOPE_BYTES + size(head);
  const parts: Move[][] = [];
  let bytes = 0;
  for (const move of moves) {
    const own = size(move) + 1;
    const last = parts.at(-1);
    if (last !== undefined && last.length < REPLAY_MOVES_PER_PART && bytes + own <= PART_BYTES) {
      last.push(move);
      bytes += own;
      continue;
    }
    // The first part carries the setup; with a drawn map it may leave room for little else.
    bytes = plain + (parts.length === 0 ? size(setup) : 0) + own;
    if (bytes > MAX_MESSAGE_BYTES) return [];
    parts.push([move]);
  }
  if (parts.length > REPLAY_MAX_PARTS) return [];
  return parts.map((of, part) => ({
    t: 'REPLAY',
    d: {
      gameId,
      rulesVersion,
      part,
      parts: parts.length,
      ...(part === 0 ? { setup } : {}),
      moves: of,
    },
  }));
}

/**
 * Puts the parts of one game at a time together again. They come in order over an ordered channel, so anything else
 * throws away what has been collected.
 */
export class ReplayInbox {
  private open: (ReplayLog & { gameId: SecretId; parts: number; next: number }) | null = null;

  /** Takes a part; gives the whole log with the last one. */
  take(d: ReplayPart): ReplayLog | null {
    if (d.part === 0 && d.setup !== undefined) {
      const { gameId, rulesVersion, setup, parts } = d;
      this.open = { gameId, rulesVersion, setup, parts, next: 0, moves: [] };
    }
    const open = this.open;
    if (
      open?.gameId !== d.gameId ||
      d.rulesVersion !== open.rulesVersion ||
      d.parts !== open.parts ||
      d.part !== open.next ||
      open.moves.length + d.moves.length > MAX_MOVES
    ) {
      this.open = null;
      return null;
    }
    open.moves.push(...d.moves);
    open.next += 1;
    if (open.next < open.parts) return null;
    this.open = null;
    const { rulesVersion, setup, moves } = open;
    return { rulesVersion, setup, moves };
  }
}
