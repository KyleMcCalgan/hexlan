import type { KeepAwakeService } from './types';

interface WakeLockSentinelLike {
  release(): Promise<void>;
}

/**
 * Keeps the screen on while a game session exists (docs/07-platforms-and-distribution/
 * app-lifecycle-and-keep-awake.md). The lock is dropped by the browser when the page is hidden,
 * so it is requested again when the page becomes visible. Unsupported browsers do nothing.
 */
export function createKeepAwake(): KeepAwakeService {
  let wanted = false;
  let sentinel: WakeLockSentinelLike | null = null;
  const api = (): { request(type: 'screen'): Promise<WakeLockSentinelLike> } | undefined =>
    (
      navigator as unknown as {
        wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
      }
    ).wakeLock;

  const request = async (): Promise<void> => {
    if (!wanted || sentinel !== null) return;
    try {
      sentinel = (await api()?.request('screen')) ?? null;
    } catch {
      sentinel = null;
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      sentinel = null;
      void request();
    }
  });
  return {
    supported: api() !== undefined,
    async acquire() {
      wanted = true;
      await request();
      return sentinel !== null;
    },
    release() {
      wanted = false;
      const held = sentinel;
      sentinel = null;
      void held?.release().catch(() => undefined);
    },
  };
}
