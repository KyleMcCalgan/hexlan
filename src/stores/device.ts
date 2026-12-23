import type { SecretId } from '../engine';
import type { AppStorage, Profile } from '../persistence';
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
    if (profile.colour === null && saved.colour !== null) profile.setColour(saved.colour);
  }
  profile.setPlayerId(saved?.playerId ?? newId());

  const save = () => {
    const { playerId, colour } = useProfileStore.getState();
    // Nothing is written over a profile that could not be read.
    if (playerId === null || !readable) return;
    const name = useSessionStore.getState().playerName.slice(0, 80);
    storage.profile.put({ key: 'me', playerId, name, colour }).catch(() => undefined);
  };
  save();
  useProfileStore.subscribe(save);
  useSessionStore.subscribe((now, before) => {
    if (now.playerName !== before.playerName) save();
  });
  await useHistoryStore.getState().load(storage);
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
