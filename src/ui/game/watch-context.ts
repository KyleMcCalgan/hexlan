/** How long to wait for the browser to give a lost graphics context back. */
const RESTORE_MS = 4000;

/** Calls `onGone` when the canvas has lost its graphics context for good. Returns the way to stop watching. */
export function watchContext(canvas: HTMLCanvasElement, onGone: () => void): () => void {
  let timer = 0;
  const stop = () => {
    window.clearTimeout(timer);
  };
  const onLost = () => {
    stop();
    timer = window.setTimeout(() => {
      // Browsers take the context away from a hidden page and give it back later: keep waiting then.
      if (document.visibilityState === 'hidden') onLost();
      else onGone();
    }, RESTORE_MS);
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', stop);
  return () => {
    stop();
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', stop);
  };
}
