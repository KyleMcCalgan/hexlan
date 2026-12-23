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

/**
 * Room beside the card stack for the button that buys a card. It comes and goes, so it is no obstacle for the standard
 * board; a big one, whose spots could lie under it, stays clear of its place.
 */
export function buyCorner(surface: Element): ScreenRect[] {
  const stack = document.querySelector('[data-card-stack]')?.closest('[data-board-avoid]');
  if (!stack) return [];
  const origin = surface.getBoundingClientRect();
  const r = stack.getBoundingClientRect();
  const left = r.right - origin.left;
  const top = r.top - origin.top;
  return [{ left, top, right: left + r.height * 1.4, bottom: r.bottom - origin.top }];
}
