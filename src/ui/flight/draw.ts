import type { Flyer } from '@/stores';
import type { Art, SpriteName } from './art';
import type { Bits } from './bits';
import { Stamp, circle, contextOf, fade } from './canvas';
import { drawColumns, drawToken, putSprite } from './columns';
import { lightAt, type Light } from './light';
import { HOME_OF, drawPlace } from './scenery';
import { REST, gradeOf, seeded, type Gate, type World } from './world';

const CLOUD = new Path2D(
  'M10 36a10 10 0 0 1 4-19 15 15 0 0 1 28-6 13 13 0 0 1 22 7 10 10 0 0 1 14 18z',
);
const MOON = new Path2D('M0 -10a10 10 0 1 0 6 16a9 9 0 0 1 -6 -16z');
const STAR = new Path2D(
  'M0 -6L1.8 -1.9L6 -1.5L2.8 1.4L3.7 5.7L0 3.5L-3.7 5.7L-2.8 1.4L-6 -1.5L-1.8 -1.9z',
);

/** Where a cloud hangs, as a part of the height, and how large it is. */
const CLOUDS = [
  [0.2, 1.15],
  [0.34, 0.8],
  [0.13, 0.95],
] as const;
const random = seeded(11);
const STARS = Array.from({ length: 60 }, () => [random(), random() * 0.8, 0.7 + random() * 1.3]);
/** Half the width of a column with room for its token. */
const COLUMN = 42;
/** Links of the scarf behind the first one. */
const LINKS = [1, 2, 3, 4, 5, 6];

export interface Scene {
  world: World;
  bits: Bits;
  flyer: Flyer;
  /** The colour of the scarf: the player's own. */
  scarf: string;
  /** Nothing shakes on a phone that asks for less motion. */
  still: boolean;
}

/** Draws the world on a canvas of any size. What costs much is kept as pictures (`Stamp`). */
export class Painter {
  private readonly g: CanvasRenderingContext2D;
  /** Pixels to a point of the world. */
  private scale = 1;
  /** Points across. */
  private width = 0;
  private height = 0;
  /** Room for a camera at the top of the screen, in points. */
  private notch = 0;
  private light: Light = lightAt(1);
  /** The light changes in small steps, so that what it colours is not drawn again in every frame. */
  private shade = -1;
  private sky: string | CanvasGradient = '';
  private farSea: string | CanvasGradient = '';
  private nearSea: string | CanvasGradient = '';
  private readonly cloud = new Stamp(-4, -2, 90, 42);
  private readonly far = new Stamp(-126, -108, 262, 112);
  private readonly near = new Stamp(-140, -164, 280, 168);
  private readonly glow = new Stamp(-46, -46, 92, 92);
  private readonly score = new Stamp(-42, -42, 84, 88);
  private readonly columns = new Map<Gate, Stamp>();
  private spare: Stamp[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly art: Art,
  ) {
    this.g = contextOf(canvas, { alpha: false });
  }

  /** Fits the canvas to its place on the screen. `notch` is in pixels of the page. */
  size(worldHeight: number, notch: number): void {
    // More pixels than this cost a phone much and show nothing.
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [this.canvas.clientWidth || 1, this.canvas.clientHeight || 1];
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.height = worldHeight;
    this.scale = this.canvas.height / worldHeight;
    this.width = this.canvas.width / this.scale;
    this.notch = (notch * ratio) / this.scale;
    this.shade = -1;
    this.columns.clear();
    this.spare = [];
  }

