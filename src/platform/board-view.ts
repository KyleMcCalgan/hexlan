import type { BoardChoice, BoardViewService } from './types';

const KEY = 'hexlan.board';

/** `localStorage` can be missing or refuse. Then the choice only lasts until the app closes. */
function remembered(): BoardChoice {
  try {
    return localStorage.getItem(KEY) === '3d' ? '3d' : 'flat';
  } catch {
    return 'flat';
  }
}

/** Which board the player likes to see: flat unless they chose 3D (D-113). */
export function createBoardView(): BoardViewService {
  let choice = remembered();
  return {
    choice: () => choice,
    setChoice(next) {
      choice = next;
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // Not remembered; see above.
      }
    },
  };
}
