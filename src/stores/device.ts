import type { BadgeId } from '../badges';
import type { SeatId, SecretId } from '../engine';
import type { AppStorage, Profile } from '../persistence';
import { CLASSIC_PAINT, type HostSession } from '../session';
import { useBadgeStore } from './badge-store';
import { useDailyStore } from './daily-store';
import { useFlightStore } from './flight-store';
import { useHistoryStore } from './history-store';
import { useProfileStore } from './profile-store';
import { useSessionStore } from './session-store';

/**
 * Connects the stores to the device's storage (D-081): reads who plays here and the finished games, then keeps both
 * up to date. The app runs from the start and without it; if anything fails, things are only remembered until the
 * app closes. `newId` makes the player's id the first time.
 */
export async function connectDevice(storage: AppStorage, newId: () => SecretId): Promise<void> {
  useSessionStore.getState().setStorage(storage);
  const flight = useFlightStore.getState().load(storage);
  let saved: Profile | null = null;
  let readable = true;
  try {
    saved = await storage.profile.get('me');
  } catch {
    readable = false;
  }
  const profile = useProfileStore.getState();
  if (saved !== null) {
    // What the player has done while this was loading is newer.
    if (useSessionStore.getState().playerName === '')
      useSessionStore.getState().setPlayerName(saved.name);
    const paint = saved.paint ?? (saved.colour === null ? null : CLASSIC_PAINT[saved.colour]);
    if (profile.paint === null && paint !== null) profile.setPaint(paint);
    if (profile.opponent === null && saved.opponent !== undefined)
      profile.setOpponent(saved.opponent);
    if (useBadgeStore.getState().picks === null && saved.badges !== undefined)
      // An app that knows more badges may have written this; what this one does not know shows nothing.
      useBadgeStore.getState().setPicks(saved.badges as BadgeId[]);
    if (profile.pace === null && saved.pace !== undefined) profile.setPace(saved.pace);
  }
  profile.setPlayerId(saved?.playerId ?? newId());

  const save = () => {
    const { playerId, paint, opponent, pace } = useProfileStore.getState();
    // Nothing is written over a profile that could not be read.
    if (playerId === null || !readable) return;
    const { picks } = useBadgeStore.getState();
    const name = useSessionStore.getState().playerName.slice(0, 80);
    const mine = { key: 'me', playerId, name, colour: null } as const;
    const chosen = {
      ...(paint === null ? {} : { paint }),
      ...(opponent === null ? {} : { opponent }),
      ...(pace === null ? {} : { pace }),
      ...(picks === null ? {} : { badges: [...picks] }),
    };
    storage.profile.put({ ...mine, ...chosen }).catch(() => undefined);
  };
  save();
  useProfileStore.subscribe(save);
  useBadgeStore.subscribe((now, before) => {
    if (now.picks !== before.picks) save();
  });
  useSessionStore.subscribe((now, before) => {
    if (now.playerName !== before.playerName) save();
  });
  // The badges are first counted once the games are there: by then the best flight is too. It never fails.
  await flight;
  void useDailyStore.getState().load(storage);
  await useHistoryStore.getState().load(storage);
}

/**
 * The host can tell this phone who it is (D-083): in the lobby by saying so, or by calling it back into the seat of a
 * running game. A phone that has lost its storage takes its old id again, and with it the score. In a running game
 * only a phone without any finished game does: somebody else's phone may be standing in.
 */
export function followIdentity(): void {
  useSessionStore.subscribe((now, before) => {
    const { session } = now;
    if (session === before.session || session?.role !== 'client') return;
    session.lobby.subscribe((lobby) => {
      const given = lobby?.seats.find((s) => s.seat === session.mySeat.get())?.playerId;
      const { playerId, setPlayerId } = useProfileStore.getState();
      if (given === undefined || playerId === null || given === playerId) return;
      const { games, durable, relink } = useHistoryStore.getState();
      const fresh = durable !== null && games.length === 0;
      if (session.game.get() !== null && !fresh) return;
      if (relink(playerId, given)) setPlayerId(given);
    });
  });
}

/** The host says that the player in a seat is somebody from earlier games. False when that cannot be. */
export function linkPlayer(session: HostSession, seat: SeatId, playerId: SecretId): boolean {
  const lobby = session.lobby.get();
  const now = lobby?.seats.find((s) => s.seat === seat)?.playerId;
  if (now === undefined || lobby?.status !== 'open') return false;
  if (lobby.seats.some((s) => s.playerId === playerId)) return false;
  return useHistoryStore.getState().relink(now, playerId) && session.linkPlayer(seat, playerId).ok;
}

/** Keeps every game that is won while it is on this device. */
export function recordFinishedGames(): void {
  useSessionStore.subscribe((now, before) => {
    if (now.session === before.session || now.session === null) return;
    now.session.summary.subscribe((summary) => {
      if (summary !== null) void useHistoryStore.getState().add([summary.record]);
    });
  });
}
