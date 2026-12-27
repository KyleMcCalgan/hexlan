import type { EmoteSetting } from './types';

const KEY = 'hexlan.emotes';

/** `localStorage` can be missing or refuse. Then the choice only lasts until the app closes. */
function remembered(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Whether this phone shows emotes (D-117): yes until the player turns them off. */
export function createEmoteSetting(): EmoteSetting {
  let on = remembered();
  return {
    on: () => on,
    setOn(next) {
      on = next;
      try {
        localStorage.setItem(KEY, next ? 'on' : 'off');
      } catch {
        // Not remembered; see above.
      }
    },
  };
}
