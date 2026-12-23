import type { ReactNode } from 'react';
import type { Resource } from '@/engine';
import { t } from '@/i18n';
import { Button } from '../components/Button';
import { RESOURCE_LIST, resourceName } from '../game/format';

/** What the three places of a sheet hold: above the hand, the hand, and the buttons. */
export interface SheetParts {
  body: ReactNode;
  hand: ReactNode;
  actions: ReactNode;
}

/** A name for the row below it, and something short at the other end. */
export function Line({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="up-line">
      <span className="shrink-0 font-display">{title}</span>
      {children}
    </div>
  );
}

/** A button to put one back under each resource that has something. Its height is there even when empty. */
export function MinusRow({
  has,
  onBack,
  empty,
}: {
  has: (resource: Resource) => boolean;
  onBack: (resource: Resource) => void;
  /** Said in place of the button, such as that the bank has none. */
  empty?: (resource: Resource) => string | null;
}) {
  return (
    <div className="up-five up-minus-row">
      {RESOURCE_LIST.map((r) => {
        const note = empty?.(r) ?? null;
        if (note !== null)
          return (
            <span key={r} className="up-minus-note">
              {note}
            </span>
          );
        return has(r) ? (
          <Button
            key={r}
            className="up-minus"
            aria-label={t('pick.remove', { resource: resourceName(r) })}
            onClick={() => {
              onBack(r);
            }}
          >
            <span aria-hidden="true">−</span>
          </Button>
        ) : (
          <span key={r} />
        );
      })}
    </div>
  );
}
