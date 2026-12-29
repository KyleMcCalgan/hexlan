import { seeded } from './world';

export type BitKind = 'puff' | 'drop' | 'card' | 'star';
export interface Bit {
  /** From the flier across; a star counts from the middle of the screen. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly max: number;
  readonly kind: BitKind;
  readonly colour: string;
  angle: number;
  readonly turn: number;
}

const FALLS: Readonly<Record<BitKind, number>> = { puff: -30, star: -30, drop: 700, card: 260 };
const CARDS = ['#e2502b', '#a3abb2', '#e6c96a', '#9dbb58', '#3f8a45'];
const LOOT = ['#fbc02a', '#fbc02a', '#e2502b', '#e6c96a', '#9dbb58'];

/** Puffs, drops, cards and stars: for the eye alone, so they are kept apart from the world and its random numbers. */
export class Bits {
  readonly all: Bit[] = [];
  private readonly random = seeded(5);

  private add(
    kind: BitKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    colour = '',
  ): void {
    const [angle, turn] = [this.random() * 6, (this.random() - 0.5) * 9];
    this.all.push({ x, y, vx, vy, life, max: life, kind, colour, angle, turn });
  }

  private around(width: number): number {
    return (this.random() - 0.5) * width;
  }

  flap(y: number): void {
    for (let i = 0; i < 3; i++)
      this.add('puff', -14, y + 10, -60 - this.random() * 60, 40 + this.random() * 60, 0.5);
  }

  crash(y: number, loot: boolean): void {
    for (const colour of loot ? LOOT : CARDS)
      this.add('card', 0, y, this.around(260), -120 - this.random() * 200, 1.6, colour);
    for (let i = 0; i < 9; i++) this.add('puff', 0, y, this.around(240), this.around(240), 0.7);
  }

  splash(sea: number): void {
    for (let i = 0; i < 16; i++)
      this.add('drop', this.around(26), sea, this.around(190), -150 - this.random() * 210, 0.8);
  }

  grade(): void {
    for (let i = 0; i < 22; i++)
      this.add('star', 0, 60, this.around(420), this.random() * 260 - 80, 1.1);
  }

  advance(seconds: number): void {
    let kept = 0;
    for (const bit of this.all) {
      bit.life -= seconds;
      if (bit.life <= 0) continue;
      bit.x += bit.vx * seconds;
      bit.y += bit.vy * seconds;
      bit.vy += FALLS[bit.kind] * seconds;
      bit.angle += bit.turn * seconds;
      // In place, so that a flight makes no waste for the browser to collect.
      this.all[kept++] = bit;
    }
    this.all.length = kept;
  }
}
