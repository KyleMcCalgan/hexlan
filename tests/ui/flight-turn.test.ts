import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../../src/ui/flight/world';

// The pictures need a browser; what is tested here is the clock, the phases and the taps.
vi.mock('../../src/ui/flight/art', () => ({ loadArt: () => Promise.resolve(new Map()) }));
const drawn = vi.hoisted((): { world: unknown; broken: boolean } => ({
  world: null,
  broken: false,
}));
vi.mock('../../src/ui/flight/draw', () => ({
  Painter: class {
    size() {
      // Nothing to fit.
    }
    draw(scene: { world: unknown }) {
      if (drawn.broken) throw new Error('No memory');
      drawn.world = scene.world;
    }
  },
}));
const { Flight } = await import('../../src/ui/flight/flight');

const canvas = { clientWidth: 390, clientHeight: 760 };
const page = { hidden: false, seen: () => undefined as unknown };
let frames: ((now: number) => void)[] = [];
let now = 0;
let resized = () => undefined as unknown;
let stopped = 0;
const world = () => drawn.world as World;

beforeEach(() => {
  frames = [];
  now = 0;
  stopped = 0;
  page.hidden = false;
  drawn.broken = false;
  Object.assign(canvas, { clientWidth: 390, clientHeight: 760 });
  vi.stubGlobal('window', { innerWidth: 390, innerHeight: 760, devicePixelRatio: 3 });
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '0px' }));
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => frames.push(run));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(run: () => void) {
        resized = run;
      }
      observe() {
        // The test says when the size changes.
      }
      disconnect() {
        stopped++;
      }
    },
  );
  vi.stubGlobal('document', {
    get hidden() {
      return page.hidden;
    },
    fonts: { load: () => Promise.resolve([]) },
    addEventListener: (_: string, run: () => void) => {
      page.seen = run;
    },
    removeEventListener: () => {
      stopped++;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function opened(still = false) {
  const phases: string[] = [];
  const events: string[] = [];
  const fail = vi.fn();
  const flight = await Flight.open(canvas as unknown as HTMLCanvasElement, {
    flyer: 'sheep',
    scarf: '#2f62d8',
    still,
    onPhase: (phase) => phases.push(phase),
    onEvent: (event) => events.push(event),
    onFail: fail,
  });
  return { flight, phases, events, fail };
}

/** Lets the browser draw this many pictures, as far as anybody asks for them. */
function draw(count: number): void {
  for (let i = 0; i < count; i++) {
    now += 1000 / 60;
    const waiting = frames;
    frames = [];
    for (const run of waiting) run(now);
  }
}
function hide(hidden: boolean): void {
  page.hidden = hidden;
  page.seen();
}
function turn(): void {
  [canvas.clientWidth, canvas.clientHeight] = [canvas.clientHeight, canvas.clientWidth];
  resized();
}

describe('a run of the hidden game', () => {
  it('goes from the first tap to the card, and the next one starts at once', async () => {
    const { flight, phases, events } = await opened();
    draw(5);
    flight.tap();
    draw(180);
    expect(phases).toEqual(['flying', 'falling', 'down']);
    expect(events).toEqual(['flap', 'crash', 'splash']);
    flight.tap();
    expect(phases).toHaveLength(3);
    flight.again();
    draw(10);
    expect(phases.at(-1)).toBe('flying');
    expect(flight.score).toBe(0);
    // The button has made the sound of this tap.
    expect(events).toHaveLength(3);
  });

  it('stands still when nothing moves, and is gone when it is closed', async () => {
    const { flight } = await opened(true);
    draw(2);
    expect(frames).toEqual([]);
    flight.wear({ flyer: 'gull' });
    expect(frames).toHaveLength(1);
    draw(1);
    flight.tap();
    draw(60 * 20);
    expect(frames).toEqual([]);
    flight.close();
    expect(stopped).toBe(2);
    hide(true);
    draw(1);
    expect(frames).toEqual([]);
  });

  it('waits for a tap after the app was away', async () => {
    const { flight, phases } = await opened();
    flight.tap();
    draw(20);
    hide(true);
    expect(frames).toEqual([]);
    const { x, y } = world();
    now += 60_000;
    hide(false);
    draw(30);
    expect(phases.at(-1)).toBe('paused');
    expect([world().x, world().y]).toEqual([x, y]);
    flight.tap();
    draw(2);
    expect(phases.at(-1)).toBe('flying');
    // The minute away does not count.
    expect(world().x - x).toBeLessThan(20);
  });

  it('waits while the phone is turned, and goes on when it is turned back', async () => {
    const { flight, phases } = await opened();
    turn();
    draw(1);
    expect(world().height).toBe(400);
    turn();
    draw(1);
    expect(world().height).toBe(640);
    flight.tap();
    draw(20);
    const running = world();
    turn();
    draw(5);
    flight.tap();
    expect(phases.at(-1)).toBe('turned');
    turn();
    expect(phases.at(-1)).toBe('paused');
    flight.tap();
    draw(2);
    expect(phases.at(-1)).toBe('flying');
    expect(world()).toBe(running);
  });

  it('flies on when only the size changes', async () => {
    const { flight, phases } = await opened();
    flight.tap();
    draw(10);
    canvas.clientHeight = 700;
    resized();
    draw(2);
    expect(phases).toEqual(['flying']);
  });

  it('says so when it cannot draw', async () => {
    const { fail } = await opened();
    drawn.broken = true;
    draw(3);
    expect(fail).toHaveBeenCalledOnce();
    expect(frames).toEqual([]);
  });

  it('stays closed when it cannot draw at a new size', async () => {
    const { flight, phases, fail } = await opened();
    flight.tap();
    draw(5);
    drawn.broken = true;
    canvas.clientHeight = 700;
    resized();
    drawn.broken = false;
    flight.tap();
    flight.again();
    draw(120);
    expect(fail).toHaveBeenCalledOnce();
    expect(frames).toEqual([]);
    expect(phases).toEqual(['flying']);
  });
});
