import { useState } from 'react';
import type { GameMap } from '@/engine';
import { t } from '@/i18n';
import { useMapStore } from '@/stores';
import { Art } from '../art';
import { Button } from '../components/Button';
import { isKept } from './list';

/** Puts the map of this game into the player's own collection, or says that it is there. */
export function KeepMap({ map }: { map: GameMap }) {
  const kept = useMapStore((s) => isKept(s.maps, map));
  const keep = useMapStore((s) => s.keep);
  const [saved, setSaved] = useState(false);
  if (kept)
    return (
      <p role="status" className="map-kept" data-testid="map-kept">
        <Art name="check" size={18} />
        {t(saved ? 'maps.kept' : 'maps.here')}
      </p>
    );
  return (
    <Button
      onClick={() => {
        keep(map);
        setSaved(true);
      }}
    >
      <Art name="tiles" size={22} />
      {t('maps.keep')}
    </Button>
  );
}
