import type { RoomMemory, RoomMemoryService } from './types';

const KEY = 'hexlan.online';
const NOTHING: RoomMemory = { own: null, hosted: null, joined: null };

const text = (value: unknown): value is string => typeof value === 'string' && value.length < 100;

/** Only what this app wrote itself is taken; anything else counts as nothing. */
function read(raw: string | null): RoomMemory {
  if (raw === null) return NOTHING;
  const { own, hosted, joined } = JSON.parse(raw) as Partial<Record<keyof RoomMemory, unknown>>;
  const o = own as Partial<Record<'code' | 'key', unknown>> | null | undefined;
  const j = joined as Partial<Record<'code' | 'sessionId', unknown>> | null | undefined;
  return {
    own: text(o?.code) && text(o.key) ? { code: o.code, key: o.key } : null,
    hosted: text(hosted) ? hosted : null,
    joined: text(j?.code) && text(j.sessionId) ? { code: j.code, sessionId: j.sessionId } : null,
  };
}

/** `localStorage` can be missing or refuse. Then the rooms are only remembered until the app closes. */
export function createRoomMemory(): RoomMemoryService {
  let memory = NOTHING;
  try {
    memory = read(localStorage.getItem(KEY));
  } catch {
    // Nothing remembered; see above.
  }
  return {
    get: () => memory,
    set(change) {
      memory = { ...memory, ...change };
      try {
        localStorage.setItem(KEY, JSON.stringify(memory));
      } catch {
        // Not remembered; see above.
      }
    },
  };
}
