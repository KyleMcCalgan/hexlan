import { useState } from 'react';

/**
 * The given value, but while `hold` is true the one from before. The totals arrive with the roll, so they are held
 * back until the dice on screen have stopped.
 */
export function useHeld<T>(value: T, hold: boolean): T {
  const [kept, setKept] = useState(value);
  if (!hold && kept !== value) setKept(value);
  return hold ? kept : value;
}
