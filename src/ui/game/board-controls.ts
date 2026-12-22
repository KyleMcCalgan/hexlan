import type { ScreenRect } from '@/board3d';

/**
 * Where the controls are, measured from the top left of `surface`. Everything the board and its cards must stay clear
 * of carries the attribute `data-board-avoid`.
 */
export function controls(surface: Element): ScreenRect[] {
  const origin = surface.getBoundingClientRect();
  return [...document.querySelectorAll('[data-board-avoid]')]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({
      left: r.left - origin.left,
      right: r.right - origin.left,
      top: r.top - origin.top,
      bottom: r.bottom - origin.top,
    }));
}
