import type { SecretId } from '../engine';
import type { AppStorage } from '../persistence';
import type { SessionTimers } from './deps';
import {
  otherSlot,
  packSave,
  pruneSavedGames,
  slotKey,
  type SavedGame,
  type Slot,
} from './saved-game';

export const SAVE_DEBOUNCE_MS = 250;
export const SAVE_MAX_WAIT_MS = 2_000;

export interface GameSaverOptions {
  gameId: SecretId;
  /** Looked up at every write: the storage may open after the game has begun. */
  saves: () => AppStorage['saves'] | null;
  /** The game as it stands now. */
  game: () => SavedGame;
  timers: SessionTimers;
  now: () => number;
  wallClock: () => number;
  /** The slot to write first: never the one the game was loaded from. */
  slot: Slot;
}

/**
 * Writes the host's game behind the play (docs/08-storage-and-data/game-recovery.md): one write at a time, and what
 * happens meanwhile goes into the next one. A write that fails leaves the other slot as it was, is tried again with
 * the next change, and never reaches the game.
 */
export class GameSaver {
  private timer: unknown = null;
  /** When the oldest change that is not written yet was made. */
  private since: number | null = null;
  private dirty = false;
  private writing = false;
  private done: Promise<void> = Promise.resolve();
  private over = false;
  private pruned = false;
  private slot: Slot;

  constructor(private readonly o: GameSaverOptions) {
    this.slot = o.slot;
  }

  /** Something happened: write it soon. */
  changed(): void {
    if (this.over) return;
    this.dirty = true;
    const now = this.o.now();
    this.since ??= now;
    this.stopTimer();
    this.timer = this.o.timers.setTimeout(
      () => {
        void this.flush();
      },
      Math.max(0, Math.min(SAVE_DEBOUNCE_MS, this.since + SAVE_MAX_WAIT_MS - now)),
    );
  }

  /** Writes what is not written yet, at once. Resolves when nothing is being written any more; never rejects. */
  flush(): Promise<void> {
    this.stopTimer();
    if (!this.writing && this.dirty && !this.over) {
      this.writing = true;
      this.done = this.write();
    }
    return this.done;
  }

  /** Somebody has won: there is nothing to go on with. */
  discard(): Promise<void> {
    this.over = true;
    this.stopTimer();
    this.done = this.erase(this.done);
    return this.done;
  }

  private async erase(written: Promise<void>): Promise<void> {
    await written;
    try {
      await this.o.saves()?.remove(slotKey(this.o.gameId, 'A'), slotKey(this.o.gameId, 'B'));
    } catch {
      // The list leaves out a game that is among the finished ones.
    }
  }

  private async write(): Promise<void> {
    try {
      while (this.dirty && !this.over) {
        const saves = this.o.saves();
        if (saves === null) break;
        this.dirty = false;
        this.since = null;
        await saves.put(packSave(this.o.game(), this.slot, this.o.wallClock()));
        this.slot = otherSlot(this.slot);
        if (!this.pruned) {
          this.pruned = true;
          await pruneSavedGames(saves, this.o.gameId);
        }
      }
    } catch {
      this.dirty = true;
    } finally {
      this.writing = false;
    }
  }

  private stopTimer(): void {
    if (this.timer !== null) this.o.timers.clearTimeout(this.timer);
    this.timer = null;
  }
}
