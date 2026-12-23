import { useEffect, useRef, type ReactNode } from 'react';

/** Two taps this close together are one double tap. */
const DOUBLE_TAP_MS = 400;

/**
 * The bottom of the upright screen: the hand, what stands above it and the buttons below it. `id` names what is in
 * it now. When that changes under the thumb, the second half of a double tap must not press the button that came in
 * its place, so a tick can never end the turn.
 */
export function Foot({
  id,
  onHeight,
  children,
}: {
  id: string;
  /** Its height in pixels, whenever it changes: the board is framed above it. */
  onHeight: (height: number) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef({ id, at: -Infinity });
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const observer = new ResizeObserver(() => {
      onHeight(Math.round(el.offsetHeight));
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [onHeight]);
  return (
    <div
      ref={ref}
      className="up-foot"
      onClickCapture={(e) => {
        // A keyboard or a screen reader has no double tap.
        if (e.detail === 0) return;
        const before = last.current;
        last.current = { id, at: e.timeStamp };
        if (before.id === id || e.timeStamp - before.at > DOUBLE_TAP_MS) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}
