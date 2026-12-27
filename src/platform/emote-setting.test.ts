import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmoteSetting } from './emote-setting';

const stored = new Map<string, string>();

beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('whether this phone shows emotes', () => {
  it('is yes until they are turned off, and that is remembered', () => {
    expect(createEmoteSetting().on()).toBe(true);
    createEmoteSetting().setOn(false);
    expect(createEmoteSetting().on()).toBe(false);
    createEmoteSetting().setOn(true);
    expect(createEmoteSetting().on()).toBe(true);
  });

  it('still works without any storage', () => {
    vi.stubGlobal('localStorage', undefined);
    const setting = createEmoteSetting();
    expect(setting.on()).toBe(true);
    setting.setOn(false);
    expect(setting.on()).toBe(false);
  });
});
