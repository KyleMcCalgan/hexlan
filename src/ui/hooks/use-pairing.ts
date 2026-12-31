import { useCallback, useEffect, useRef, useState } from 'react';
import type { Observable, PairingHandle, SessionError } from '@/session';
import { useCapabilitiesStore } from '@/stores';

/**
 * Lets go of the camera once pairing is over, one way or the other. Until then it stays on: an iPhone may cut the
 * connections to other devices in the room without it (docs/04-networking/webrtc-architecture.md, pairing mode).
 */
export function releaseAfter<T>(
  phase: Observable<T>,
  pairing: (now: T) => boolean,
  release: () => void,
): void {
  if (!pairing(phase.get())) {
    release();
    return;
  }
  const off = phase.subscribe((now) => {
    if (pairing(now)) return;
    off();
    release();
  });
}

type Opened = { ok: true; handle: PairingHandle } | { ok: false; error: SessionError };

/**
 * Making a code for one player, in the lobby and in a paused game. The camera is held while the code is made,
 * because browsers only put real local addresses in it then (docs/04-networking/ice-and-connectivity.md).
 */
export function usePairing() {
  const scanner = useCapabilitiesStore((s) => s.scanner);
  const [handle, setHandle] = useState<PairingHandle | null>(null);
  const [preparing, setPreparing] = useState(false);
  const mounted = useRef(true);
  const opened = useRef<PairingHandle | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // A pairing whose screen is gone would block the next one until it expired.
      opened.current?.cancel();
    };
  }, []);

  const open = useCallback(
    async (make: () => Promise<Opened>, onError: (reason: string) => void) => {
      setHandle(null);
      setPreparing(true);
      const release = (await scanner?.hold()) ?? (() => undefined);
      let kept = false;
      try {
        const next = await make();
        if (next.ok) {
          kept = true;
          releaseAfter(
            next.handle.phase,
            (now) => now === 'offer_ready' || now === 'connecting',
            release,
          );
        }
        if (!next.ok) onError(next.error.code === 'REFUSED' ? next.error.reason : next.error.code);
        else if (!mounted.current) next.handle.cancel();
        else {
          opened.current = next.handle;
          setHandle(next.handle);
        }
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!kept) release();
        setPreparing(false);
      }
    },
    [scanner],
  );
  const close = useCallback(() => {
    setHandle(null);
  }, []);
  return { handle, preparing, open, close };
}
