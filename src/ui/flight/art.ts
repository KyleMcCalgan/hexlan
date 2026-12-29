import type { Flyer } from '@/stores';
import { DECO, TERRAINS, cape, cardWing, gull, gullWing, robber, sheep, slab } from './sprites';
import type { Terrain } from './sprites';

type Creature = Flyer | `${Flyer}-down` | `${Flyer}-wing`;
export type SpriteName = Creature | `slab-${Terrain}` | `deco-${Terrain}`;

/** A picture and where it lies around its own middle, in points of the world. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface Picture extends Box {
  readonly image: CanvasImageSource;
}
export type Art = ReadonlyMap<SpriteName, Picture>;

/** An SVG text as the address of an image. The page's rules allow `data:` images. */
const address = (inner: string, view: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${width}" height="${height}">${inner}</svg>`,
  )}`;

const PICTURES: readonly (readonly [SpriteName, string, Box])[] = [
  ['sheep', sheep(), { x: -32, y: -24, w: 66, h: 50 }],
  ['sheep-down', sheep({ dead: true }), { x: -32, y: -24, w: 66, h: 50 }],
  ['sheep-wing', cardWing, { x: -34, y: -36, w: 50, h: 48 }],
  ['gull', gull(), { x: -36, y: -26, w: 86, h: 52 }],
  ['gull-down', gull({ dead: true }), { x: -36, y: -26, w: 86, h: 52 }],
  ['gull-wing', gullWing, { x: -38, y: -32, w: 52, h: 42 }],
  ['robber', robber(), { x: -30, y: -28, w: 66, h: 62 }],
  ['robber-down', robber({ dead: true }), { x: -30, y: -28, w: 66, h: 62 }],
  ['robber-wing', cape, { x: -44, y: -28, w: 56, h: 42 }],
  ...TERRAINS.flatMap((k): (readonly [SpriteName, string, Box])[] => [
    [`slab-${k}`, slab(k), { x: -39, y: -11, w: 78, h: 44 }],
    [`deco-${k}`, DECO[k], { x: -34, y: -26, w: 68, h: 36 }],
  ]),
];

/** Every picture of the game, drawn once at `scale` pixels to a point. Fails when the browser cannot make them. */
export async function loadArt(scale: number): Promise<Art> {
  const made = await Promise.all(
    PICTURES.map(async ([name, inner, box]): Promise<[SpriteName, Picture]> => {
      const [w, h] = [Math.ceil(box.w * scale), Math.ceil(box.h * scale)];
      const image = new Image(w, h);
      image.src = address(inner, `${box.x} ${box.y} ${box.w} ${box.h}`, w, h);
      await image.decode();
      // A browser may draw an SVG image from its text again in every frame. A canvas stays a picture.
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      if (g === null) throw new Error('No canvas');
      g.drawImage(image, 0, 0, w, h);
      return [name, { image: canvas, ...box }];
    }),
  );
  return new Map(made);
}

/** A flier with everything it wears, for the buttons of the first picture. */
export function portrait(flyer: Flyer, scarf: string): string {
  const whole: Readonly<Record<Flyer, string>> = {
    sheep:
      `<path d="M12 5Q-4 6 -14 0T-36 3L-35 9T-14 7T12 11z" fill="${scarf}" stroke="#3a120a" stroke-width="1.3"/>` +
      `${sheep()}<g transform="translate(-3 -4) rotate(-16)">${cardWing}</g>`,
    gull: `${gull()}<g transform="translate(-1 -4)">${gullWing}</g>`,
    robber: `<g transform="translate(8 0)">${cape}</g>${robber()}`,
  };
  return address(whole[flyer], '-46 -40 98 78', 98, 78);
}
