/** Where an emote appears, in pixels on the page. */
export interface Place {
  x: number;
  y: number;
  /** Where it comes from, seen from there. */
  dx: number;
  dy: number;
  /** The pill of the player it is from. */
  pill: DOMRect | null;
}

/** Sideways the pills stand close above each other: the emotes beside them take turns, near and far. */
const BESIDE = [
  { x: 54, y: 26 },
  { x: 154, y: 8 },
  { x: 54, y: 46 },
] as const;
const EDGE = 62;

const within = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Out of the pill of the player it is from, or out of this player's own button. Upright it hangs below the pill, held
 * sideways it stands at its left, over the sea. A badge has its name below it and stands higher above the button.
 */
export function placeOf(seat: string, mine: boolean, badge: boolean): Place {
  const ui = Number(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
  const at = (x: number, y: number, dx: number, dy: number, pill: DOMRect | null): Place => ({
    x: within(x, EDGE * ui, window.innerWidth - EDGE * ui),
    y: within(y, 54 * ui, window.innerHeight - 84 * ui),
    dx: dx * ui,
    dy: dy * ui,
    pill,
  });
  if (mine) {
    // The one on the winner's dialog, when there are two.
    const button = [...document.querySelectorAll('[data-emote-button]')].at(-1);
    const box = button?.getBoundingClientRect();
    if (box === undefined || box.width === 0)
      return at(window.innerWidth / 2, window.innerHeight / 2, 0, 60, null);
    const x = box.left + box.width / 2;
    const above = box.top - (badge ? 82 : 58) * ui;
    return above < 54 * ui ? at(x, box.bottom + 54 * ui, 0, -60, null) : at(x, above, 0, 60, null);
  }
  const pills = [...document.querySelectorAll<HTMLElement>('[data-seat-pill]')];
  const nth = pills.findIndex((el) => el.dataset.seatPill === seat);
  const pill = pills[nth]?.getBoundingClientRect() ?? null;
  if (pill === null) return at(window.innerWidth / 2, 0, 0, -60, null);
  if (document.querySelector('.game.upright') !== null) {
    const strip = pills[nth]?.closest('li')?.getBoundingClientRect() ?? pill;
    return at(pill.left + pill.width / 2, strip.bottom + 56 * ui, 0, -60, pill);
  }
  const beside = BESIDE[nth % BESIDE.length] ?? BESIDE[0];
  return at(pill.left - beside.x * ui, pill.top + pill.height / 2 + beside.y * ui, 70, 0, pill);
}
