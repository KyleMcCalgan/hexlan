import { useId } from 'react';
import type { Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { RESOURCE_LIST } from './format';

/** The five resources, one of which Monopoly is played on. */
export function MonopolyTiles({
  chosen,
  onChoose,
}: {
  chosen: Resource | null;
  onChoose: (resource: Resource) => void;
}) {
  const name = useId();
  return (
    <fieldset className="grid grid-cols-5 gap-1.5">
      <legend className="sr-only">{t('dev.monopoly')}</legend>
      {RESOURCE_LIST.map((r) => (
        <label key={r} className="tile min-h-20 flex-col gap-0.5 px-1 text-sm">
          <input
            type="radio"
            name={name}
            checked={chosen === r}
            onChange={() => {
              onChoose(r);
            }}
          />
          {t(`resource.${r}`)}
          <Art name={r} size={42} />
          <span className="tile-tick" aria-hidden="true">
            <Art name="check" size={12} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}
