import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoomMemory } from './room-memory';

const store = (start: string | null) => {
  let value = start;
  vi.stubGlobal('localStorage', {
    getItem: () => value,
    setItem: (_: string, next: string) => {
      value = next;
    },
  });
};

describe('room memory', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('remembers the rooms and changes only what it is given', () => {
    store(null);
    createRoomMemory().set({ own: { code: 'ABC234', key: 'k' } });
    createRoomMemory().set({ hosted: 's' });
    expect(createRoomMemory().get()).toEqual({
      own: { code: 'ABC234', key: 'k' },
      hosted: 's',
      joined: null,
    });
  });

  it.each(['not json', 'null', '{"own":{"code":5},"joined":"x","hosted":[]}'])(
    'takes damaged memory as none: %s',
    (raw) => {
      store(raw);
      expect(createRoomMemory().get()).toEqual({ own: null, hosted: null, joined: null });
    },
  );

  it('works without localStorage, until the app closes', () => {
    vi.stubGlobal('localStorage', undefined);
    const memory = createRoomMemory();
    memory.set({ hosted: 's' });
    expect(memory.get().hosted).toBe('s');
  });
});
