import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACK_LEVEL, useBackStore, useScreenStore } from '@/stores';
import { linkBackButton, type HistoryPort } from './history';

/** A browser's history with only entries of the app in it. */
function fakeHistory(start = 0) {
  let at = start;
  let pop: (depth: number) => void = () => undefined;
  let touch: () => void = () => undefined;
  const state = { touched: true, left: false };
  const port: HistoryPort = {
    depth: () => at,
    push: (depth) => {
      at = depth;
    },
    rewind: (steps) => {
      setTimeout(() => {
        at -= steps;
        pop(at);
      }, 5);
    },
    touched: () => state.touched,
    onPop: (l) => {
      pop = l;
      return () => undefined;
    },
    onTouch: (l) => {
      touch = l;
      return () => undefined;
    },
  };
  return {
    port,
    state,
    depth: () => at,
    tap: () => {
      state.touched = true;
      touch();
    },
    /** The phone's back button. */
    press: () => {
      state.touched = false;
      if (at === 0) state.left = true;
      else pop(--at);
      vi.advanceTimersByTime(50);
    },
  };
}

const screen = () => useScreenStore.getState().screen;
const open = (name: Parameters<ReturnType<typeof useScreenStore.getState>['navigate']>[0]) => {
  useScreenStore.getState().navigate(name);
  vi.advanceTimersByTime(50);
};

describe('the back button of the phone', () => {
  let unlink: () => void = () => undefined;
  beforeEach(() => {
    vi.useFakeTimers();
    useScreenStore.setState({ screen: 'home' });
    useBackStore.setState({ ways: [] });
  });
  afterEach(() => {
    unlink();
    vi.useRealTimers();
  });

  it('leaves the app at the start', () => {
    const h = fakeHistory();
    unlink = linkBackButton(h.port);
    vi.advanceTimersByTime(50);
    h.press();
    expect(h.state.left).toBe(true);
  });

  it('goes home from a page, and then leaves the app instead of opening the page again', () => {
    const h = fakeHistory();
    unlink = linkBackButton(h.port);
    open('replays');
    h.press();
    expect(screen()).toBe('home');
    expect(h.depth()).toBe(0);
    h.press();
    expect(h.state.left).toBe(true);
  });

  it('leaves the app after the arrow on the screen led home', () => {
    const h = fakeHistory();
    unlink = linkBackButton(h.port);
    open('maps');
    open('home');
    expect(h.depth()).toBe(0);
  });

  it('closes a dialog first, whichever was registered first', () => {
    const h = fakeHistory();
    unlink = linkBackButton(h.port);
    open('maps');
    const done: string[] = [];
    const { add } = useBackStore.getState();
    const close = add({
      level: BACK_LEVEL.dialog,
      leave: () => {
        done.push('dialog');
        close();
      },
    });
    add({ level: BACK_LEVEL.page, leave: () => done.push('page') });
    h.press();
    h.press();
    expect(done).toEqual(['dialog', 'page']);
  });

  it('never leaves a page that answers by opening something, however often it is pressed', () => {
    const h = fakeHistory();
    unlink = linkBackButton(h.port);
    open('game');
    const leave = vi.fn();
    useBackStore.getState().add({ level: BACK_LEVEL.page, leave });
    for (let i = 0; i < 12; i++) h.press();
    expect(leave).toHaveBeenCalledTimes(12);
    expect(h.state.left).toBe(false);
    h.tap();
    expect(h.depth()).toBe(4);
  });

  it('takes the entries away that a reload left behind', () => {
    const h = fakeHistory(3);
    unlink = linkBackButton(h.port);
    vi.advanceTimersByTime(50);
    expect(h.depth()).toBe(0);
  });
});
