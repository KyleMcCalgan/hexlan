import { create } from 'zustand';
import type { PresetId, SecretId } from '../engine';
import type { AppStorage, RejoinEntry } from '../persistence';
import {
  ClientSession,
  HostSession,
  inspectPairingText,
  matchingPreset,
  type BotLevel,
  type SessionDeps,
  type SessionError,
} from '../session';
import { useProfileStore } from './profile-store';
import { newestRejoin, rememberSeat } from './rejoin';

export type ActiveSession = HostSession | ClientSession;

interface SessionState {
  deps: SessionDeps | null;
  /** What this device remembers. Null until it is open; nothing waits for it. */
  storage: AppStorage | null;
  session: ActiveSession | null;
  /** The name typed on the home screen, kept for the next host or join. */
  playerName: string;
  /** The seat this device can go back to in somebody else's game (D-082). */
  rejoin: RejoinEntry | null;
  /** The join screen is for that seat, not for a new game. */
  rejoining: boolean;
  /** Done when the session that was left has written its game. */
  leaving: Promise<void>;
  /** The preset the host has picked, also after changing some of its rules. Null when that is not known. */
  style: PresetId | null;
  setStyle: (style: PresetId) => void;
  setDeps: (deps: SessionDeps) => void;
  setStorage: (storage: AppStorage) => void;
  setRejoining: (rejoining: boolean) => void;
  keepSeat: (entry: RejoinEntry) => Promise<void>;
  /** Forgets a seat; an older one may take its place. */
  forgetSeat: (sessionId: string) => Promise<void>;
  setPlayerName: (name: string) => void;
  /** Creates a host session. Replaces nothing: the caller must have discarded the old one. */
  createHost: (name: string) => { ok: true } | { ok: false; error: SessionError };
  /** Starts a game against the computer at once (ADR-012). */
  playComputer: (
    level: BotLevel,
    name: string,
    botName: string,
  ) => Promise<{ ok: true } | { ok: false; error: SessionError }>;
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

/** This player's id (D-081) and the colour they chose last (D-090), for a new session. */
function ownProfile(): { playerId?: SecretId; paint?: string } {
  const { playerId, paint } = useProfileStore.getState();
  return { ...(playerId === null ? {} : { playerId }), ...(paint === null ? {} : { paint }) };
}

/** The one place the UI gets its GameSession. `src/app` supplies the real SessionDeps. */
export const useSessionStore = create<SessionState>((set, get) => ({
  deps: null,
  storage: null,
  session: null,
  playerName: '',
  rejoin: null,
  rejoining: false,
  leaving: Promise.resolve(),
  style: null,
  setStyle: (style) => {
    set({ style });
  },
  setDeps: (deps) => {
    set({ deps });
  },
  setStorage: (storage) => {
    set({ storage });
    void newestRejoin(storage, get().deps?.wallClock() ?? 0)
      .then((rejoin) => {
        if (get().rejoin === null) set({ rejoin });
      })
      .catch(() => undefined);
  },
  setRejoining: (rejoining) => {
    set({ rejoining });
  },
  keepSeat: async (entry) => {
    set({ rejoin: entry });
    // Without storage the seat is remembered until the app closes.
    await get()
      .storage?.rejoin.put(entry)
      .catch(() => undefined);
  },
  forgetSeat: async (sessionId) => {
    const { storage, deps } = get();
    if (get().rejoin?.sessionId === sessionId) set({ rejoin: null });
    try {
      await storage?.rejoin.remove(sessionId);
      const older = await newestRejoin(storage, deps?.wallClock() ?? 0);
      if (get().rejoin === null) set({ rejoin: older });
    } catch {
      // It goes when it is too old.
    }
  },
  setPlayerName: (playerName) => {
    set({ playerName });
  },
  createHost: (name) => {
    const { deps } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const created = HostSession.create(deps, {
      hostName: name,
      ...ownProfile(),
      saves: () => get().storage?.saves ?? null,
    });
    if (!created.ok) return created;
    const lobby = created.session.lobby.get();
    const style = lobby === null ? null : matchingPreset(lobby.config);
    set({ session: created.session, playerName: name, style });
    return { ok: true };
  },
  playComputer: async (level, name, botName) => {
    const { deps } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const created = await HostSession.createComputerGame(deps, {
      hostName: name,
      ...ownProfile(),
      level,
      botName,
      saves: () => get().storage?.saves ?? null,
    });
    if (!created.ok) return created;
    const { session } = created;
    // A second tap while the opponent was loading: the first game stands.
    const started = get().session === null ? await session.start() : null;
    if (started?.ok !== true || get().session !== null) {
      void session.leave();
      return started?.ok === false ? started : { ok: true };
    }
    set({ session, style: null });
    return { ok: true };
  },
  join: async (offerText, name, options) => {
    const { deps, rejoin } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    // A host with an open lobby is not waiting for the old seat: there this is an ordinary join.
    const offer = inspectPairingText(offerText, 'offer');
    const joined = await ClientSession.join(deps, {
      offerText,
      name,
      ...ownProfile(),
      ...(options?.rejoin === true && rejoin !== null && offer.ok && offer.rejoin
        ? { rejoin: { sessionId: rejoin.sessionId, seatToken: rejoin.seatToken } }
        : {}),
    });
    if (!joined.ok) return joined;
    const session = joined.session;
    set({ session, playerName: name });
    rememberSeat(
      session,
      () => deps.wallClock(),
      (entry) => void get().keepSeat(entry),
      (sessionId) => void get().forgetSeat(sessionId),
    );
    return { ok: true };
  },
  discard: () => {
    const { session } = get();
    set({ session: null, style: null, leaving: session?.leave() ?? Promise.resolve() });
  },
}));
