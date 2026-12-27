import { useEffect, useLayoutEffect, useState } from 'react';
import { BRAND } from '@/brand';
import { useBoardStore, useResumeStore, useScreenStore, useSessionStore } from '@/stores';
import { leftGameAt, watchLeavingGame } from './splash/left-game';
import { shouldShowSplash } from './splash/should-show';
import { SplashArt } from './splash/SplashArt';

/** The whole stay is about 1.5 s: the picture, then the fade into the menu (D-088). */
const PICTURE_MS = 1200;
const FADE_MS = 300;
const SHOWN_KEY = 'splash-shown';

/** A browser may refuse the storage; the splash then shows again after a reload, which does no harm. */
function shownBefore(): boolean {
  try {
    return window.sessionStorage.getItem(SHOWN_KEY) !== null;
  } catch {
    return false;
  }
}

function markShown(): void {
  try {
    window.sessionStorage.setItem(SHOWN_KEY, '1');
  } catch {
    // See shownBefore.
  }
}

const wallClock = (): number => useSessionStore.getState().deps?.wallClock() ?? Date.now();

function showNow(before: boolean): boolean {
  const { rejoin } = useSessionStore.getState();
  const left = leftGameAt();
  return shouldShowSplash({
    screen: useScreenStore.getState().screen,
    shownBefore: before,
    discarded: 'wasDiscarded' in document && document.wasDiscarded === true,
    leftAt: [
      ...(left === null ? [] : [left]),
      ...useResumeStore.getState().unfinished.map((game) => game.savedAt),
      ...(rejoin === null ? [] : [rejoin.savedAt]),
    ],
    now: wallClock(),
  });
}

/** The opening picture, over the menu that is already there underneath. Decoration only. */
export function Splash() {
  const [phase, setPhase] = useState<'picture' | 'fading' | 'gone'>(() =>
    showNow(shownBefore()) ? 'picture' : 'gone',
  );
  const up = phase !== 'gone';

  useEffect(() => {
    markShown();
    return watchLeavingGame(wallClock);
  }, []);

  // Before the first picture is on the screen, so that not even the quickest key is missed.
  useLayoutEffect(() => {
    if (!up) return;
    const end = () => {
      setPhase('gone');
    };
    const fade = window.setTimeout(() => {
      setPhase('fading');
    }, PICTURE_MS);
    const done = window.setTimeout(end, PICTURE_MS + FADE_MS);

    // What this device has left unfinished is only known once its storage has opened.
    // By now this opening is marked as shown, so that is not asked again.
    const check = () => {
      if (!showNow(false)) end();
    };
    // Another screen than home, however it got there, is not to be covered either.
    const unwatch = [useScreenStore, useResumeStore, useSessionStore].map((store) =>
      store.subscribe(check),
    );
    check();

    // A key skips it and does nothing else; a browser's own shortcuts still work.
    const onKey = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        event.stopPropagation();
      }
      end();
    };
    window.addEventListener('keydown', onKey, true);

    // Fetch the 3D board meanwhile, after the first frame, for who has chosen it (D-113). If it fails, the board
    // asks again itself.
    let preload = 0;
    const frame = window.requestAnimationFrame(() => {
      preload = window.setTimeout(() => {
        if (useBoardStore.getState().choice === '3d') import('@/board3d').catch(() => undefined);
      }, 0);
    });

    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(done);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(preload);
      window.removeEventListener('keydown', onKey, true);
      for (const stop of unwatch) stop();
    };
  }, [up]);

  if (phase === 'gone') return null;
  return (
    // Skipped on the click, not on the first touch: the whole tap then ends here and presses nothing below.
    <div
      className="splash"
      data-testid="splash"
      data-leaving={phase === 'fading'}
      aria-hidden="true"
      onClick={() => {
        setPhase('gone');
      }}
    >
      <SplashArt />
      <p className="splash-name">{BRAND.name}</p>
    </div>
  );
}
