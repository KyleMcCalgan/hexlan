import { t } from '@/i18n';
import type { GameMap } from '@/engine';
import { STANDARD_HEXES } from '@/session';
import { useMapStore } from '@/stores';
import { Dialog } from '../components/Dialog';
import { MapList } from './MapList';
import { MapThumb } from './MapThumb';
import { DrawButton, NoMaps } from './NoMaps';

const STANDARD = { tiles: [...STANDARD_HEXES], ports: [] };

/** The host picks the map for the next game: one tap on a card. */
export function MapPicker({
  chosen,
  onPick,
  onRandom,
  onClose,
}: {
  chosen: string | undefined;
  onPick: (map: GameMap) => void;
  /** Offers the standard island too, where there is no other way back to it. */
  onRandom?: () => void;
  onClose: () => void;
}) {
  const none = useMapStore((s) => s.maps.length === 0);
  return (
    <Dialog title={t('maps.pick')} onClose={onClose} testId="map-picker">
      <div className="map-wide">
        {onRandom === undefined ? null : (
          <button type="button" className="card-row map-row" onClick={onRandom}>
            <MapThumb shape={STANDARD} className="thumb-row" />
            <span className="map-name min-w-0 grow">{t('lobby.map.random')}</span>
          </button>
        )}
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
