import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, type HostSession } from '../session';
import { useRoomStore } from './room-store';
import { useScreenStore } from './screen-store';
import { useSessionStore } from './session-store';

/** 32-bit numbers divide evenly enough among 31 characters. */
function newRoom(): { code: string; key: string } | null {
  const { deps } = useSessionStore.getState();
  if (deps === null) return null;
  const code = Array.from({ length: ROOM_CODE_LENGTH }, () =>
    ROOM_CODE_ALPHABET.charAt(deps.random32() % ROOM_CODE_ALPHABET.length),
  ).join('');
  return { code, key: deps.randomSecretId() };
}

/**
 * Opens this device's room for the session, or tries again. A device keeps its code, so that friends can use the same
 * link every time and find their way back into a resumed game.
 */
export function goOnline(session: HostSession, fresh = false): void {
  const { memory } = useRoomStore.getState();
  const own = (fresh ? null : memory?.get().own) ?? newRoom();
  if (own === null) return;
  memory?.set({ own, hosted: session.lobby.get()?.sessionId ?? null });
  session.openRoom(own);
}

/** Whether the saved game with this session id was last played online. */
export const wasOnline = (sessionId: string): boolean =>
  useSessionStore.getState().deps?.online !== undefined &&
  useRoomStore.getState().memory?.get().hosted === sessionId;

/** Back to the seat in somebody else's game: online at once, otherwise by scanning the host's code. */
export function rejoinGame(): void {
  const { rejoin, setRejoining, joinRoom, playerName } = useSessionStore.getState();
  setRejoining(true);
  const joined = useRoomStore.getState().memory?.get().joined;
  if (joined !== undefined && joined !== null && joined.sessionId === rejoin?.sessionId)
    joinRoom(joined.code, playerName.trim());
  useScreenStore.getState().navigate('join');
}
