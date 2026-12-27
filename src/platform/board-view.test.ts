import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBoardView } from './board-view';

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

describe('the remembered board', () => {
  it('is flat until something else is chosen', () => {
    expect(createBoardView().choice()).toBe('flat');
  });

  it('is remembered, either way', () => {
    createBoardView().setChoice('3d');
    expect(createBoardView().choice()).toBe('3d');
    createBoardView().setChoice('flat');
    expect(createBoardView().choice()).toBe('flat');
  });

  it('takes anything unknown in storage as flat', () => {
    stored.set('hexlan.board', 'isometric');
    expect(createBoardView().choice()).toBe('flat');
  });

  it.each([
    ['is missing', undefined],
    [
      'refuses',
      {
        getItem: () => {
          throw new Error('denied');
        },
        setItem: () => {
          throw new Error('full');
        },
      },
    ],
  ])('still works when storage %s', (_, storage) => {
    vi.stubGlobal('localStorage', storage);
    const view = createBoardView();
    expect(view.choice()).toBe('flat');
    view.setChoice('3d');
    expect(view.choice()).toBe('3d');
  });
});
