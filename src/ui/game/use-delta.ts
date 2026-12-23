import { useEffect, useState } from 'react';

const DELTA_MS = 1800;

/** By how much a number changed lately: changes that follow each other quickly are added up. */
export function useDelta(value: number): { delta: number; change: number } {
  const [state, setState] = useState({ value, base: value, change: 0 });
  if (state.value !== value) setState({ ...state, value, change: state.change + 1 });
  useEffect(() => {
    if (state.change === 0) return;
    const timer = window.setTimeout(() => {
      setState((s) => ({ ...s, base: s.value }));
    }, DELTA_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [state.change]);
  return { delta: value - state.base, change: state.change };
}
