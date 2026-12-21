import { useSyncExternalStore } from 'react';
import type { Observable } from '@/session';

/** Subscribes a component to a session value. */
export function useObservable<T>(observable: Observable<T>): T {
  return useSyncExternalStore(
    (onChange) => observable.subscribe(onChange),
    () => observable.get(),
  );
}
