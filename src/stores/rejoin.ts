import type { AppStorage, RejoinEntry } from '../persistence';
import type { ClientSession } from '../session';

/** A seat nobody has come back to for this long is forgotten. */
export const REJOIN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** The seat this device can go back to: the one played last. Entries that are too old go. */
export async function newestRejoin(
  storage: AppStorage | null,
  now: number,
): Promise<RejoinEntry | null> {
  if (storage === null) return null;
  const all = await storage.rejoin.all();
  const old = all.filter((e) => now - e.savedAt > REJOIN_MAX_AGE_MS);
  if (old.length > 0) await storage.rejoin.remove(...old.map((e) => e.sessionId));
  return all.filter((e) => !old.includes(e)).sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;
}

/**
 * Remembers this player's seat from the start of the game until somebody has won (D-082). It stays when the
 * connection is lost, when the host closes the game and when the player leaves: the host can always go on with it.
 */
export function rememberSeat(
  session: ClientSession,
  now: () => number,
  keep: (entry: RejoinEntry) => void,
  forget: (sessionId: string) => void,
): void {
  let last: RejoinEntry | null = null;
  session.status.subscribe((status) => {
    if (status === 'playing' || status === 'paused') {
      const record = session.rejoinRecord;
      if (record === null) return;
      const hostName =
        session.lobby.get()?.seats.find((s) => s.isHost)?.name ??
        session.game.get()?.seats.s0?.name ??
        '';
      last = { ...record, hostName, savedAt: now() };
      keep(last);
    } else if (last !== null && status === 'ended') {
      forget(last.sessionId);
      last = null;
    } else if (last !== null && status === 'closed') {
      if (session.closeReason.get()?.kind === 'kicked') forget(last.sessionId);
      else keep({ ...last, savedAt: now() });
      last = null;
    }
  });
}
