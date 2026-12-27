import { L } from './prims';

/** Rolling ground from side to side, down to the foot of the tile. */
export function Land({ f, y, dip = 7 }: { f: string; y: number; dip?: number }) {
  return <path d={`M-50 ${y}Q-24 ${y - dip} 4 ${y}T50 ${y - 2}V60H-50z`} fill={f} />;
}

/** A few light strokes on the water. */
export function Waves({ y, c = '#ffffff66' }: { y: number; c?: string }) {
  return (
    <L
      c={c}
      w={1.2}
      d={`M-36 ${y}q3 -2.5 6 0t6 0M16 ${y + 4}q3 -2.5 6 0t6 0M-16 ${y + 13}q3 -2.5 6 0t6 0M22 ${y + 17}q3 -2.5 6 0`}
    />
  );
}
