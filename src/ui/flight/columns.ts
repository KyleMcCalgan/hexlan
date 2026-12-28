import type { Art, SpriteName } from './art';
import { circle } from './canvas';
import { TERRAINS, type Terrain } from './sprites';
import { BARS, gradeOf, seeded, type Gate } from './world';

type G = CanvasRenderingContext2D;

export function putSprite(g: G, art: Art, name: SpriteName, x: number, y: number): void {
  const picture = art.get(name);
  if (picture === undefined) return;
  g.drawImage(picture.image, x + picture.x, y + picture.y, picture.w, picture.h);
}

/** One tile is this much lower than the one on it. */
const TILE = 21;

/** Both columns of a gate around x = 0: one stands in the sea, the other hangs on two ropes. */
export function drawColumns(g: G, art: Art, gate: Gate, sea: number): void {
  const random = seeded(gate.seed);
  random();
  let last = -1;
  // Never the same tile twice in a row.
  const pick = (): Terrain => {
    let i: number;
    do i = Math.floor(random() * TERRAINS.length);
    while (i === last);
    last = i;
    return TERRAINS[i] ?? 'wool';
  };

  const top = pick();
  const lower = [top];
  for (let y = gate.bottom + 14 + TILE; y < sea + 24; y += TILE) lower.push(pick());
  for (const [i, terrain] of [...lower.entries()].reverse()) {
    const askew = i === 0 ? 0 : Math.sin(gate.seed + i * 2.1) * 2.2;
    putSprite(g, art, `slab-${terrain}`, askew, gate.bottom + 14 + i * TILE);
  }
  putSprite(g, art, `deco-${top}`, 0, gate.bottom + 13);

  g.lineCap = 'round';
  for (const x of [-27, 27]) rope(g, x, gate.top - 30);
  const upper: number[] = [];
  // Three tiles, a piece of rope, three tiles.
  for (let y = gate.top - 31; y > -40; y -= upper.length % 3 === 0 ? TILE + 30 : TILE)
    upper.push(y);
  for (const y of upper.reverse()) putSprite(g, art, `slab-${pick()}`, 0, y);

  if (BARS.includes(gate.n)) drawToken(g, 0, gate.top + 2, 17, null, gradeOf(gate.n));
}

function rope(g: G, x: number, end: number): void {
  for (const [width, colour] of [
    [5, '#7d6a43'],
    [3, '#e7cf9c'],
  ] as const) {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, -10);
    g.lineTo(x, end);
    g.stroke();
  }
}

/** A number token of the board: the score with a dot for every grade, or the dots alone on the gate that brings one. */
export function drawToken(
  g: G,
  x: number,
  y: number,
  r: number,
  text: string | null,
  dots: number,
): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#7a4a22';
  circle(g, 0, r * 0.13, r * 1.05);
  circle(g, 0, 0, r * 1.02);
  g.fillStyle = '#fdf0da';
  circle(g, 0, 0, r * 0.93);
  g.strokeStyle = 'rgb(31 42 51 / .45)';
  g.lineWidth = r * 0.05;
  g.beginPath();
  g.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  g.stroke();
  // As on the board.
  g.fillStyle = text === '6' || text === '8' ? '#c22d1a' : '#1f2a33';
  if (text !== null) {
    const size = text.length > 2 ? 0.72 : text.length > 1 ? 0.92 : 1.05;
    g.font = `${r * size}px "Bagel Fat One", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 0, dots > 0 ? -r * 0.08 : r * 0.04);
  }
  for (let i = 0; i < dots; i++)
    circle(g, (i - (dots - 1) / 2) * r * 0.24, text === null ? 0 : r * 0.53, r * 0.078);
  g.restore();
}
