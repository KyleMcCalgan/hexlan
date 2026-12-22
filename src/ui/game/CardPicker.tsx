import type { Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';
import { RESOURCE_LIST, resourceName } from './format';

interface CardPickerProps {
  /** Cards of each kind the player can choose from. */
  have: Readonly<Record<Resource, number>>;
  chosen: Readonly<Record<Resource, number>>;
  /** Set when no more may be chosen; says why. */
  full?: string | undefined;
  /** The chosen cards are won, not lost. */
  gain?: boolean;
  /** Said under a resource of which there is none to choose. */
  empty?: string;
  onChange: (resource: Resource, n: number) => void;
}

/** Five large tiles, one per resource: tap a tile to choose one more card, and the button under it to put one back. */
export function CardPicker({ have, chosen, full, gain = false, empty, onChange }: CardPickerProps) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {RESOURCE_LIST.map((r) => {
        const n = chosen[r];
        const none = n >= have[r] ? t('pick.noMore') : full;
        return (
          <div
            key={r}
            role="group"
            aria-label={t('pick.group', { resource: t(`resource.${r}`), n, have: have[r] })}
            className="flex flex-col gap-1.5 *:w-full"
            data-testid={`pick-${r}`}
          >
            <button
              type="button"
              className={`pick-tile ${n === 0 ? '' : gain ? 'pick-tile-gain' : 'pick-tile-chosen'}`}
              aria-disabled={none !== undefined || undefined}
              onClick={() => {
                if (none === undefined) onChange(r, n + 1);
              }}
            >
              <Art name={r} size={38} />
              <span className="sr-only">{t('pick.add', { resource: resourceName(r) })}</span>
              {/* The group around the two buttons says these numbers. */}
              <span className="count" aria-hidden="true">
                {have[r] - n}
              </span>
              {n === 0 ? null : (
                <span className={`delta pick-badge ${gain ? '' : 'delta-loss'}`} aria-hidden="true">
                  {gain ? `+${n}` : `−${n}`}
                </span>
              )}
            </button>
            {empty !== undefined && have[r] === 0 ? (
              <p className="flex h-12 items-center justify-center text-center text-xs font-extrabold">
                {empty}
              </p>
            ) : (
              <Button
                className="w-full p-0 text-xl"
                aria-label={t('pick.remove', { resource: resourceName(r) })}
                disabledReason={n === 0 ? t('pick.nothing') : undefined}
                onUnavailable={() => undefined}
                onClick={() => {
                  onChange(r, n - 1);
                }}
              >
                <span aria-hidden="true">−</span>
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
