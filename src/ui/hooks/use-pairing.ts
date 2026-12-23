import { useCallback, useEffect, useRef, useState } from 'react';
import type { PairingHandle, SessionError } from '@/session';
import { useCapabilitiesStore } from '@/stores';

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
      const release = await scanner?.hold();
      try {
        const next = await make();
        if (!next.ok) onError(next.error.code === 'REFUSED' ? next.error.reason : next.error.code);
        else if (!mounted.current) next.handle.cancel();
        else {
          opened.current = next.handle;
          setHandle(next.handle);
        }
      } catch (e) {
        onError(e instanceof Error ? e.message : String(e));
      } finally {
        release?.();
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
