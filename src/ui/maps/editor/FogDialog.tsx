import type { Fog } from '@/engine';
import { t } from '@/i18n';
import { Dialog } from '../../components/Dialog';
import { Toggle } from '../../components/Options';

/** What a map hides until somebody builds beside it (D-129). Picking the map turns it on in the rules of the game. */
export function FogDialog({
  fog,
  onChange,
  onClose,
}: {
  fog: Fog | null;
  onChange: (fog: Fog | null) => void;
  onClose: () => void;
}) {
  const hidden = { tiles: fog?.tiles === true, numbers: fog?.numbers === true };
  const row = (what: 'tiles' | 'numbers', id: 'fogTiles' | 'fogNumbers') => (
    <Toggle
      label={t(`rules.${id}`)}
      note={t(`rules.${id}.note`)}
      checked={hidden[what]}
      states={[t('common.off'), t('common.on')]}
      onChange={(on) => {
        const tiles = what === 'tiles' ? on : hidden.tiles;
        const numbers = what === 'numbers' ? on : hidden.numbers;
        onChange(
          tiles || numbers
            ? { ...(tiles ? { tiles } : {}), ...(numbers ? { numbers } : {}) }
            : null,
        );
      }}
    />
  );
  return (
    <Dialog title={t('editor.fog.title')} testId="fog-dialog" onClose={onClose}>
      <p className="text-center text-sm text-ink-700">{t('editor.fog.help')}</p>
      <div className="mt-2 flex flex-col gap-2">
        {row('tiles', 'fogTiles')}
        {row('numbers', 'fogNumbers')}
      </div>
    </Dialog>
  );
}
