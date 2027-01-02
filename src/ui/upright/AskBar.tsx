import { useEffect, type ReactNode } from 'react';
import type { Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';
import { RESOURCE_LIST, bundleText } from '../game/format';

/** The question about a piece, in place of the buttons: a cross, what it is and costs, a tick under the thumb. */
export function AskBar({
  label,
  about,
  cost,
  either,
  onConfirm,
  onCancel,
}: {
  /** What the tick does, for example "Build a road". */
  label: string;
  /** What it means, when that is more than the price. */
  about?: { title: string; detail: string } | undefined;
  cost: Partial<Record<Resource, number>> | null;
  /** In place of the tick: buttons for what has to be chosen first, such as road or ship. */
  either?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onCancel]);
  return (
    <div role="group" aria-label={label} className="card-row up-ask" data-testid="callout">
      <Button variant="danger" className="w-15" aria-label={t('place.cancel')} onClick={onCancel}>
        <Art name="cross" size={24} />
      </Button>
      {either}
      <div className="min-w-0 grow text-center leading-tight" hidden={either !== undefined}>
        <p className="font-extrabold">{about?.title ?? label}</p>
        {about === undefined ? null : <p className="text-sm">{about.detail}</p>}
        {cost === null ? null : (
          <p className="flex justify-center gap-1.5 text-sm font-extrabold">
            <span className="sr-only">{bundleText(cost)}</span>
            {RESOURCE_LIST.filter((r) => cost[r] !== undefined).map((r) => (
              <span key={r} className="inline-flex items-center" aria-hidden="true">
                <Art name={r} size={20} />
                {cost[r]}
              </span>
            ))}
          </p>
        )}
      </div>
      {either === undefined ? (
        <Button variant="confirm" className="w-22" aria-label={label} onClick={onConfirm}>
          <Art name="check" size={28} />
        </Button>
      ) : null}
    </div>
  );
}
