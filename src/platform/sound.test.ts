import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSound } from './sound';

const stored = new Map<string, string>();
const contexts: FakeContext[] = [];
let started = 0;
let fetched = 0;

class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  out = { gain: { value: 1 }, connect: vi.fn() };
  sources: { connect: ReturnType<typeof vi.fn> }[] = [];
  constructor() {
    contexts.push(this);
  }
  createGain() {
    return this.out;
  }
  createBufferSource() {
    const source = {
      buffer: null,
      connect: vi.fn(),
      start: () => {
        started += 1;
      },
    };
    this.sources.push(source);
    return source;
  }
  decodeAudioData() {
    return Promise.resolve({ sampleRate: 32000, getChannelData: () => new Float32Array([0, 0.5]) });
  }
  resume() {
    return Promise.resolve();
  }
}

/** Lets the loading of a sound finish. */
const loaded = () => new Promise((done) => setTimeout(done, 0));

beforeEach(() => {
  stored.clear();
  contexts.length = 0;
  started = 0;
  fetched = 0;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('fetch', () => {
    fetched += 1;
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the volume of the sounds (PF-02)', () => {
  it('is full on a phone that has never chosen', () => {
    expect(createSound().volume()).toBe(1);
  });

  it('starts at silent on a phone that had sound off, until a volume is chosen', () => {
    stored.set('hexlan.sound', 'off');
    expect(createSound().volume()).toBe(0);
    stored.set('hexlan.volume', '0.5');
    expect(createSound().volume()).toBe(0.5);
  });

  it('is remembered', () => {
    createSound().setVolume(0.35);
    expect(createSound().volume()).toBe(0.35);
  });

  it('ignores nonsense and keeps inside its ends', () => {
    for (const value of ['', ' ', 'loud', 'NaN', 'Infinity']) {
      stored.set('hexlan.volume', value);
      expect(createSound().volume()).toBe(1);
    }
    stored.set('hexlan.volume', '7');
    expect(createSound().volume()).toBe(1);
    stored.set('hexlan.volume', '-2');
    expect(createSound().volume()).toBe(0);
    const sound = createSound();
    sound.setVolume(0.6);
    sound.setVolume(Number.NaN);
    expect(sound.volume()).toBe(0.6);
  });

  it('works without any storage', () => {
    vi.stubGlobal('localStorage', undefined);
    const sound = createSound();
    expect(sound.volume()).toBe(1);
    sound.setVolume(0.2);
    expect(sound.volume()).toBe(0.2);
  });

  it('sends every sound through one gain node, at the square of the volume', async () => {
    const sound = createSound();
    sound.play('tap');
    await loaded();
    const [context] = contexts;
    expect(context?.out.gain.value).toBe(1);
    expect(context?.sources[0]?.connect).toHaveBeenCalledWith(context?.out);
    // While it plays, and for everything after it.
    sound.setVolume(0.5);
    expect(context?.out.gain.value).toBe(0.25);
    sound.play('turn');
    await loaded();
    expect(contexts).toHaveLength(1);
    expect(context?.sources[1]?.connect).toHaveBeenCalledWith(context?.out);
  });

  it('loads and plays nothing at 0', async () => {
    stored.set('hexlan.volume', '0');
    const sound = createSound();
    sound.play('tap');
    await loaded();
    expect(contexts).toHaveLength(0);
    expect(fetched).toBe(0);
    expect(started).toBe(0);
  });

  it('starts nothing when turned down while a sound is on its way', async () => {
    const sound = createSound();
    sound.play('tap');
    sound.setVolume(0);
    await loaded();
    expect(started).toBe(0);
  });
});
