import type { Flyer } from '@/stores';
import { loadArt } from './art';
import { Bits } from './bits';
import { Painter, type Scene } from './draw';
import { LOW, REST, TALL, World, seeded, type WorldEvent } from './world';

/**
 * `ready`: the first picture. `paused`: the app was away, and the run waits for a tap. `turned`: the phone is held the
 * other way now, where the gates would stand elsewhere, so the run waits for it to come back. `down`: the end card.
 */
export type Phase = 'ready' | 'flying' | 'paused' | 'turned' | 'falling' | 'down';

export interface FlightOptions {
  flyer: Flyer;
  scarf: string;
  still: boolean;
  onPhase: (phase: Phase) => void;
  onEvent: (event: WorldEvent, score: number) => void;
  /** Something broke while flying: the game has to say so instead of standing still. */
  onFail: () => void;
}

/** After a crash the sea moves on for this long under the card, and then stands still to spare the battery. */
const CALM = 12;
/** A longer wait between two pictures than this does not count: nobody can fly blind. */
const LONGEST = 0.05;

/** One game on one canvas: the clock, the taps and the picture. */
export class Flight {
  private phase: Phase = 'ready';
  private frame = 0;
  private closed = false;
  private last = 0;
  private world: World;
  private bits = new Bits();
  private readonly watcher = new ResizeObserver(() => {
    this.resized();
  });

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly painter: Painter,
    private readonly options: FlightOptions,
  ) {
    this.world = this.newWorld();
    this.fit();
    this.watcher.observe(canvas);
    document.addEventListener('visibilitychange', this.seen);
    this.wake();
  }

  /** Loads the pictures and starts. Fails when this browser cannot make them. */
  static async open(canvas: HTMLCanvasElement, options: FlightOptions): Promise<Flight> {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    // Sharp enough for both ways to hold this phone.
    const longest = Math.max(window.innerWidth, window.innerHeight);
    const scale = Math.min(4, Math.max(1.5, (longest * ratio) / TALL));
    const [art] = await Promise.all([
      loadArt(scale),
      // Without the font the score is drawn in another one.
      document.fonts.load('20px "Bagel Fat One"').catch(() => undefined),
    ]);
    return new Flight(canvas, new Painter(canvas, art), options);
  }

  get score(): number {
    return this.world.score;
  }

  /** A tap on the sky. */
  tap(): void {
    if (this.closed) return;
    if (this.phase !== 'ready' && this.phase !== 'flying' && this.phase !== 'paused') return;
    this.go('flying');
    this.world.tap();
    this.report();
    this.wake();
  }

  /** The next run, flying at once. The button that asks for it has made its own sound. */
  again(): void {
    if (this.closed) return;
    this.world = this.newWorld();
    this.bits = new Bits();
    this.fit();
    this.world.tap();
    this.world.take();
    this.bits.flap(this.world.y);
    this.go('flying');
    this.wake();
  }

  /** Another flier, or another colour. */
  wear(look: Partial<Pick<FlightOptions, 'flyer' | 'scarf'>>): void {
    Object.assign(this.options, look);
    this.wake();
  }

  close(): void {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.phase = 'down';
    this.watcher.disconnect();
    document.removeEventListener('visibilitychange', this.seen);
  }

  private go(phase: Phase): void {
    if (phase === this.phase) return;
    this.phase = phase;
    this.options.onPhase(phase);
  }

  private newWorld(): World {
    return new World(this.fitting(), seeded(Math.floor(Math.random() * 2 ** 32)));
  }

  private fitting(): number {
    return this.canvas.clientHeight >= this.canvas.clientWidth ? TALL : LOW;
  }

  private fit(): void {
    // How a script can learn the height of the camera's cutout: a style that has it and does nothing else here.
    const notch = parseFloat(getComputedStyle(this.canvas).getPropertyValue('scroll-padding-top'));
    this.painter.size(this.world.height, Number.isNaN(notch) ? 0 : notch);
  }

  private resized(): void {
    const fits = this.world.height === this.fitting();
    if (this.phase === 'ready' && !fits) this.world = this.newWorld();
    else if (this.phase === 'turned' && fits) this.go('paused');
    else if ((this.phase === 'flying' || this.phase === 'paused') && !fits) this.go('turned');
    this.fit();
    this.safely(() => {
      this.draw();
    });
    this.wake();
  }

  private readonly seen = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      if (this.phase === 'flying') this.go('paused');
    } else this.wake();
  };

  /** Whether the next picture would be different from this one. */
  private get moving(): boolean {
    if (document.hidden) return false;
    if (this.phase === 'ready') return !this.options.still;
    if (this.phase === 'down') return this.world.sinceCrash < CALM;
    return this.phase === 'flying' || this.phase === 'falling';
  }

  /** Starts the clock if it stands, and draws once in any case. */
  private wake(): void {
    if (this.closed || this.frame !== 0) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    this.safely(() => {
      const passed = Math.min(LONGEST, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      if (this.moving) {
        this.world.advance(passed);
        this.bits.advance(passed);
        this.report();
        if (this.phase === 'falling' && this.world.sinceCrash >= REST) this.go('down');
      }
      this.draw();
      if (this.moving) this.frame = requestAnimationFrame(this.tick);
    });
  };

  private draw(): void {
    const { flyer, scarf, still } = this.options;
    const scene: Scene = { world: this.world, bits: this.bits, flyer, scarf, still };
    this.painter.draw(scene, this.world.rest);
  }

  /** What has happened becomes puffs, cards and drops here, and sounds outside. */
  private report(): void {
    const { world, bits } = this;
    for (const event of world.take()) {
      if (event === 'flap') bits.flap(world.y);
      else if (event === 'grade') bits.grade();
      else if (event === 'splash') bits.splash(world.sea);
      else if (event === 'crash') {
        bits.crash(world.y, this.options.flyer === 'robber');
        this.go('falling');
      }
      this.options.onEvent(event, world.score);
    }
  }

  private safely(run: () => void): void {
    try {
      run();
    } catch {
      this.close();
      this.options.onFail();
    }
  }
}
