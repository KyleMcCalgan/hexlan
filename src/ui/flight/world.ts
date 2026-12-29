// The hidden game's world (D-123): who flies where, the gates, the crash and the score. Pure: no canvas, no clock and no
// chance of its own, so the same seed and the same taps are the same run on every phone.
import type { Grade } from '@/badges';

/** One step of the world, in seconds. A slow phone draws less often, but it flies through the same steps. */
export const STEP = 1 / 120;

/** The points for Timber, Stone, Gold and Starlight. The same as the badge's (a test compares them). */
export const BARS: readonly number[] = [10, 25, 50, 100];

/** 0 without a grade, up to 4 for Starlight. */
export const gradeOf = (score: number): Grade | 0 =>
  BARS.filter((bar) => score >= bar).length as Grade | 0;

/** The hour of the day: 1 grey morning, 2 noon, 3 sunset, 4 night. Between two of them the light changes. */
export const hourOf = (score: number): number => Math.min(4, gradeOf(score) + 1);

/** Random numbers from 0 to 1, always the same ones for the same seed. */
export function seeded(seed: number): () => number {
  let at = seed >>> 0;
  return () => {
    at = (at * 1664525 + 1013904223) >>> 0;
    return at / 4294967296;
  };
}

/** The world is this high on a phone held upright, and lower on one held sideways. Its width is whatever fits. */
export const TALL = 640;
export const LOW = 400;

const SPEED = 150;
const MORE_SPEED = 22;
const GRAVITY = 1420;
const FLAP = -405;
const FASTEST_FALL = 560;
/** The flier is a circle for the columns, a little smaller than its picture. */
const BODY = 14;
/** From the flier to the first gate. */
const RUN_UP = 332;
/** A gate may be this much higher or lower than the one before, so that it can always be reached. */
export const FARTHEST = 130;
const GAP = 172;
const LESS_GAP = 30;
/** Gates and flying get harder until this score. */
const HARDEST = 60;
/** The end of a run is shown this long after the crash. */
export const REST = 0.9;

export interface Gate {
  /** Where it stands, in the same measure as `World.x`. */
  readonly x: number;
  /** The gap: the end of the upper column and the start of the lower one. */
  readonly top: number;
  readonly bottom: number;
  /** The first gate is 1: passing it makes that score. */
  readonly n: number;
  /** Which tiles it is built of. */
  readonly seed: number;
  passed: boolean;
}

export type WorldEvent = 'flap' | 'point' | 'grade' | 'crash' | 'splash';

/** `ready`: hovering before the first tap. `down`: after the crash. */
export type WorldMode = 'ready' | 'flying' | 'down';

export class World {
  readonly height: number;
  mode: WorldMode = 'ready';
  /** Seconds since the start. */
  time = 0;
  /** How far the flier has come. The picture follows it, so the width of the screen changes nothing here. */
  x = 0;
  y: number;
  speedY = 0;
  angle = 0;
  score = 0;
  /** Follows `hourOf(score)` slowly. */
  hour = 1;
  gates: Gate[] = [];
  /** Seconds since these happened. */
  sinceFlap = 9;
  sincePoint = 9;
  sinceCrash = 0;
  /** What has happened since they were taken last. */
  private events: WorldEvent[] = [];
  private readonly random: () => number;
  private next = 0;
  private built = 0;
  private lastMiddle: number;
  private afloat = false;
  /** Time that is not enough for a step yet. */
  private left = 0;

  constructor(height: number, random: () => number) {
    this.height = height;
    this.random = random;
    this.y = height * 0.42;
    this.lastMiddle = this.y;
  }

  /** The surface of the sea. */
  get sea(): number {
    return this.height - (this.height > 500 ? 84 : 56);
  }

  /** Forwards, in points a second. */
  get speed(): number {
    if (this.mode === 'down') return 0;
    return this.mode === 'ready' ? 70 : SPEED + MORE_SPEED * Math.min(1, this.score / HARDEST);
  }

  /** The first tap starts the run, every other one flaps. False when it did nothing. */
  tap(): boolean {
    if (this.mode === 'down') return false;
    if (this.mode === 'ready') {
      this.mode = 'flying';
      this.next = this.x + RUN_UP;
      this.left = 0;
    } else if (this.sinceFlap === 0) {
      // A second finger at the same moment.
      return false;
    }
    this.speedY = FLAP;
    this.sinceFlap = 0;
    this.events.push('flap');
    return true;
  }

