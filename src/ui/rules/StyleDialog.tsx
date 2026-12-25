import type { PresetId } from '@/engine';
import { t } from '@/i18n';
import { PRESET_IDS } from '@/session';
import { Art } from '../art';
import { Dialog } from '../components/Dialog';

/** Ready-made rules, each with what makes it different. One tap picks one and sets every rule. */
export function StyleDialog({
  style,
  alone,
  onPick,
  onClose,
}: {
  style: PresetId;
  /** Against the computer, where no description may speak of the timer. */
  alone: boolean;
  onPick: (id: PresetId) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={t('rules.style.pick')} onClose={onClose} testId="style-dialog">
      {PRESET_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className="card-row rules-pick"
          aria-current={id === style || undefined}
          onClick={() => {
            onPick(id);
          }}
        >
          <span className="min-w-0 grow">
            <span className="block text-lg leading-tight font-extrabold">
              {t(`rules.preset.${id}`)}
            </span>
            <span className="block text-sm">
              {t(alone && id === 'twoPlayer' ? 'rules.style.twoPlayerAlone' : `rules.style.${id}`)}
            </span>
          </span>
          {id === style ? <Art name="check" size={22} /> : null}
        </button>
      ))}
    </Dialog>
  );
}
