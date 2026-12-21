import { create } from 'zustand';
import { ClientSession, HostSession, type SessionDeps, type SessionError } from '../session';

export type ActiveSession = HostSession | ClientSession;

interface SessionState {
  deps: SessionDeps | null;
  session: ActiveSession | null;
  /** The name typed on the home screen, kept for the next host or join. */
  playerName: string;
  setDeps: (deps: SessionDeps) => void;
  setPlayerName: (name: string) => void;
  /** Creates a host session. Replaces nothing: the caller must have discarded the old one. */
  createHost: (name: string) => { ok: true } | { ok: false; error: SessionError };
  /** Starts joining from the host's offer text. The answer is on the returned session. */
  join: (
    offerText: string,
    name: string,
  ) => Promise<{ ok: true } | { ok: false; error: SessionError }>;
  /** Forgets the session (after it closed, or when the user backs out of joining). */
  discard: () => void;
}

const NO_DEPS: SessionError = { code: 'REFUSED', reason: 'NOT_CONFIGURED' };

/** The one place the UI gets its GameSession. `src/app` supplies the real SessionDeps. */
export const useSessionStore = create<SessionState>((set, get) => ({
  deps: null,
  session: null,
  playerName: '',
  setDeps: (deps) => {
    set({ deps });
  },
  setPlayerName: (playerName) => {
    set({ playerName });
  },
  createHost: (name) => {
    const { deps } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const created = HostSession.create(deps, { hostName: name });
    if (!created.ok) return created;
    set({ session: created.session, playerName: name });
    return { ok: true };
  },
  join: async (offerText, name) => {
    const { deps } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const joined = await ClientSession.join(deps, { offerText, name });
    if (!joined.ok) return joined;
    set({ session: joined.session, playerName: name });
    return { ok: true };
  },
  discard: () => {
    const { session } = get();
    if (session !== null && session.status.get() !== 'closed') void session.leave();
    set({ session: null });
  },
}));
