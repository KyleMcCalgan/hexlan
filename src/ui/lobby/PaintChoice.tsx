import { useId, type Ref } from 'react';
import { t } from '@/i18n';
import { SeatBadge } from '../board/SeatMarker';
import type { Seat } from '../board/preview-data';
import { ownerOf, type Other } from './others';
import { paintName } from './paint-name';
import { SWATCHES } from './swatches';

/** The ready-made colours, one tap each, and the way to any other colour. Real radio buttons. */
export function PaintChoice({
  seat,
  value,
  others,
  onChange,
  onAny,
  anyRef,
}: {
  /** The number of the player's shape. */
  seat: Seat;
  value: string;
  others: readonly Other[];
  onChange: (paint: string) => void;
  onAny: () => void;
  anyRef: Ref<HTMLButtonElement>;
}) {
  const group = useId();
  const custom = !SWATCHES.some((s) => s.paint === value);
  return (
    <fieldset className="min-w-0">
      <legend className="group-title">{t('lobby.colour')}</legend>
      <p className="paint-current" aria-hidden="true">
        {paintName(value)}
      </p>
      <div className="swatches">
        {SWATCHES.map((s) => {
          const owner = ownerOf(s.paint, others);
          const name = t(s.name);
          return (
            <label key={s.paint} className="swatch">
              <input
                type="radio"
                name={group}
                value={s.paint}
                checked={s.paint === value}
                disabled={owner !== undefined}
                aria-label={
                  owner === undefined ? name : t('colour.taken', { colour: name, name: owner.name })
                }
                onChange={() => {
                  onChange(s.paint);
                }}
              />
              <SeatBadge seat={seat} paint={s.paint} size={34} />
              {owner === undefined ? null : <span className="swatch-cross" aria-hidden="true" />}
            </label>
          );
        })}
      </div>
      <button
        ref={anyRef}
        type="button"
        className="card-row paint-any"
        data-chosen={custom}
        onClick={onAny}
      >
        <span className="paint-wheel" aria-hidden="true" />
        <span>{t('picker.any')}</span>
        {custom ? <SeatBadge seat={seat} paint={value} size={28} /> : null}
      </button>
    </fieldset>
  );
}