  /** Lets time pass, in whole steps. What is left over counts next time. */
  advance(seconds: number): void {
    this.left += seconds;
    // A little less than a step is a step: sixty times a sixtieth is not quite one.
    while (this.left >= STEP - 1e-9) {
      this.left -= STEP;
      this.step();
    }
  }

  /** The part of a step that has passed since the last one, in seconds. For drawing in between. */
  get rest(): number {
    return Math.max(0, this.left);
  }

  take(): readonly WorldEvent[] {
    if (this.events.length === 0) return NOTHING;
    const taken = this.events;
    this.events = [];
    return taken;
  }

  step(): void {
    const d = STEP;
    this.time += d;
    this.sinceFlap += d;
    this.sincePoint += d;
    if (this.mode === 'ready') this.hover(d);
    else if (this.mode === 'down') this.fall(d);
    else this.fly(d);
  }

  private hover(d: number): void {
    this.x += this.speed * d;
    this.y = this.height * 0.42 + Math.sin(this.time * 3) * 9;
    this.angle = Math.cos(this.time * 3) * 0.06;
    if (this.sinceFlap > 0.62) this.sinceFlap = 0;
  }

  private fly(d: number): void {
    this.x += this.speed * d;
    this.speedY = Math.min(FASTEST_FALL, this.speedY + GRAVITY * d);
    this.y += this.speedY * d;
    const lean = this.speedY < 60 ? -0.32 : Math.min(1, this.speedY / 520);
    this.angle += (lean - this.angle) * Math.min(1, d * 9);
    // The widest screen shows less than this ahead of the flier.
    while (this.next < this.x + 1600) this.build();
    for (const gate of this.gates) {
      const dx = gate.x - this.x;
      if (dx > 100) break;
      if (!gate.passed && dx < 0) this.pass(gate);
      if (this.touches(gate, dx)) {
        this.crash();
        return;
      }
    }
    while ((this.gates[0]?.x ?? this.x) < this.x - 330) this.gates.shift();
    if (this.y < 6) {
      this.y = 6;
      this.speedY = Math.max(0, this.speedY);
    }
    if (this.y > this.sea - 4) {
      this.crash();
      this.y = this.sea + 5;
      this.splash();
    }
    this.hour += Math.max(-d * 0.8, Math.min(d * 0.8, hourOf(this.score) - this.hour));
  }

  /** Down to the water, and then afloat on it. */
  private fall(d: number): void {
    this.sinceCrash += d;
    if (!this.afloat) {
      this.speedY += 1500 * d;
      this.y += this.speedY * d;
      this.angle += 7 * d;
      if (this.y >= this.sea + 4) this.splash();
    } else {
      this.y += (this.sea + 6 + Math.sin(this.time * 3) * 3 - this.y) * d * 4;
      this.angle += (0.25 - (this.angle % (Math.PI * 2))) * d * 5;
    }
  }

  private build(): void {
    const hard = Math.min(1, this.built / HARDEST);
    const half = (GAP - LESS_GAP * hard) / 2;
    const low = 92 + half;
    const high = this.sea - 62 - half;
    const anywhere = low + this.random() * (high - low);
    const middle = Math.max(
      this.lastMiddle - FARTHEST,
      Math.min(this.lastMiddle + FARTHEST, anywhere),
    );
    this.lastMiddle = middle;
    this.built++;
    this.gates.push({
      x: this.next,
      top: middle - half,
      bottom: middle + half,
      n: this.built,
      seed: Math.floor(this.random() * 1e6),
      passed: false,
    });
    this.next += 232 - 14 * hard;
  }

  private pass(gate: Gate): void {
    gate.passed = true;
    this.score++;
    this.sincePoint = 0;
    this.events.push('point');
    if (BARS.includes(this.score)) this.events.push('grade');
  }

  /** The upper column, the lower one, and what grows on it: narrower, and a little higher. */
  private touches(gate: Gate, dx: number): boolean {
    return (
      this.near(dx, 31, -900, gate.top - 5) ||
      this.near(dx, 31, gate.bottom + 15, 2000) ||
      this.near(dx, 13, gate.bottom + 5, 2000)
    );
  }

  private near(dx: number, half: number, top: number, bottom: number): boolean {
    const x = Math.max(Math.abs(dx) - half, 0);
    const y = this.y < top ? top - this.y : this.y > bottom ? this.y - bottom : 0;
    return x * x + y * y < BODY * BODY;
  }

  private splash(): void {
    this.afloat = true;
    this.events.push('splash');
  }

  private crash(): void {
    this.mode = 'down';
    this.speedY = -330;
    this.sinceCrash = 0;
    this.events.push('crash');
  }
}

const NOTHING: readonly WorldEvent[] = [];
