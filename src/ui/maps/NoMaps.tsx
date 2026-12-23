import { t } from '@/i18n';
import { useMapStore, useScreenStore } from '@/stores';
import { Button } from '../components/Button';
import { MapThumb } from './MapThumb';

/** Two islands, to show what a map can be. */
const EXAMPLE = {
  tiles: ['h0,-1', 'h1,-1', 'h-1,0', 'h0,0', 'h-1,1', 'h3,-1', 'h2,0', 'h3,0', 'h2,1', 'h-2,1'],
  ports: ['e1,-1E', 'e2,1SE', 'e-2,1SE'],
};

/** What stands in place of the list while there are no maps. */
export function NoMaps() {
  return (
    <div className="flex flex-col items-center gap-2 py-2 text-center" data-testid="no-maps">
      <MapThumb shape={EXAMPLE} className="thumb-example" />
      <p className="text-lg font-extrabold">{t('maps.empty')}</p>
      <p className="text-sm text-ink-700">{t('maps.emptyHelp')}</p>
    </div>
  );
}

export function DrawButton({ primary = false }: { primary?: boolean }) {
  const navigate = useScreenStore((s) => s.navigate);
  const setEditing = useMapStore((s) => s.setEditing);
  return (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      large
      onClick={() => {
        setEditing(null);
        navigate('map-editor');
      }}
    >
      {t('maps.draw')}
    </Button>
  );
}
