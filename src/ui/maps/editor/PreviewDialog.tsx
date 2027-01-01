import { useState } from 'react';
import type { Fog, MapShape } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../../art';
import { Icon } from './Pictures';
import { MapPreview } from '../../board/MapPreview';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';

const seedOf = (n: number) => `preview-${String(n).padStart(6, '0')}`;
let shuffles = 0;

/** How a game on this map could look; every shuffle is another draw. */
export function PreviewDialog({
  shape,
  fog,
  onClose,
}: {
  shape: MapShape;
  fog: Fog | null;
  onClose: () => void;
}) {
  /** With fog the game begins under it; a tap shows what may lie below. */
  const [lifted, setLifted] = useState(false);
  const [seed, setSeed] = useState(() => seedOf(shuffles));
  return (
    <Dialog title={t('editor.preview.title')} full testId="preview-dialog" onClose={onClose}>
      <div className="ed-preview sea">
        <MapPreview shape={shape} seed={seed} fog={lifted ? null : fog} />
        <div className="ed-shuffle">
          <Button
            variant="primary"
            onClick={() => {
              shuffles += 1;
              setSeed(seedOf(shuffles));
            }}
          >
            <Art name="dice" size={26} />
            {t('editor.preview.shuffle')}
          </Button>
          {fog === null ? null : (
            <Button
              aria-pressed={lifted}
              onClick={() => {
                setLifted(!lifted);
              }}
            >
              <Icon name={lifted ? 'fog' : 'eye'} size={24} />
              {t(lifted ? 'editor.preview.fog' : 'editor.preview.lift')}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
