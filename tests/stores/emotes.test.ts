import { beforeEach, describe, expect, it } from 'vitest';
import { mutedIn, useEmoteStore } from '../../src/stores';

const store = () => useEmoteStore.getState();
beforeEach(() => {
  useEmoteStore.setState({ service: null, on: true, muted: { game: '', seats: [] } });
});

describe('what this phone shows of emotes', () => {
  it('starts as the phone remembers it, and tells the phone what changes', () => {
    let on = false;
    store().setService({ on: () => on, setOn: (next) => (on = next) });
    expect(store().on).toBe(false);
    store().setOn(true);
    expect(store().on).toBe(true);
    expect(on).toBe(true);
  });

  it('mutes single players, and only in this game', () => {
    store().setMuted('one', 's1', true);
    store().setMuted('one', 's2', true);
    store().setMuted('one', 's2', true);
    expect(mutedIn(store(), 'one')).toEqual(['s1', 's2']);
    store().setMuted('one', 's1', false);
    expect(mutedIn(store(), 'one')).toEqual(['s2']);
    expect(mutedIn(store(), 'two')).toEqual([]);
    store().setMuted('two', 's3', true);
    expect(mutedIn(store(), 'two')).toEqual(['s3']);
  });
});
