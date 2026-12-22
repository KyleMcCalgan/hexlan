import { useEffect, useRef } from 'react';
import { t } from '@/i18n';
import { Art, type ArtName } from '../art';

interface StepperProps {
  label: string;
  /** Picture in front of the buttons, so it is clear what is being counted. */
  art?: ArtName;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

const HOLD_DELAY_MS = 400;
const HOLD_REPEAT_MS = 120;

/** Quantity control for trades and discards. Holding a button repeats it. */
export function Stepper({ label, art, value, min, max, onChange }: StepperProps) {
  const current = useRef(value);
  const timers = useRef<{ delay?: number; repeat?: number }>({});
  useEffect(() => {
    current.current = value;
  }, [value]);

  const stop = () => {
    window.clearTimeout(timers.current.delay);
    window.clearInterval(timers.current.repeat);
    timers.current = {};
  };
  useEffect(() => stop, []);

  const step = (direction: 1 | -1) => {
    const next = Math.min(max, Math.max(min, current.current + direction));
    if (next !== current.current) {
      current.current = next;
      onChange(next);
    }
  };
  const press = (direction: 1 | -1) => {
    step(direction);
    stop();
    timers.current.delay = window.setTimeout(() => {
      timers.current.repeat = window.setInterval(() => {
        step(direction);
      }, HOLD_REPEAT_MS);
    }, HOLD_DELAY_MS);
  };

  const button = 'btn rounded-full p-0 text-xl touch-none';
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-2">
      {art === undefined ? null : <Art name={art} size={32} />}
      <button
        type="button"
        aria-label={t('stepper.decrease')}
        className={button}
        onPointerDown={() => {
          press(-1);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') step(-1);
        }}
      >
        <span aria-hidden="true">-</span>
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-lg font-bold tabular-nums">
        {value}
      </output>
      <button
        type="button"
        aria-label={t('stepper.increase')}
        className={button}
        onPointerDown={() => {
          press(1);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') step(1);
        }}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
