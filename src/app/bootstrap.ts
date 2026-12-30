import { createPlatform, textPacker } from '@/platform';
import {
  connectBadges,
  connectDevice,
  followIdentity,
  recordFinishedGames,
  useAppInfoStore,
  useCapabilitiesStore,
  useHistoryStore,
  useMapStore,
  useReplayStore,
  useSessionStore,
  useSoundStore,
  useBoardStore,
  useEmoteStore,
  useRoomStore,
  useStatusStore,
} from '@/stores';
import { readRoomCode } from '@/session';
import { createSessionDeps } from './session-deps';
import { browserHistory, linkBackButton } from './history';
import { openDeviceStorage } from './storage';
import { collectVersionInfo } from './versions';

/**
 * A phone closes an app in the background without a word, so the host writes its game whenever it is hidden. Against
 * the computer the game also stands still until the app is back.
 */
function saveOnHide(): void {
  const save = () => {
    const { session } = useSessionStore.getState();
    if (session?.role === 'host') void session.saveNow();
  };
  const follow = () => {
    const { session } = useSessionStore.getState();
    if (session?.role === 'host') session.setHidden(document.visibilityState === 'hidden');
  };
  document.addEventListener('visibilitychange', () => {
    follow();
    if (document.visibilityState === 'hidden') save();
  });
  window.addEventListener('pagehide', save);
  // A game may be opened while the app is already in the background.
  useSessionStore.subscribe((now, before) => {
    if (now.session !== before.session) follow();
  });
}

/** Coming back to the app, or into the network, an online game does not wait for its next attempt (ADR-014). */
function wakeOnReturn(): void {
  const wake = () => {
    if (document.visibilityState === 'visible') useSessionStore.getState().session?.wake();
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
}

/** A shared link ends in `#join=CODE`. The part after # never reaches the web server. */
function takeInvite(): void {
  const take = () => {
    const code = readRoomCode(/^#join=(.+)$/.exec(window.location.hash)?.[1] ?? '');
    if (code === null) return;
    window.history.replaceState(window.history.state, '', window.location.href.split('#')[0]);
    if (useSessionStore.getState().session === null) useRoomStore.getState().setInvite(code);
  };
  take();
  window.addEventListener('hashchange', take);
}

/** Creates the platform and wires its events into the stores. Returns the update action. */
export function bootstrap(): { applyUpdate: () => void } {
  const platform = createPlatform();
  const status = useStatusStore.getState();

  useAppInfoStore.getState().setInfo(collectVersionInfo(platform.kind));
  status.setInstallHint(platform.install.hint());
  platform.offline.onChange((state) => {
    useStatusStore.getState().setOffline(state);
  });
  platform.updates.onUpdateAvailable(() => {
    useStatusStore.getState().setUpdateAvailable(true);
  });

  // Ask for persistent storage, then show the answer (P1-M3-T4).
  void (async () => {
    const persisted = await platform.storage.requestPersistence();
    const estimate = await platform.storage.estimate();
    useStatusStore
      .getState()
      .setStorage(persisted || (await platform.storage.isPersisted()), estimate);
  })();

  const deps = {
    ...createSessionDeps(__APP_VERSION__, __RELAY_URL__),
    history: useHistoryStore.getState(),
    replays: useReplayStore.getState(),
    drewMap: (id: string) => useMapStore.getState().maps.some((m) => m.id === id && !m.received),
    calm: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    // For browser tests of a development build: `?steady-opponent` (never in a production build).
    ...(import.meta.env.DEV && new URLSearchParams(window.location.search).has('steady-opponent')
      ? { fixedOpponent: { random: () => 0.5 } }
      : {}),
  };
  useSessionStore.getState().setDeps(deps);
  recordFinishedGames();
  followIdentity();
  void connectBadges(() => import('@/badges'));
  // Who plays here and their finished games (D-081). The app does not wait for it.
  void openDeviceStorage().then((storage) => {
    void connectDevice(storage, () => deps.randomSecretId());
    void useReplayStore.getState().load(storage, textPacker);
    void useMapStore.getState().load(
      storage,
      () => deps.randomSecretId(),
      () => deps.wallClock(),
    );
  });
  useRoomStore.getState().setMemory(platform.rooms);
  if (__RELAY_URL__ !== '') takeInvite();
  saveOnHide();
  wakeOnReturn();
  useCapabilitiesStore.getState().setScanner(platform.scanner);
  useCapabilitiesStore.getState().setScreenSleeps(platform.keepAwake.broken);
  useSoundStore.getState().setService(platform.sound);
  useBoardStore.getState().setService(platform.boardView);
  useEmoteStore.getState().setService(platform.emotes);
  // Keep the screen on while a session exists (REQ: app-lifecycle-and-keep-awake).
  useSessionStore.subscribe((state, previous) => {
    if (state.session === previous.session) return;
    if (state.session === null) platform.keepAwake.release();
    else void platform.keepAwake.acquire();
  });

  linkBackButton(browserHistory());

  return {
    applyUpdate: () => {
      // Never reload under an active session: that would drop the lobby or game.
      const session = useSessionStore.getState().session;
      if (session !== null && session.status.get() !== 'closed') return;
      void platform.updates.applyUpdate();
    },
  };
}
