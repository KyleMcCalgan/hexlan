import {
  PeerLink,
  RelayGuest,
  RelayRoom,
  type PeerConnectionLike,
  type RelayDeps,
  type RelaySocket,
} from '@/transport';
import type { SecretId } from '@/engine';
import type { SessionDeps } from '@/session';

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Unpadded base64url of the bytes. */
function base64url(bytes: Uint8Array): string {
  let out = '';
  let acc = 0;
  let bits = 0;
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      out += ALPHABET.charAt((acc >>> bits) & 63);
    }
    acc &= (1 << bits) - 1;
  }
  if (bits > 0) out += ALPHABET.charAt((acc << (6 - bits)) & 63);
  return out;
}

/**
 * The real SessionDeps: WebRTC links, secure randomness, the monotonic clock and timers. `relayUrl` is where online
 * play goes (ADR-014); an app built without one has no online play.
 */
export function createSessionDeps(appVersion: string, relayUrl = ''): SessionDeps {
  const timers = {
    setTimeout: (fn: () => void, ms: number): unknown => window.setTimeout(fn, ms),
    clearTimeout: (handle: unknown): void => {
      window.clearTimeout(handle as number);
    },
    setInterval: (fn: () => void, ms: number): unknown => window.setInterval(fn, ms),
    clearInterval: (handle: unknown): void => {
      window.clearInterval(handle as number);
    },
  };
  const relay: RelayDeps = {
    url: relayUrl.replace(/\/$/, ''),
    // Only the narrow part of a WebSocket is used; the DOM type has stricter handler signatures.
    openSocket: (url, protocols) => new WebSocket(url, protocols) as unknown as RelaySocket,
    timers,
    now: () => performance.now(),
  };
  return {
    ...(relayUrl === ''
      ? {}
      : {
          online: {
            openRoom: (options) => new RelayRoom(relay, options),
            joinRoom: (code) => new RelayGuest(relay, code),
          },
        }),
    createLink: () =>
      new PeerLink({
        // PeerConnectionLike is the narrow slice PeerLink uses; the DOM type is a structural superset
        // with stricter handler signatures, hence the cast (same as the real-browser loopback test).
        createPeerConnection: (config) =>
          new RTCPeerConnection(config) as unknown as PeerConnectionLike,
        timers: { setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout },
        now: () => performance.now(),
      }),
    now: () => performance.now(),
    wallClock: () => Date.now(),
    timers,
    random32: () => new DataView(randomBytes(4).buffer).getUint32(0),
    randomSecretId: (): SecretId => base64url(randomBytes(16)),
    randomUuid: () => crypto.randomUUID(),
    randomSeed: () => base64url(randomBytes(9)),
    appVersion,
    loadBot: () => import('@/bot'),
  };
}
