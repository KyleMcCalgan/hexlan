import { beforeEach, describe, expect, it } from 'vitest';
import { useScreenStore } from '@/stores';

describe('the way back out of the rulebook', () => {
  const store = () => useScreenStore.getState();
  beforeEach(() => {
    store().navigate('home');
  });

  it.each(['home', 'game'] as const)('goes back to %s', (from) => {
    store().navigate(from);
    store().navigate('help');
    store().leaveHelp();
    expect(store().screen).toBe(from);
  });

  it('keeps its way back when the browser asks for the rulebook again', () => {
    store().navigate('game');
    store().restore('help');
    store().restore('help');
    expect(store().helpFrom).toBe('game');
  });
});
