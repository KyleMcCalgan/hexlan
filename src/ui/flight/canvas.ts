/** The 2D context of a canvas. A phone that has none cannot show the game, which then says so. */
export function contextOf(
  canvas: HTMLCanvasElement,
  settings?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const g = canvas.getContext('2d', settings);
  if (g === null) throw new Error('No canvas');
  return g;
}

export function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** From one colour at `top` to another at `bottom`. */
export function fade(
  g: CanvasRenderingContext2D,
  top: number,
  bottom: number,
  colours: readonly [string, string],
): CanvasGradient {
  const gradient = g.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, colours[0]);
  gradient.addColorStop(1, colours[1]);
  return gradient;
}

/**
 * Something that is costly to draw, kept as a picture and drawn again only when its key changes. All numbers are points
 * of the world; `x` and `y` say where the picture's corner lies from its middle.
 */
export class Stamp {
  private readonly canvas = document.createElement('canvas');
  private readonly g = contextOf(this.canvas);
  private key: string | number | null = null;
  private scale = 0;

  constructor(
    private readonly x: number,
    private readonly y: number,
    private readonly w: number,
    private readonly h: number,
  ) {}

  /** Draws the picture again if this is not the one it holds. */
  keep(key: string | number, scale: number, draw: (g: CanvasRenderingContext2D) => void): this {
    if (key === this.key && scale === this.scale) return this;
    if (scale !== this.scale) {
      this.canvas.width = Math.ceil(this.w * scale);
      this.canvas.height = Math.ceil(this.h * scale);
      this.scale = scale;
    }
    this.key = key;
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.globalAlpha = 1;
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.g.setTransform(scale, 0, 0, scale, -this.x * scale, -this.y * scale);
    draw(this.g);
    return this;
  }

  put(g: CanvasRenderingContext2D, x: number, y: number, size = 1): void {
    g.drawImage(this.canvas, x + this.x * size, y + this.y * size, this.w * size, this.h * size);
  }
}
