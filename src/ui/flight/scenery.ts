import type { Flyer } from '@/stores';
import type { Light } from './light';

/** Mountains far away, and nearer the place this flier comes from. */
export type Place = 'far' | 'isle' | 'harbour' | 'castle';
export const HOME_OF: Readonly<Record<Flyer, Place>> = {
  sheep: 'isle',
  gull: 'harbour',
  robber: 'castle',
};

type G = CanvasRenderingContext2D;
type Fill = (path: string, colour: string) => void;

/** A place of the scenery, its foot on 0 0. */
export function drawPlace(g: G, place: Place, light: Light, hour: number): void {
  const fill: Fill = (path, colour) => {
    g.fillStyle = colour;
    g.fill(new Path2D(path));
  };
  if (place === 'far') mountain(fill, light);
  else if (place === 'isle') isle(fill, light);
  else if (place === 'harbour') harbour(g, fill, light, hour);
  else castle(g, fill, light, hour);
}

function mountain(fill: Fill, light: Light): void {
  fill('M-120 0Q-70 -26 -44 -34L-6 -96Q2 -104 10 -96L52 -40Q90 -26 130 0z', light.far);
  fill('M2 -101Q7 -100 10 -96L52 -40Q90 -26 130 0H40L16 -52z', 'rgb(0 0 0 / .06)');
}

const TREES = [
  [-54, -22, 1],
  [-40, -18, 1.3],
  [38, -24, 1.2],
  [54, -18, 1],
] as const;

function isle(fill: Fill, light: Light): void {
  fill('M-110 0Q-60 -12 0 -11T112 0z', '#ecd08c');
  fill('M-96 -4Q-74 -34 -34 -30T30 -38T98 -4z', light.mid);
  fill('M-60 -4Q-30 -26 6 -14T72 -4z', light.dark);
  for (const [x, y, size] of TREES)
    fill(`M${x - 8 * size} ${y}L${x} ${y - 20 * size}L${x + 8 * size} ${y}z`, light.dark);
}

const HOUSES = [
  [-104, 24],
  [-78, 32],
  [-50, 22],
  [-26, 28],
] as const;

function harbour(g: G, fill: Fill, light: Light, hour: number): void {
  fill('M-120 0V-12H60V0z', light.dark);
  fill('M20 -12L26 -84H42L48 -12z', light.cloud);
  fill('M23.5 -36L25 -58H43L44.7 -36z', '#c0513a');
  fill('M22 -84H46V-88H22zM27 -88H41V-102H27zM24 -102L34 -112L44 -102z', light.dark);
  for (const [x, h] of HOUSES) {
    fill(`M${x} -12V${-12 - h}H${x + 22}V-12z`, light.far);
    fill(`M${x - 4} ${-12 - h}L${x + 11} ${-28 - h}L${x + 26} ${-12 - h}z`, '#b0584a');
  }
  // The lamp is lit from the evening on.
  g.globalAlpha = Math.max(0, hour - 2.4) * 0.5;
  const glow = g.createRadialGradient(34, -95, 2, 34, -95, 60);
  glow.addColorStop(0, '#ffe27a');
  glow.addColorStop(1, 'rgb(255 226 122 / 0)');
  g.fillStyle = glow;
  g.fillRect(-30, -160, 130, 130);
}

function castle(g: G, fill: Fill, light: Light, hour: number): void {
  fill('M-130 0Q-60 -30 0 -26T130 0z', light.dark);
  fill('M-50 -20V-72H-30V-54H-6V-96H16V-54H40V-66H58V-20z', light.mid);
  fill('M-54 -72L-40 -92L-26 -72zM-10 -96L5 -122L20 -96zM36 -66L49 -84L62 -66z', light.dark);
  g.globalAlpha = Math.max(0.25, Math.min(1, hour - 2));
  fill(
    'M-44 -58h5v8h-5zM0 -84h6v9h-6zM0 -62h6v9h-6zM46 -54h5v8h-5zM12 -40h5v8h-5zM-22 -44h5v8h-5z',
    '#ffe27a',
  );
}
