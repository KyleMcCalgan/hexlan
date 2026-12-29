import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BADGE_RULES } from '../../src/badges';
import { Bits } from '../../src/ui/flight/bits';
import { lightAt } from '../../src/ui/flight/light';
import {
  BARS,
  FARTHEST,
  LOW,
  STEP,
  TALL,
  World,
  gradeOf,
  hourOf,
  seeded,
  type WorldEvent,
} from '../../src/ui/flight/world';

const HEIGHTS = [TALL, LOW] as const;
const seeds = fc.integer({ min: 0, max: 2 ** 32 - 1 });

/** Flaps when it is about to sink out of the gap ahead: it knows no more than a player sees. */
function pilot(world: World): void {
  const gate = world.gates.find((g) => g.x - world.x > -52);
  const target = gate === undefined ? world.height * 0.42 : (gate.top + gate.bottom) / 2 + 30;
  if (world.y > target && world.speedY > -60) world.tap();
}

/** A run of the pilot until this score, or until it crashes. */
function flown(height: number, seed: number, score: number): World {
  const world = new World(height, seeded(seed));
  world.tap();
  for (let i = 0; i < 120 * 400 && world.mode === 'flying' && world.score < score; i++) {
    pilot(world);
    world.step();
  }
  return world;
}

/** A flying world with its first gates built. */
function started(height: number = TALL): World {
  const world = new World(height, seeded(3));
  world.tap();
  world.step();
  return world;
}

const picture = (world: World) => ({
  mode: world.mode,
  x: world.x,
  y: world.y,
  score: world.score,
  hour: world.hour,
  gates: world.gates.map((g) => [g.x, g.top, g.bottom, g.seed]),
});

