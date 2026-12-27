import type { SessionStatus } from './session';

/** Whether players can show each other emotes (D-117): during the game and after it, not while it is paused. */
export const inGame = (status: SessionStatus): boolean =>
  status === 'playing' || status === 'ended';
