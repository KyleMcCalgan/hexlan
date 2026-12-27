import { useCallback } from 'react';

let watcher: IntersectionObserver | null = null;

/** One observer for every badge on the page: what is scrolled away stands still and costs nothing. */
function watch(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null;
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        target.toggleAttribute('data-ba-off', !isIntersecting);
    },
    { rootMargin: '40px' },
  );
  return watcher;
}

/** A ref for a moving picture. */
export function usePause(moves: boolean) {
  return useCallback(
    (element: SVGSVGElement | null) => {
      if (element === null || !moves) return;
      const observer = watch();
      observer?.observe(element);
      return () => {
        observer?.unobserve(element);
      };
    },
    [moves],
  );
}
