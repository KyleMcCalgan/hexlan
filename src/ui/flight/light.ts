/** The colours of one moment of the day. */
export interface Light {
  readonly sky: readonly [string, string];
  readonly sea: readonly [string, string];
  readonly far: string;
  readonly mid: string;
  readonly dark: string;
  readonly cloud: string;
  /** Laid over everything but the flier; null at noon. */
  readonly tint: string | null;
}

interface Hour extends Omit<Light, 'tint'> {
  readonly tint: readonly [number, number, number, number];
}

const MORNING: Hour = {
  sky: ['#a9bcc6', '#e3e4da'],
  sea: ['#7fa9ad', '#547f88'],
  far: '#a3b6ba',
  mid: '#7d9a80',
  dark: '#6a8670',
  cloud: '#f4f4ef',
  tint: [178, 192, 196, 0.2],
};
const NOON: Hour = {
  sky: ['#3f9fe0', '#c9ecfa'],
  sea: ['#2b8fdb', '#1268b8'],
  far: '#93c6dd',
  mid: '#63ab45',
  dark: '#478c30',
  cloud: '#ffffff',
  tint: [255, 255, 255, 0],
};
const SUNSET: Hour = {
  sky: ['#e2604f', '#ffd47a'],
  sea: ['#d98a6a', '#8a4a72'],
  far: '#dd8a6e',
  mid: '#a5604e',
  dark: '#874a46',
  cloud: '#ffdcb4',
  tint: [255, 138, 40, 0.16],
};
const NIGHT: Hour = {
  sky: ['#0a1c4a', '#3c6cb4'],
  sea: ['#12407c', '#081f47'],
  far: '#2a5090',
  mid: '#17386a',
  dark: '#102a54',
  cloud: '#5f83b8',
  tint: [10, 26, 78, 0.34],
};
const HOURS = [MORNING, NOON, SUNSET, NIGHT];

const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);

/** A colour between two, both `#rrggbb`. */
export function mix(a: string, b: string, t: number): string {
  const of = (at: number) => Math.round(part(a, at) + (part(b, at) - part(a, at)) * t);
  return `rgb(${of(1)},${of(3)},${of(5)})`;
}

/** The light at an hour from 1 to 4; in between it is on its way from one to the next. */
export function lightAt(hour: number): Light {
  const at = Math.max(0, Math.min(3, hour - 1));
  const from = Math.min(2, Math.floor(at));
  const t = at - from;
  const a = HOURS[from] ?? MORNING;
  const b = HOURS[from + 1] ?? NIGHT;
  const tint = (n: 0 | 1 | 2 | 3) => a.tint[n] + (b.tint[n] - a.tint[n]) * t;
  const strength = tint(3);
  return {
    sky: [mix(a.sky[0], b.sky[0], t), mix(a.sky[1], b.sky[1], t)],
    sea: [mix(a.sea[0], b.sea[0], t), mix(a.sea[1], b.sea[1], t)],
    far: mix(a.far, b.far, t),
    mid: mix(a.mid, b.mid, t),
    dark: mix(a.dark, b.dark, t),
    cloud: mix(a.cloud, b.cloud, t),
    tint:
      strength < 0.005
        ? null
        : `rgba(${Math.round(tint(0))},${Math.round(tint(1))},${Math.round(tint(2))},${strength.toFixed(3)})`,
  };
}
