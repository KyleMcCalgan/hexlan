import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBoardStore } from './board-store';

beforeEach(() => {
  useBoardStore.setState({ service: null, choice: 'flat' });
});

describe('the choice of board', () => {
  it('is flat, and can be changed, without anything to remember it', () => {
    expect(useBoardStore.getState().choice).toBe('flat');
    useBoardStore.getState().setChoice('3d');
    expect(useBoardStore.getState().choice).toBe('3d');
  });

  it('takes over what the device remembers, and tells it of a change', () => {
    const setChoice = vi.fn();
    useBoardStore.getState().setService({ choice: () => '3d', setChoice });
    expect(useBoardStore.getState().choice).toBe('3d');
    useBoardStore.getState().setChoice('flat');
    expect(setChoice).toHaveBeenCalledWith('flat');
    expect(useBoardStore.getState().choice).toBe('flat');
  });
});
