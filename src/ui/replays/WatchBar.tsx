import { useEffect, useRef } from 'react';
import { t } from '@/i18n';

/**
 * The bar through the whole game. Dragged over a long game it shows where the finger is once per frame and leaves out
 * what lies between, so that nothing queues up.
 */
export function WatchBar({
  position,
  end,
  onJump,
}: {
  position: number;
  end: number;
  onJump: (position: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const wanted = useRef<number | null>(null);
  const frame = useRef(0);
  useEffect(() => {
    const el = input.current;
    // The browser moves the thumb itself while a finger is on it.
    if (el !== null && wanted.current === null) el.value = String(position);
  }, [position]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
    },
    [],
  );
  return (
    <input
      ref={input}
      type="range"
      className="watch-bar"
      min={0}
      max={end}
      step={1}
      defaultValue={position}
      aria-label={t('replay.bar')}
      aria-valuetext={t('replay.position', { n: position, total: end })}
      data-board-avoid=""
      style={{ ['--done' as string]: `${(position / end) * 100}%` }}
      onChange={(e) => {
        const first = wanted.current === null;
        wanted.current = Number(e.currentTarget.value);
        if (!first) return;
        frame.current = requestAnimationFrame(() => {
          const to = wanted.current;
          wanted.current = null;
          if (to !== null) onJump(to);
        });
      }}
    />
  );
}