  /** `rest` is the time since the last step of the world: the picture is that much ahead, and so moves evenly. */
  draw(scene: Scene, rest: number): void {
    const { world, bits, flyer, still } = scene;
    const { g, width, height } = this;
    const { hour, time, sea } = world;
    const horizon = sea - (height > 500 ? 46 : 30);
    const flierX = Math.min(width * 0.3, 210);
    const camera = world.x + world.speed * rest;
    const flierY = world.y + (world.mode === 'flying' ? world.speedY * rest : 0);
    this.relight(hour, horizon, sea, flyer);

    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const shake = Math.max(0, 1 - world.sinceCrash * 2.6);
    if (world.mode === 'down' && shake > 0 && !still)
      g.translate(Math.sin(time * 90) * 6 * shake, Math.cos(time * 71) * 5 * shake);

    g.globalAlpha = 1;
    g.fillStyle = this.sky;
    g.fillRect(-10, -10, width + 20, horizon + 12);
    this.heavens(world, horizon);
    this.distance(camera, horizon, hour);

    for (const gate of world.gates) {
      const x = gate.x - camera + flierX;
      if (x > width + 60) break;
      if (x > -60) this.gate(gate, x, sea, hour);
    }
    this.tidy(world);

    this.crest(-off(camera, 1, 74), sea + 3 + Math.sin(time * 2) * 1.5, 6, 74, this.nearSea, 0.55);
    if (this.light.tint !== null) {
      g.fillStyle = this.light.tint;
      g.fillRect(-10, -10, width + 20, height + 20);
    }
    this.flier(scene, flierX, flierY);
    this.crest(-off(camera, 1.25, 96), sea + 24, 7, 96, this.light.sea[1], 0.3);
    this.ripples(camera, sea + 44, 1.35, 150, 0.22);
    this.flying(bits, flierX);
    if (world.mode === 'flying' || (world.mode === 'down' && world.sinceCrash < REST))
      this.points(world);
  }

  private relight(hour: number, horizon: number, sea: number, flyer: Flyer): void {
    const shade = Math.round(hour * 25);
    if (shade !== this.shade) {
      this.shade = shade;
      this.light = lightAt(shade / 25);
      this.sky = fade(this.g, 0, horizon, this.light.sky);
      this.farSea = fade(this.g, horizon, this.height, this.light.sea);
      this.nearSea = fade(this.g, sea, this.height, this.light.sea);
    }
    const { light, scale } = this;
    this.cloud.keep(shade, scale, (g) => {
      g.fillStyle = light.cloud;
      g.fill(CLOUD);
    });
    this.far.keep(shade, scale, (g) => {
      drawPlace(g, 'far', light, hour);
    });
    this.near.keep(`${flyer}${shade}`, scale, (g) => {
      drawPlace(g, HOME_OF[flyer], light, hour);
    });
  }

  /** Stars, the moon and the sun. */
  private heavens(world: World, horizon: number): void {
    const { g, width, height } = this;
    const { hour, time } = world;
    const night = Math.max(0, hour - 3);
    if (night > 0) {
      g.fillStyle = '#fff';
      for (const [i, [x = 0, y = 0, r = 1]] of STARS.entries()) {
        g.globalAlpha = night * (0.45 + 0.55 * Math.abs(Math.sin(time * 1.3 + i)));
        circle(g, x * width, y * horizon, r);
      }
      if (world.score >= 100) this.fallingStars(time, night);
      g.globalAlpha = night;
      g.fillStyle = '#fff3c4';
      g.save();
      g.translate(width * 0.8, height * 0.2);
      g.scale(2.2, 2.2);
      g.fill(MOON);
      g.restore();
    }
    this.sun(width * 0.2, height * 0.2, 26, '#fff3b0', 1 - Math.abs(hour - 2));
    this.sun(width * 0.68, horizon - 18, 58, '#ffe9a0', 1 - Math.abs(hour - 3));
    g.globalAlpha = 1;
  }