describe('the bars of the hidden game', () => {
  it('are those of its badge', () => {
    const rule = BADGE_RULES.find((r) => r.id === 'when-sheep-fly');
    expect(rule?.bars.more).toEqual([...BARS]);
  });

  it('move the day on', () => {
    expect([0, 9, 10, 24, 25, 49, 50, 99, 100, 999].map(gradeOf)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
    expect([0, 10, 25, 50, 100].map(hourOf)).toEqual([1, 2, 3, 4, 4]);
    expect(lightAt(1).sky[0]).toBe('rgb(169,188,198)');
    expect(lightAt(2).tint).toBeNull();
    expect(lightAt(4).sky[0]).toBe('rgb(10,28,74)');
    expect(lightAt(9)).toEqual(lightAt(4));
  });
});

describe('the world of the hidden game', () => {
  it('is the same for the same seed and the same taps, and another for another seed', async () => {
    await fc.assert(
      fc.property(
        seeds,
        fc.array(fc.integer({ min: 1, max: 80 }), { maxLength: 60 }),
        (seed, waits) => {
          const run = () => {
            const world = new World(TALL, seeded(seed));
            world.tap();
            for (const wait of waits) {
              for (let i = 0; i < wait; i++) world.step();
              world.tap();
            }
            return picture(world);
          };
          expect(run()).toEqual(run());
        },
      ),
      { numRuns: 50 },
    );
    expect(picture(flown(TALL, 1, 3))).not.toEqual(picture(flown(TALL, 2, 3)));
  });

  it('does not depend on how often the screen draws', () => {
    // A tap every 17/30 of a second, on the pictures all these screens have in common.
    const run = (perSecond: number) => {
      const world = new World(TALL, seeded(4));
      const every = (perSecond * 17) / 30;
      for (let frame = 0; frame < perSecond * 4; frame++) {
        if (frame % every === 0) world.tap();
        world.advance(1 / perSecond);
      }
      return picture(world);
    };
    const usual = run(60);
    expect(usual.x).toBeGreaterThan(300);
    for (const perSecond of [30, 90, 120, 240]) expect(run(perSecond)).toEqual(usual);
  });

  it('stands still before the first tap, and a second finger at once does nothing', () => {
    const world = new World(TALL, seeded(1));
    world.advance(5);
    expect(world.mode).toBe('ready');
    expect(Math.abs(world.y - TALL * 0.42)).toBeLessThan(10);
    expect(world.gates).toEqual([]);
    expect(world.tap()).toBe(true);
    expect(world.tap()).toBe(false);
    expect(world.take()).toEqual(['flap']);
    expect(world.take()).toEqual([]);
  });

  it('gives a point for each gate that is passed, and says when one brings a grade', () => {
    const world = new World(TALL, seeded(8));
    world.tap();
    const events: WorldEvent[] = [];
    while (world.score < 26 && world.mode === 'flying') {
      pilot(world);
      world.step();
      events.push(...world.take());
    }
    expect(world.score).toBe(26);
    expect(events.filter((e) => e === 'point')).toHaveLength(26);
    expect(events.filter((e) => e === 'grade')).toHaveLength(2);
    expect(world.gates.filter((g) => g.passed).every((g) => g.n <= 26)).toBe(true);
    // The light is on its way from noon to sunset.
    expect(world.hour).toBeGreaterThan(2);
    expect(world.hour).toBeLessThanOrEqual(3);
  });

  it.each([
    ['the upper column', (top: number) => top - 20],
    ['the edge of the upper column', (top: number) => top + 6],
    ['the lower column', (_: number, bottom: number) => bottom + 20],
    ['what grows on the lower column', (_: number, bottom: number) => bottom - 6],
  ])('ends at %s', (_, at) => {
    const world = started();
    const [gate] = world.gates;
    if (gate === undefined) throw new Error('No gate');
    world.x = gate.x - 5;
    world.y = at(gate.top, gate.bottom);
    world.speedY = 0;
    world.step();
    expect(world.mode).toBe('down');
    expect(world.take()).toContain('crash');
    // Nothing brings it back, and it comes to rest on the water.
    expect(world.tap()).toBe(false);
    world.advance(4);
    expect(world.take()).toContain('splash');
    expect(Math.abs(world.y - world.sea)).toBeLessThan(12);
    expect(world.score).toBe(0);
  });

  it('flies through the middle of a gap, and past a column that is still ahead', () => {
    const world = started();
    const [gate] = world.gates;
    if (gate === undefined) throw new Error('No gate');
    world.x = gate.x - 1;
    world.y = (gate.top + gate.bottom) / 2;
    world.step();
    expect(world.mode).toBe('flying');
    world.x = gate.x - 60;
    world.y = gate.top - 40;
    world.step();
    expect(world.mode).toBe('flying');
  });

  it('ends in the sea without a tap, and never leaves the top of the sky', () => {
    for (const height of HEIGHTS) {
      const sinking = started(height);
      sinking.advance(3);
      expect(sinking.mode).toBe('down');
      expect(sinking.take()).toEqual(['flap', 'crash', 'splash']);
      const rising = started(height);
      for (let i = 0; i < 150; i++) {
        rising.tap();
        rising.step();
        expect(rising.y).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it('builds gates that fit between the sky and the sea, each within reach of the one before', async () => {
    await fc.assert(
      fc.property(seeds, fc.constantFrom(...HEIGHTS), (seed, height) => {
        const world = new World(height, seeded(seed));
        world.tap();
        let last = height * 0.42;
        let far = 0;
        for (let i = 0; i < 100; i++) {
          // Held in the air, to see many gates without flying well.
          const next = world.gates.find((g) => !g.passed);
          world.y = next === undefined ? last : (next.top + next.bottom) / 2;
          world.speedY = 0;
          for (const gate of world.gates) {
            if (gate.n <= far) continue;
            far = gate.n;
            const middle = (gate.top + gate.bottom) / 2;
            expect(gate.top).toBeGreaterThanOrEqual(90);
            expect(gate.bottom).toBeLessThanOrEqual(world.sea - 60);
            expect(gate.bottom - gate.top).toBeGreaterThanOrEqual(142 - 1e-6);
            expect(Math.abs(middle - last)).toBeLessThanOrEqual(FARTHEST + 1e-6);
            last = middle;
          }
          world.x += 100;
          world.step();
        }
        expect(far).toBeGreaterThan(30);
      }),
      { numRuns: 60 },
    );
  });

  it('can be flown past a hundred points, whatever the seed', async () => {
    await fc.assert(
      fc.property(seeds, fc.constantFrom(...HEIGHTS), (seed, height) => {
        const world = flown(height, seed, 105);
        expect(world.score).toBe(105);
        expect(world.hour).toBe(4);
        // Gates that have gone by are forgotten.
        expect(world.gates.length).toBeLessThan(14);
      }),
      { numRuns: 60 },
    );
  });
});

describe('puffs, drops and cards', () => {
  it('are gone after a while, all of them', () => {
    const bits = new Bits();
    bits.flap(100);
    bits.crash(100, true);
    bits.splash(500);
    bits.grade();
    expect(bits.all).toHaveLength(3 + 14 + 16 + 22);
    for (let i = 0; i < 60; i++) bits.advance(STEP);
    expect(bits.all.length).toBeGreaterThan(0);
    for (let i = 0; i < 240; i++) bits.advance(STEP);
    expect(bits.all).toEqual([]);
  });
});
