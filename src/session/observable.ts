export type Unsubscribe = () => void;

/** A value that changes over time. The UI reads `get()` and listens with `subscribe`. */
export interface Observable<T> {
  get(): T;
  /** Called on every change, not with the value at subscription time. */
  subscribe(listener: (value: T) => void): Unsubscribe;
}

export class Store<T> implements Observable<T> {
  private readonly listeners = new Set<(value: T) => void>();

  constructor(private value: T) {}

  get(): T {
    return this.value;
  }

  set(value: T): void {
    if (Object.is(value, this.value)) return;
    this.value = value;
    for (const l of [...this.listeners]) l(value);
  }

  subscribe(listener: (value: T) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
