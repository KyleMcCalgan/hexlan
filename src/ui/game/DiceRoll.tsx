import { useLayoutEffect, useRef } from 'react';
import { Art, DieDots } from '../art';
import { dieSides } from './dice';
import { TUMBLE_MS } from './show';

/** Half the edge of a cube in the picture's own units. */
const HALF = 24;
const SIDES = [1, 2, 3, 4, 5, 6];

function Cube({ value, lean }: { value: number; lean: 1 | -1 }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const svg = ref.current;
    if (svg === null) return;
    const draw = (left: number) => {
      for (const { value: n, matrix, facing, shade } of dieSides(value, left, HALF, lean)) {
        for (const part of svg.querySelectorAll<SVGGElement>(`[data-side="${n}"]`)) {
          part.setAttribute('transform', `matrix(${matrix.map((v) => v.toFixed(4)).join(' ')})`);
          part.style.visibility = facing > 0.01 ? 'visible' : 'hidden';
        }
        svg
          .querySelector(`[data-shade="${n}"]`)
          ?.setAttribute('opacity', (shade * 0.42).toFixed(3));
      }
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const turn = (now: number) => {
      const left = 1 - Math.min(1, Math.max(0, (now - start) / TUMBLE_MS));
      draw(left ** 2.2);
      if (left > 0) frame = requestAnimationFrame(turn);
    };
    turn(start);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value, lean]);
  return (
    <svg
      ref={ref}
      viewBox="-40 -40 80 80"
      className={`die-throw die-throw-${lean === 1 ? 'left' : 'right'}`}
    >
      {/* Square plates under the rounded sides close the gaps at the corners. */}
      {SIDES.map((n) => (
        <g key={`plate-${n}`} data-side={n}>
          <rect x="-23.5" y="-23.5" width="47" height="47" rx="5" fill="#d3bd93" />
        </g>
      ))}
      {SIDES.map((n) => (
        <g key={`side-${n}`} data-side={n}>
          <rect x="-24" y="-24" width="48" height="48" rx="9" fill="#fffdf7" />
          <DieDots value={n} />
          <rect data-shade={n} x="-24" y="-24" width="48" height="48" rx="9" fill="#8a5f2a" />
        </g>
      ))}
    </svg>
  );
}

/**
 * A roll over the middle of the board. The host has already decided the numbers; the cubes turn until they show them.
 * When it leaves, the dice shrink towards the ribbon, which keeps showing them.
 */
export function DiceRoll({
  dice,
  label,
  leaving,
}: {
  dice: readonly [number, number];
  label: string;
  leaving: boolean;
}) {
  const seven = dice[0] + dice[1] === 7;
  return (
    <div
      className={`roll-result ${leaving ? 'roll-leaving' : ''}`}
      aria-hidden="true"
      data-testid="roll-result"
    >
      <div className="flex">
        <Cube value={dice[0]} lean={1} />
        <Cube value={dice[1]} lean={-1} />
      </div>
      <p className={`ribbon roll-label ${seven ? 'roll-seven' : 'px-6 text-xl'}`}>
        {seven ? <Art name="robber" size={40} /> : null}
        {label}
      </p>
    </div>
  );
}