  private fallingStars(time: number, night: number): void {
    const { g, width } = this;
    g.strokeStyle = '#fff3c4';
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const way = (time * 0.5 + i / 3) % 1;
      const x = width * (1.1 - way * 1.2) + i * 40;
      const y = 40 + i * 70 + way * 130;
      g.globalAlpha = night * Math.sin(way * Math.PI);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 42, y - 24);
      g.stroke();
    }
  }

  private sun(x: number, y: number, r: number, colour: string, strength: number): void {
    if (strength <= 0) return;
    const { g } = this;
    g.fillStyle = colour;
    g.globalAlpha = strength * 0.25;
    circle(g, x, y, r * 1.5);
    g.globalAlpha = strength;
    circle(g, x, y, r);
  }

  /** Clouds, mountains, the sea up to the horizon and the place the flier comes from. */
  private distance(camera: number, horizon: number, hour: number): void {
    const { g, width, height } = this;
    g.globalAlpha = 0.8;
    for (let x = -off(camera, 0.12, 630), i = 0; x < width + 100; x += 210, i++) {
      const [y, size] = CLOUDS[i % 3] ?? CLOUDS[0];
      this.cloud.put(g, x, height * y, size);
    }
    g.globalAlpha = 1;
    for (let x = -off(camera, 0.1, 420); x < width + 200; x += 420) {
      this.far.put(g, x + 120, horizon + 2, 1.05);
      this.far.put(g, x + 330, horizon + 2, 0.62);
    }
    g.fillStyle = this.farSea;
    g.fillRect(-10, horizon, width + 20, height - horizon + 10);
    const dusk = 1 - Math.abs(hour - 3);
    if (dusk > 0) {
      g.globalAlpha = dusk * 0.7;
      g.fillStyle = '#ffe9a0';
      for (let i = 0; i < 4; i++)
        g.fillRect(width * 0.68 - 44 + i * 9, horizon + 6 + i * 8, 88 - i * 18, 2.4);
      g.globalAlpha = 1;
    }
    for (let x = -off(camera, 0.3, 440); x < width + 200; x += 440)
      this.near.put(g, x + 180, horizon + 9);
    this.ripples(camera, horizon + 22, 0.45, 130, 0.28);
  }

  private gate(gate: Gate, x: number, sea: number, hour: number): void {
    const { g, height } = this;
    let stamp = this.columns.get(gate);
    if (stamp === undefined) {
      stamp = this.spare.pop() ?? new Stamp(-COLUMN, 0, COLUMN * 2, height);
      stamp.keep(gate.n, this.scale, (on) => {
        drawColumns(on, this.art, gate, sea);
      });
      this.columns.set(gate, stamp);
    }
    // On whole pixels, so that the tiles stay sharp.
    stamp.put(g, Math.round(x * this.scale) / this.scale, 0);
    if (hour > 2.6) {
      // Lanterns, so that the gap can be seen at night.
      this.glow.keep(1, this.scale, drawGlow);
      g.globalAlpha = Math.min(1, hour - 2.6) * 0.8;
      this.glow.put(g, x, gate.top - 6);
      this.glow.put(g, x, gate.bottom + 16);
      g.globalAlpha = 1;
    }
  }

  /** The pictures of gates that have gone by are used for the next ones. */
  private tidy(world: World): void {
    if (this.columns.size === 0) return;
    const first = world.gates[0]?.n ?? Infinity;
    for (const [gate, stamp] of this.columns)
      if (gate.n < first || !world.gates.includes(gate)) {
        this.columns.delete(gate);
        this.spare.push(stamp);
      }
  }

  private flier({ world, flyer, scarf }: Scene, x: number, y: number): void {
    const { g } = this;
    const { time } = world;
    const down = world.mode === 'down';
    const beat = Math.sin(Math.min(1, world.sinceFlap / 0.3) * Math.PI);
    const wing = -0.15 - beat * 1.75 + (down ? Math.sin(time * 30) * 0.4 : 0);
    g.save();
    g.translate(x, y);
    g.rotate(world.angle);
    const stretch = 1 + beat * 0.06;
    g.scale(1.02 / stretch, 1.02 * stretch);
    if (flyer === 'sheep') {
      if (!down) {
        this.wing('sheep-wing', 2, -6, wing + 0.45, 0.84);
        this.scarf(time, scarf);
      }
      this.sprite(down ? 'sheep-down' : 'sheep');
      if (!down) this.wing('sheep-wing', -3, -4, wing, 1);
    } else if (flyer === 'gull') {
      if (!down) this.wing('gull-wing', 4, -6, wing + 0.4, 0.8);
      this.sprite(down ? 'gull-down' : 'gull');
      this.wing('gull-wing', -1, -4, wing, 0.95);
    } else {
      const lift = beat * 0.32 + Math.sin(time * 14) * 0.04;
      this.wing('robber-wing', 8, 0, lift, 1, 1 - beat * 0.45);
      this.sprite(down ? 'robber-down' : 'robber');
    }
    g.restore();
  }

  private sprite(name: SpriteName): void {
    putSprite(this.g, this.art, name, 0, 0);
  }

  private wing(
    name: SpriteName,
    x: number,
    y: number,
    angle: number,
    size: number,
    tall = 1,
  ): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(size, size * tall);
    this.sprite(name);
    g.restore();
  }

  /** Waves behind the sheep, with a dark edge. */
  private scarf(time: number, colour: string): void {
    const { g } = this;
    g.beginPath();
    g.moveTo(10, 5);
    for (const i of LINKS)
      g.lineTo(10 - i * 7, 5 + Math.sin(time * 13 - i * 0.8) * i * 0.85 - i * 0.5);
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#3a120a';
    g.lineWidth = 8.5;
    g.stroke();
    g.strokeStyle = colour;
    g.lineWidth = 6;
    g.stroke();
  }

  /** The front of the sea: a row of waves with everything below it. */
  private crest(
    from: number,
    y: number,
    amount: number,
    length: number,
    fill: string | CanvasGradient,
    foam: number,
  ): void {
    const { g, width, height } = this;
    g.beginPath();
    g.moveTo(from, y);
    for (let x = from; x < width + length; x += length) {
      g.quadraticCurveTo(x + length / 4, y - amount, x + length / 2, y);
      g.quadraticCurveTo(x + length * 0.75, y + amount, x + length, y);
    }
    g.lineTo(width + length * 2, height + 10);
    g.lineTo(-length - 10, height + 10);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = `rgb(255 255 255 / ${foam})`;
    g.lineWidth = 2.6;
    g.stroke();
  }

  private ripples(camera: number, y: number, speed: number, apart: number, strength: number): void {
    const { g, width } = this;
    g.strokeStyle = `rgb(255 255 255 / ${strength})`;
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.beginPath();
    for (let x = -off(camera, speed, apart); x < width + 40; x += apart) {
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 8, y - 6, x + 16, y);
      g.quadraticCurveTo(x + 24, y + 5, x + 32, y);
    }
    g.stroke();
  }

  private flying(bits: Bits, flierX: number): void {
    const { g, width } = this;
    for (const bit of bits.all) {
      const left = bit.life / bit.max;
      g.save();
      g.translate((bit.kind === 'star' ? width / 2 : flierX) + bit.x, bit.y);
      g.globalAlpha = Math.min(1, left * 1.6);
      if (bit.kind === 'puff') {
        g.globalAlpha = left * 0.8;
        g.fillStyle = '#fffaf0';
        circle(g, 0, 0, 3 + (1 - left) * 7);
      } else if (bit.kind === 'drop') {
        g.fillStyle = '#dff3fb';
        circle(g, 0, 0, 3.2);
      } else if (bit.kind === 'star') {
        g.rotate(bit.angle);
        g.fillStyle = '#ffe583';
        g.strokeStyle = '#a86b00';
        g.lineWidth = 1;
        g.fill(STAR);
        g.stroke(STAR);
      } else {
        g.rotate(bit.angle);
        g.fillStyle = '#fff6dc';
        g.strokeStyle = '#7a4a00';
        g.lineWidth = 1.3;
        g.fillRect(-6, -9, 12, 18);
        g.strokeRect(-6, -9, 12, 18);
        g.fillStyle = bit.colour;
        g.fillRect(-3.8, -6.5, 7.6, 10);
      }
      g.restore();
    }
    g.globalAlpha = 1;
  }

  private points(world: World): void {
    const { height, scale } = this;
    const [y, r] = height > 500 ? [62, 33] : [46, 28];
    const pop = Math.max(0, 1 - world.sincePoint * 3.5);
    this.score.keep(world.score, scale * 1.1, (g) => {
      drawToken(g, 0, 0, r, String(world.score), gradeOf(world.score));
    });
    this.score.put(this.g, this.width / 2, y + this.notch, 1 + pop * 0.22);
  }
}

/** How far a row that repeats every `length` points has moved on, when it moves at a part of the camera's speed. */
const off = (camera: number, speed: number, length: number) => (camera * speed) % length;

function drawGlow(g: CanvasRenderingContext2D): void {
  const glow = g.createRadialGradient(0, 0, 2, 0, 0, 46);
  glow.addColorStop(0, 'rgb(255 200 90 / .75)');
  glow.addColorStop(1, 'rgb(255 181 46 / 0)');
  g.fillStyle = glow;
  g.fillRect(-46, -46, 92, 92);
}
