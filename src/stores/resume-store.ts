import { create } from 'zustand';
import {
  HostSession,
  computerSeat,
  listSavedGames,
  loadOpponent,
  loadSavedGame,
  removeSavedGame,
  type SaveProblem,
  type SavedGameInfo,
} from '../session';
import { goOnline, wasOnline } from './online';
import { useProfileStore } from './profile-store';
import { useSessionStore } from './session-store';

type Undo = () => Promise<void>;

interface ResumeState {
  /** Unfinished games hosted on this device, last played first. */
  unfinished: readonly SavedGameInfo[];
  /** A game was just resumed and its one missing player is to be called back at once. */
  callBack: boolean;
  refresh: () => Promise<void>;
  /** Makes the saved game the current session, paused until the others are back. */
  resume: (
    gameId: string,
  ) => Promise<{ ok: true } | { ok: false; reason: SaveProblem | 'opponent' }>;
  /** True once after a resume. */
  takeCallBack: () => boolean;
  /** Forgets an unfinished game, and gives the way to have it back. */
  throwAway: (gameId: string) => Promise<Undo>;
  /** Forgets the seat in somebody else's game, and gives the way to have it back. */
  throwAwaySeat: () => Promise<Undo>;
}

/** The games this device can go on with (D-082). The session store holds the one that is being played. */
export const useResumeStore = create<ResumeState>((set, get) => ({
  unfinished: [],
  callBack: false,
  refresh: async () => {
    const { storage } = useSessionStore.getState();
    if (storage === null) return;
    try {
      const list = await listSavedGames(storage.saves);
      // The app may have closed between the win and the end of its save.
      const won = await Promise.all(list.map((g) => storage.records.get(g.gameId)));
      set({ unfinished: list.filter((_, i) => won[i] === null) });
    } catch {
      set({ unfinished: [] });
    }
  },
  resume: async (gameId) => {
    const { deps, storage, leaving } = useSessionStore.getState();
    if (deps === null || storage === null) return { ok: false, reason: 'missing' };
    try {
      // Leaving may still be writing this very game.
      await leaving;
      const saved = await loadSavedGame(storage.saves, gameId);
      if (!saved.ok) return saved;
      // The opponent's code first: without it the save stays as it is.
      const alone = computerSeat(saved.game.lobby) !== null;
      let opponent;
      if (alone) {
        try {
          opponent = await loadOpponent(deps);
        } catch {
          return { ok: false, reason: 'opponent' };
        }
      }
      if (useSessionStore.getState().session === null) {
        const saves = () => useSessionStore.getState().storage?.saves ?? null;
        const pace = useProfileStore.getState().pace ?? 'normal';
        const computer = opponent === undefined ? {} : { opponent, pace };
        const session = HostSession.resume(deps, saved, saves, computer);
        useSessionStore.setState({ session });
        const online = !alone && wasOnline(saved.game.lobby.sessionId);
        if (online) goOnline(session);
        // Nobody has to be called back to a game against the computer, and online they come by themselves.
        set({ callBack: !alone && !online });
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'damaged' };
    }
  },
  takeCallBack: () => {
    const { callBack } = get();
    if (callBack) set({ callBack: false });
    return callBack;
  },
  throwAway: async (gameId) => {
    const { storage } = useSessionStore.getState();
    if (storage === null) return () => Promise.resolve();
    const slots = await removeSavedGame(storage.saves, gameId);
    await get().refresh();
    return async () => {
      await storage.saves.put(...slots);
      await get().refresh();
    };
  },
  throwAwaySeat: async () => {
    const { rejoin, forgetSeat, keepSeat } = useSessionStore.getState();
    if (rejoin === null) return () => Promise.resolve();
    await forgetSeat(rejoin.sessionId);
    return () => keepSeat(rejoin);
  },
}));

useSessionStore.subscribe((state, previous) => {
  const opened = state.storage !== previous.storage;
  const left = state.session === null && previous.session !== null;
  if (!opened && !left) return;
  void state.leaving.then(() => useResumeStore.getState().refresh());
});
