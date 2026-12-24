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

  it('keeps its way back when the rulebook is asked for again', () => {
    store().navigate('game');
    store().navigate('help');
    store().navigate('help');
    expect(store().helpFrom).toBe('game');
  });

  it.each([
    ['home', 'home'],
    ['rules', 'lobby'],
  ] as const)('remembers that the maps were opened from %s, also after drawing', (from, back) => {
    store().navigate(from);
    store().navigate('map-editor');
    store().navigate('maps');
    expect(store().mapsFrom).toBe(back);
  });
});
