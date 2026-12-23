import { t } from '@/i18n';
import type { GameMap } from '@/engine';
import { useMapStore } from '@/stores';
import { Dialog } from '../components/Dialog';
import { MapList } from './MapList';
import { DrawButton, NoMaps } from './NoMaps';

/** The host picks the map for the next game: one tap on a card. */
export function MapPicker({
  chosen,
  onPick,
  onClose,
}: {
  chosen: string | undefined;
  onPick: (map: GameMap) => void;
  onClose: () => void;
}) {
  const none = useMapStore((s) => s.maps.length === 0);
  return (
    <Dialog title={t('maps.pick')} onClose={onClose} testId="map-picker">
      <div className="map-wide">
        {none ? (
          <NoMaps />
        ) : (
          <MapList
            chosen={chosen}
            onPick={({ map }) => {
              onPick(map);
            }}
          />
        )}
        <DrawButton primary={none} />
      </div>
    </Dialog>
  );
}
