import { create } from 'zustand';
import type { PresetId, ScenarioId, SecretId } from '../engine';
import type { AppStorage, RejoinEntry } from '../persistence';
import type { ShownBadge } from '../protocol';
import {
  ClientSession,
  HostSession,
  computerSeat,
  inspectPairingText,
  matchingPreset,
  paintOf,
  seasConfig,
  type BotLevel,
  type Daily,
  type SessionDeps,
  type SessionError,
} from '../session';
import { useBadgeStore } from './badge-store';
import { useDailyStore } from './daily-store';
import { useProfileStore } from './profile-store';
import { newestRejoin, rememberSeat } from './rejoin';
import { useRoomStore } from './room-store';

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
  /**
   * Starts a game against the computer (ADR-012), or with `lobby` only opens its lobby, for the rules and the map.
   * `scenario` plays the Seas rules; `daily` makes it a try at that day's island. While one is being opened, another call gets that one. Nothing is
   * opened when `wanted` says no by then.
   */
  playComputer: (
    level: BotLevel,
    name: string,
    botName: string,
    options?: {
      lobby?: boolean;
      wanted?: () => boolean;
      daily?: Daily;
      scenario?: ScenarioId | null;
    },
  ) => Promise<Done>;
  /**
   * After a game against the computer: a new one with the same opponent, rules, map and seats, or the next try at the
   * daily island. `botName` is what the opponent of that day is called.
   */
  playAgain: (next?: { daily: Daily; botName: string }) => Promise<Done>;
  /** Starts joining from the host's offer text. The answer is on the returned session. */
  join: (
    offerText: string,
    name: string,
    options?: { rejoin?: boolean },
  ) => Promise<{ ok: true } | { ok: false; error: SessionError }>;
  /** Joins the room with this code on the internet (ADR-014), in the seat this player had in its game if any. */
  joinRoom: (code: string, name: string) => Done;
  /** Forgets the session (after it closed, or when the user backs out of joining). */
  discard: () => void;
}

type Done = { ok: true } | { ok: false; error: SessionError };

const NO_DEPS: SessionError = { code: 'REFUSED', reason: 'NOT_CONFIGURED' };
/** The game against the computer that is being opened, so that a double tap starts one. */
let opening: Promise<Done> | null = null;

/** This player's id (D-081), the colour they chose last (D-090) and their badges (D-111), for a new session. */
function ownProfile(): { playerId?: SecretId; paint?: string; badges?: ShownBadge[] } {
  const { playerId, paint } = useProfileStore.getState();
  const { shown } = useBadgeStore.getState();
  return {
    ...(playerId === null ? {} : { playerId }),
    ...(paint === null ? {} : { paint }),
    ...(shown.length === 0 ? {} : { badges: [...shown] }),
  };
}

/** A scenario of the Seas rules, as a game against the computer offers it. */
const seasRules = (scenario: ScenarioId | null | undefined) =>
  scenario == null
    ? {}
    : {
        config: { ...seasConfig(scenario, 2), tradeMode: 'bankOnly' as const, turnTimer: false },
      };

const dailyRules = (daily: Daily | undefined) =>
  daily === undefined ? {} : { config: daily.config, seed: daily.seed };

/** A try counts from its start, so that giving up does not hide one. */
function noteTry(session: HostSession, daily: Daily | undefined): void {
  const id = session.playedGame();
  if (daily !== undefined && id !== null) useDailyStore.getState().began(daily.date, id);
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
  playComputer: (level, name, botName, options = {}) => {
    opening ??= (async (): Promise<Done> => {
      const { deps } = get();
      if (deps === null) return { ok: false, error: NO_DEPS };
      const created = await HostSession.createComputerGame(deps, {
        hostName: name,
        ...ownProfile(),
        level,
        botName,
        ...seasRules(options.scenario),
        ...dailyRules(options.daily),
        pace: useProfileStore.getState().pace ?? 'normal',
        saves: () => get().storage?.saves ?? null,
      });
      if (!created.ok) return created;
      const { session } = created;
      const stale = () => get().session !== null || options.wanted?.() === false;
      let started: Awaited<ReturnType<HostSession['start']>> = { ok: true };
      if (!stale() && options.lobby !== true) started = await session.start();
      if (!started.ok || stale()) {
        void session.leave();
        return started;
      }
      noteTry(session, options.daily);
      const lobby = session.lobby.get();
      set({
        session,
        playerName: name,
        style: lobby === null || options.lobby !== true ? null : 'twoPlayer',
      });
      return { ok: true };
    })().finally(() => {
      opening = null;
    });
    return opening;
  },
  playAgain: (next) => {
    opening ??= (async (): Promise<Done> => {
      const { deps, session: old } = get();
      if (deps === null || old?.role !== 'host') return { ok: false, error: NO_DEPS };
      const lobby = old.lobby.get();
      const bot = lobby === null ? null : computerSeat(lobby);
      const me = lobby?.seats.find((s) => s.isHost);
      const other = lobby?.seats.find((s) => s.seat === bot?.seat);
      if (lobby === null || bot === null || !me?.colour || !other?.colour)
        return { ok: false, error: NO_DEPS };
      const created = await HostSession.createComputerGame(deps, {
        hostName: me.name,
        ...ownProfile(),
        paint: paintOf({ colour: me.colour, paint: me.paint }),
        level: next?.daily.level ?? bot.level,
        botName: next?.botName ?? other.name,
        ...(next === undefined || next.daily.level === bot.level
          ? { botPaint: paintOf({ colour: other.colour, paint: other.paint }) }
          : {}),
        ...(next === undefined ? { config: lobby.config } : dailyRules(next.daily)),
        pace: useProfileStore.getState().pace ?? 'normal',
        saves: () => get().storage?.saves ?? null,
      });
      if (!created.ok) return created;
      const { session } = created;
      const started = await session.start();
      if (!started.ok || get().session !== old) {
        void session.leave();
        return started;
      }
      noteTry(session, next?.daily);
      // The new one takes its place at once, so that no screen finds itself without a game.
      set({ session, leaving: old.leave() });
      return { ok: true };
    })().finally(() => {
      opening = null;
    });
    return opening;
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
  joinRoom: (code, name) => {
    const { deps, rejoin } = get();
    if (deps === null) return { ok: false, error: NO_DEPS };
    const { memory } = useRoomStore.getState();
    const before = memory?.get().joined;
    const known = rejoin !== null && before?.code === code && before.sessionId === rejoin.sessionId;
    const joined = ClientSession.joinRoom(deps, {
      code,
      name,
      ...ownProfile(),
      ...(known ? { rejoin: { sessionId: rejoin.sessionId, seatToken: rejoin.seatToken } } : {}),
    });
    if (!joined.ok) return joined;
    const { session } = joined;
    set({ session, playerName: name });
    rememberSeat(
      session,
      () => deps.wallClock(),
      (entry) => {
        memory?.set({ joined: { code, sessionId: entry.sessionId } });
        void get().keepSeat(entry);
      },
      (sessionId) => void get().forgetSeat(sessionId),
    );
    return { ok: true };
  },
  discard: () => {
    const { session } = get();
    set({ session: null, style: null, leaving: session?.leave() ?? Promise.resolve() });
  },
}));
