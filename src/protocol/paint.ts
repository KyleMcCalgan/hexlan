import type { ColourId } from '../engine';

/**
 * The free colours of the players (D-090). `c1` to `c4` stay a player's shape; the paint is what their pieces look
 * like. Everything here is pure, so the host can judge a choice and the picker can show the same answer beforehand.
 * Paints are `#rrggbb` in small letters (`paintSchema`).
 */

/** The colour that goes with each shape as long as nobody has chosen one, and in games from before there was a choice. */
export const CLASSIC_PAINT: Readonly<Record<ColourId, string>> = {
  c1: '#2f62d8',
  c2: '#e2502b',
  c3: '#d0409a',
  c4: '#f1ede0',
};

/**
 * Two players' paints must be at least this far apart, in OKLab. Set by looking at houses and roads on the board: with
 * their shaded roofs, a red and a dark red 0.144 apart are easily mixed up. The classic red and pink (0.162) must pass.
 */
export const PAINT_LIMIT = 0.16;

type Lab = readonly [number, number, number];

/** OKLab (Björn Ottosson, 2020): equal distances look about equally different. */
function lab(paint: string): Lab {
  const n = parseInt(paint.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const apart = (a: Lab, b: Lab): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** How different two paints look: 0 for the same, 1 from black to white. */
export function paintDistance(a: string, b: string): number {
  return apart(lab(a), lab(b));
}

/** Whether a paint can be told from all of these. */
export function isPaintFree(paint: string, taken: readonly string[]): boolean {
  return taken.every((t) => paintDistance(paint, t) >= PAINT_LIMIT);
}

/** Steps of red, green and blue to look through for the nearest free paint. */
const STEP = 15;
let grid: { paint: string; at: Lab }[] | null = null;

function allPaints(): { paint: string; at: Lab }[] {
  if (grid !== null) return grid;
  const levels = Array.from({ length: 255 / STEP + 1 }, (_, i) => i * STEP);
  const two = (c: number) => c.toString(16).padStart(2, '0');
  grid = levels.flatMap((r) =>
    levels.flatMap((g) =>
      levels.map((b) => {
        const paint = `#${two(r)}${two(g)}${two(b)}`;
        return { paint, at: lab(paint) };
      }),
    ),
  );
  return grid;
}

/** The paint itself when it is free, or else the one closest to it that is. Three others never fill the space. */
export function nearestFreePaint(wanted: string, taken: readonly string[]): string {
  if (isPaintFree(wanted, taken)) return wanted;
  const from = lab(wanted);
  const others = taken.map(lab);
  let best = wanted;
  let least = Infinity;
  for (const { paint, at } of allPaints()) {
    const d = apart(from, at);
    if (d < least && others.every((o) => apart(at, o) >= PAINT_LIMIT)) {
      best = paint;
      least = d;
    }
  }
  return best;
}

/** The paint of somebody with this shape: their own, or the one that goes with the shape. */
export function paintOf(who: { colour: ColourId; paint?: string | undefined }): string {
  return who.paint ?? CLASSIC_PAINT[who.colour];
}
