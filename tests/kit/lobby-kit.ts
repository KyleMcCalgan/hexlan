import { RULES_VERSION, presetConfig, type GameConfig, type SeatId } from '../../src/engine';
import {
  PROTOCOL_VERSION,
  closePairing,
  createLobby,
  join,
  openPairing,
  setReady,
  type HelloInput,
  type HostLobby,
  type LobbyResult,
} from '../../src/protocol';

export const SESSION_ID = 'AAAAAAAAAAAAAAAAAAAAAA';
export const SEED = 'seed-for-tests-0001';

/** A valid 22-character seat token (the real ones come from a secure RNG). */
export function token(n: number): string {
  return `tok${String(n).padStart(19, '0')}`;
}

export function hello(name: string, over: Partial<HelloInput> = {}): HelloInput {
  return {
    appVersion: '0.0.0',
    rulesVersion: RULES_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    name,
    ...over,
  };
}

/** Unwraps a successful result or fails the test with the error. */
export function must<V>(r: LobbyResult<V>): Extract<LobbyResult<V>, { ok: true }> {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.error)}`);
  return r;
}

export function newLobby(
  config: GameConfig = presetConfig('standard', 3),
  hostName = 'Host',
): HostLobby {
  const r = createLobby({ sessionId: SESSION_ID, hostName, config });
  if (!r.ok) throw new Error(`createLobby failed: ${r.error.code}`);
  return r.host;
}

/** Opens a pairing and joins one client; returns the new host state and the seat. */
export function joinClient(
  host: HostLobby,
  name: string,
  n: number,
): { host: HostLobby; seat: SeatId } {
  const opened = must(openPairing(host, 's0'));
  const joined = must(join(opened.host, hello(name), token(n)));
  return { host: joined.host, seat: joined.value };
}

/** Joins clients until every seat is taken. */
export function fillLobby(host: HostLobby): HostLobby {
  let h = host;
  let n = 1;
  while (h.lobby.seats.some((s) => s.state === 'empty')) {
    h = joinClient(h, `Player ${n}`, n).host;
    n++;
  }
  return h;
}

export function readyAll(host: HostLobby): HostLobby {
  let h = host;
  for (const s of h.lobby.seats) {
    if (s.state !== 'empty') h = must(setReady(h, s.seat, true, h.lobby.configVersion)).host;
  }
  return h;
}

export { closePairing };
