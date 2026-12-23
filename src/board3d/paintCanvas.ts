/**
 * A canvas for painting a texture, with its 2D context. Use it for every canvas the board paints.
 *
 * `willReadFrequently` asks the browser to keep the picture in ordinary memory, not on the graphics card.
 * A picture on the card is lost when the browser's graphics process dies, as it can on a phone while the app
 * is in the background. The canvases are kept and reused, so later boards showed black tiles (PF-01).
 */
export function paintCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  return { canvas, ctx };
}
