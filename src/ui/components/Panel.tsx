import type { ReactNode } from 'react';

interface PanelProps {
  title?: string;
  children: ReactNode;
}

/** Squared corners, hairline border, no shadow stack. */
export function Panel({ title, children }: PanelProps) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-ink-900/20 bg-paper-50 p-4">
      {title === undefined ? null : <h2 className="text-xl font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
