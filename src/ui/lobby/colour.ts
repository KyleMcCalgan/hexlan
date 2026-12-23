/** Hue in degrees (0 to 360), strength and brightness from 0 to 1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

const two = (c: number): string =>
  Math.round(c * 255)
    .toString(16)
    .padStart(2, '0');

/** `#rrggbb` in small letters, which is what the host accepts. */
export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${two(channel(5))}${two(channel(3))}${two(channel(1))}`;
}

export function hexToHsv(hex: string): Hsv {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const spread = max - Math.min(r, g, b);
  let sixth = 0;
  if (spread > 0) {
    if (max === r) sixth = (g - b) / spread;
    else if (max === g) sixth = (b - r) / spread + 2;
    else sixth = (r - g) / spread + 4;
  }
  return { h: (sixth * 60 + 360) % 360, s: max === 0 ? 0 : spread / max, v: max };
}
