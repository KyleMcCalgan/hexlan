import { t } from '@/i18n';
import { useMapStore, useScreenStore } from '@/stores';
import { Art } from '../art';

/** The way from Home to the collection. */
export function MapsButton() {
  const navigate = useScreenStore((s) => s.navigate);
  const n = useMapStore((s) => s.maps.length);
  return (
    <button
      type="button"
      className="card-row tally-button"
      onClick={() => {
        navigate('maps');
      }}
    >
      <Art name="tiles" size={34} />
      <span className="flex min-w-0 grow flex-col text-left">
        <span className="text-lg font-extrabold">{t('maps.title')}</span>
        <span className="text-sm text-ink-700">
          {n === 0 ? t('maps.none') : n === 1 ? t('maps.one') : t('maps.count', { n })}
        </span>
      </span>
      <Art name="chevron" size={18} />
    </button>
  );
}
