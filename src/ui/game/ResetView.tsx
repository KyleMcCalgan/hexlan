import { t } from '@/i18n';
import { Art } from '../art';

/** Puts a board that was moved back where it was. Beside the card stack and its buy button. */
export function ResetView({ onReset }: { onReset: () => void }) {
  return (
    <button
      type="button"
      aria-label={t('board.resetView')}
      className="btn ui-scale absolute bottom-(--safe-b) left-[calc(var(--safe-l)+var(--rail)+62px)] rounded-full p-0"
      onClick={onReset}
    >
      <Art name="recentre" size={24} />
    </button>
  );
}
