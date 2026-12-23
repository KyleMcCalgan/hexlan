import { useState } from 'react';
import type { MapShape } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../../art';
import { MapPreview } from '../../board/MapPreview';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';

const seedOf = (n: number) => `preview-${String(n).padStart(6, '0')}`;
let shuffles = 0;

/** How a game on this map could look; every shuffle is another draw. */
export function PreviewDialog({ shape, onClose }: { shape: MapShape; onClose: () => void }) {
  const [seed, setSeed] = useState(() => seedOf(shuffles));
  return (
    <Dialog title={t('editor.preview.title')} full testId="preview-dialog" onClose={onClose}>
      <div className="ed-preview sea">
        <MapPreview shape={shape} seed={seed} />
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
        </div>
      </div>
    </Dialog>
  );
}
