import type { MapShape } from '@/engine';
import { t } from '@/i18n';
import { Dialog } from '../../components/Dialog';
import { Thumbnail } from './Pictures';
import { START_IDS, startShape } from './starts';

/** Shapes to go on from. No question before the drawing is replaced: undo has it. */
export function ShapesDialog({
  onPick,
  onClose,
}: {
  onPick: (shape: MapShape) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={t('editor.shapes.title')} wide testId="shapes-dialog" onClose={onClose}>
      <p className="text-center text-sm text-ink-700">{t('editor.shapes.help')}</p>
      <div className="ed-shapes">
        {START_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="tile"
            onClick={() => {
              onPick(startShape(id));
            }}
          >
            <Thumbnail shape={startShape(id)} />
            {t(`editor.start.${id}`)}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
