import type { ReactNode } from 'react';
import { Backdrop, Sprig } from '../art/Scenery';

interface MenuPageProps {
  /** The ribbon over the panel. */
  title: string;
  /** Lets the panel use the width of a phone held sideways (pairing). */
  wide?: boolean;
  testId?: string;
  children: ReactNode;
}

/** The page of every portrait screen: sea and islands behind one cream panel under a ribbon. */
export function MenuPage({ title, wide = false, testId, children }: MenuPageProps) {
  return (
    <main className="menu-page" data-testid={testId}>
      <Backdrop />
      <MenuCard title={<h1 className="ribbon">{title}</h1>} wide={wide}>
        {children}
      </MenuCard>
    </main>
  );
}

/** The cream panel alone. `title` is the ribbon element, so that it can be a heading or a label. */
export function MenuCard({
  title,
  wide = false,
  children,
}: {
  title: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`menu-card ${wide ? 'menu-card-wide' : ''}`}>
      <div className="menu-title">
        <Sprig />
        {title}
        <Sprig flip />
      </div>
      <div className="menu-body">{children}</div>
    </div>
  );
}

/** A wait of unknown length, with the reason in words. */
export function Waiting({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-2 text-center">
      <span className="spinner" aria-hidden="true" />
      <p role="status" className="font-bold">
        {children}
      </p>
    </div>
  );
}
