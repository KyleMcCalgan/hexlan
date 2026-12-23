import { useId, useMemo, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import { t } from '@/i18n';
import { blockedRuns, COLUMNS, ROWS } from './blocked';
import { hsvToHex, type Hsv } from './colour';
import { paintName } from './paint-name';

const within = (n: number): number => Math.min(1, Math.max(0, n));
const percent = (n: number): number => Math.round(n * 100);

/**
 * Strength across and brightness up, for one hue; used by finger, mouse and arrow keys. Places too close to
 * another player's colour are crossed out.
 */
export function PaintSquare({
  value,
  paint,
  taken,
  onChange,
  squareRef,
}: {
  value: Hsv;
  /** The draft as `#rrggbb`, for the spoken value. */
  paint: string;
  taken: readonly string[];
  onChange: (value: Hsv) => void;
  squareRef: Ref<HTMLDivElement>;
}) {
  const hatch = useId();
  const key = taken.join(' ');
  const runs = useMemo(
    () => blockedRuns(value.h, key === '' ? [] : key.split(' ')),
    [value.h, key],
  );

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onChange({
      h: value.h,
      s: within((event.clientX - box.left) / box.width),
      v: within(1 - (event.clientY - box.top) / box.height),
    });
  };
  const press = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
      Home: [-1, 0],
      End: [1, 0],
      PageUp: [0, 0.1],
      PageDown: [0, -0.1],
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    onChange({ h: value.h, s: within(value.s + move[0]), v: within(value.v + move[1]) });
  };

  return (
    <div
      ref={squareRef}
      className="paint-square"
      role="slider"
      tabIndex={0}
      aria-label={t('picker.square')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent(value.s)}
      aria-valuetext={t('picker.value', {
        strength: percent(value.s),
        brightness: percent(value.v),
        name: paintName(paint),
      })}
      style={{ backgroundColor: hsvToHex({ h: value.h, s: 1, v: 1 }) }}
      onKeyDown={press}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        point(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
      }}
    >
      <svg className="paint-blocked" aria-hidden="true" data-testid="paint-blocked">
        <defs>
          <pattern id={hatch} width="9" height="9" patternUnits="userSpaceOnUse">
            <rect className="hatch-veil" width="9" height="9" />
            <path className="hatch-dark" d="M0 9 L9 0" />
            <path className="hatch-light" d="M0 0 L9 9" />
          </pattern>
        </defs>
        {runs.map((r) => (
          <rect
            key={`${r.row}-${r.from}`}
            x={`${(r.from / COLUMNS) * 100}%`}
            y={`${(r.row / ROWS) * 100}%`}
            width={`${(r.length / COLUMNS) * 100}%`}
            height={`${100 / ROWS}%`}
            fill={`url(#${hatch})`}
          />
        ))}
      </svg>
      <span
        className="paint-thumb"
        aria-hidden="true"
        style={{ left: `${value.s * 100}%`, top: `${(1 - value.v) * 100}%`, background: paint }}
      />
    </div>
  );
}
