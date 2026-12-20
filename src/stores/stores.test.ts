import { beforeEach, describe, expect, it } from 'vitest';
import { useScreenStore } from './screen-store';
import { useStatusStore } from './status-store';

describe('screen store', () => {
  beforeEach(() => {
    useScreenStore.setState({ screen: 'home' });
  });
  it('starts on home and navigates', () => {
    expect(useScreenStore.getState().screen).toBe('home');
    useScreenStore.getState().navigate('about');
    expect(useScreenStore.getState().screen).toBe('about');
  });
  it('restores a screen requested by browser history', () => {
    useScreenStore.getState().restore('about');
    expect(useScreenStore.getState().screen).toBe('about');
  });
});

describe('status store', () => {
  it('records storage status and updates', () => {
    useStatusStore.getState().setStorage(true, { usage: 1, quota: 2 });
    useStatusStore.getState().setUpdateAvailable(true);
    const s = useStatusStore.getState();
    expect(s.storagePersisted).toBe(true);
    expect(s.storage).toEqual({ usage: 1, quota: 2 });
    expect(s.updateAvailable).toBe(true);
  });
});
