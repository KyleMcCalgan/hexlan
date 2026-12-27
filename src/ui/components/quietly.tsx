import { Component, lazy, type ComponentType, type ReactNode } from 'react';

/** For decoration that is fetched when it is needed: when that fails, there is nothing to see and nothing in the way. */
export function quietly<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  return lazy<ComponentType<P>>(() =>
    load().then(
      (part): { default: ComponentType<P> } => ({ default: part }),
      (): { default: ComponentType<P> } => ({ default: () => null }),
    ),
  );
}

/** A fault in it costs the decoration and never the game around it: without this, React takes the whole page away. */
export class Harmless extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
