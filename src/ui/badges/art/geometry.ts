export const round = (n: number): number => Math.round(n * 100) / 100;

/** A corner of a pointy-topped hexagon, 0 at the top and on clockwise. */
export const corner = (i: number, r: number): readonly [number, number] => {
  const a = ((i * 60 - 90) * Math.PI) / 180;
  return [round(Math.cos(a) * r), round(Math.sin(a) * r)];
};

export const hexPath = (r: number, y = 0): string =>
  `M${[0, 1, 2, 3, 4, 5]
    .map((i) => {
      const [a, b] = corner(i, r);
      return `${a} ${round(b + y)}`;
    })
    .join('L')}z`;

export const SIX = [0, 1, 2, 3, 4, 5] as const;

/** `count` numbers from 0. */
export const upTo = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
