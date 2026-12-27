import type { ReactNode } from 'react';
import type { Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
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

/** What is wanted: a tap on a kind asks for one more. */
export function GetRow({
  count,
  off,
  label,
  onTap,
}: {
  count: (resource: Resource) => number;
  off: (resource: Resource) => boolean;
  /** What the tile says to a screen reader. */
  label: (resource: Resource, n: number) => string;
  onTap: (resource: Resource) => void;
}) {
  return (
    <div className="up-five">
      {RESOURCE_LIST.map((r) => {
        const n = count(r);
        return (
          <button
            key={r}
            type="button"
            className={`pick-tile up-get ${n > 0 ? 'pick-tile-gain' : ''}`}
            aria-disabled={off(r) || undefined}
            data-testid={`get-${r}`}
            onClick={() => {
              onTap(r);
            }}
          >
            <Art name={r} size={32} />
            <span className="sr-only">{label(r, n)}</span>
            {n === 0 ? null : (
              <span className="delta pick-badge" aria-hidden="true">{`+${n}`}</span>
            )}
          </button>
        );
      })}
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
