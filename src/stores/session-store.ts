import { create } from 'zustand';
import type { SecretId, SeatId } from '../engine';
import type { AppStorage } from '../persistence';
import { ClientSession, HostSession, type SessionDeps, type SessionError } from '../session';
import { useProfileStore } from './profile-store';

export type ActiveSession = HostSession | ClientSession;

/** What a client needs to take its seat back after a drop. Memory only until persistence exists. */
export interface RejoinRecord {
  sessionId: string;
  seat: SeatId;
  seatToken: SecretId;
}

interface SessionState {
  deps: SessionDeps | null;
  /** What this device remembers. Null until it is open; nothing waits for it. */
  storage: AppStorage | null;
  session: ActiveSession | null;
  /** The name typed on the home screen, kept for the next host or join. */
  playerName: string;
  /** Set while a client has a game it can rejoin. */
  rejoin: RejoinRecord | null;
  setDeps: (deps: SessionDeps) => void;
  setStorage: (storage: AppStorage) => void;
  setPlayerName: (name: string) => void;
  /** Creates a host session. Replaces nothing: the caller must have discarded the old one. */
  createHost: (name: string) => { ok: true } | { ok: false; error: SessionError };
  /** Starts joining from the host's offer text. The answer is on the returned session. */
  join: (
    offerText: string,
    name: string,
    options?: { rejoin?: boolean },
  ) => Promise<{ ok: true } | { ok: false; error: SessionError }>;
  /** Forgets the session (after it closed, or when the user backs out of joining). */
  discard: () => void;
}

const NO_DEPS: SessionError = { code: 'REFUSED', reason: 'NOT_CONFIGURED' };

/** This player's id for a new session (D-081). */
function ownId(): { playerId?: SecretId } {
  const { playerId } = useProfileStore.getState();
  return playerId === null ? {} : { playerId };
}

/** Asks for the colour this player chose last, once in the lobby and only if nobody has it. */
function wearColour(session: ActiveSession): void {
  const { colour } = useProfileStore.getState();
  if (colour === null) return;
  let done = false;
  const ask = () => {
    if (done || session.status.get() !== 'lobby') return;
    done = true;
    if (session.lobby.get()?.seats.some((s) => s.colour === colour) !== false) return;
    void session.setProfile({ colour });
  };
  ask();
  session.status.subscribe(ask);
}

/** The one place the UI gets its GameSession. `src/app` supplies the real SessionDeps. */
export const useSessionStore = create<SessionState>((set, get) => ({
  deps: null,
  storage: null,
  session: null,
  playerName: '',
  rejoin: null,
  setDeps: (deps) => {
    set({ deps });
  },
  setStorage: (storage) => {
    set({ storage });
  },
  setPlayerName: (playerName) => {
    set({ playerName });
  },
  createHost: (name) => {
    const { deps } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const created = HostSession.create(deps, { hostName: name, ...ownId() });
    if (!created.ok) return created;
    set({ session: created.session, playerName: name });
    wearColour(created.session);
    return { ok: true };
  },
  join: async (offerText, name, options) => {
    const { deps, rejoin } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const joined = await ClientSession.join(deps, {
      offerText,
      name,
      ...ownId(),
      ...(options?.rejoin === true && rejoin !== null
        ? { rejoin: { sessionId: rejoin.sessionId, seatToken: rejoin.seatToken } }
        : {}),
    });
    if (!joined.ok) return joined;
    const session = joined.session;
    set({ session, playerName: name });
    wearColour(session);
    // Remember the seat while a game runs; forget it when the player chose to leave or was removed.
    session.status.subscribe((status) => {
      if (status === 'playing' || status === 'paused') {
        const record = session.rejoinRecord;
        if (record !== null) set({ rejoin: record });
      } else if (status === 'closed') {
        const kind = session.closeReason.get()?.kind;
        if (kind === 'left' || kind === 'kicked' || kind === 'host_closed') set({ rejoin: null });
      } else if (status === 'ended') {
        set({ rejoin: null });
      }
    });
    return { ok: true };
  },
  discard: () => {
    const { session } = get();
    if (session !== null && session.status.get() !== 'closed') void session.leave();
    set({ session: null });
  },
}));
