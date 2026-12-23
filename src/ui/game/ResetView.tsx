import { t } from '@/i18n';
import { Art } from '../art';
import { useUpright } from '../hooks/use-upright';

/** Puts a board that was moved back where it was. Beside the card stack and its buy button; upright above the ribbon. */
export function ResetView({ onReset }: { onReset: () => void }) {
  const upright = useUpright();
  return (
    <button
      type="button"
      aria-label={t('board.resetView')}
      className={`btn ui-scale absolute rounded-full p-0 ${upright ? 'right-(--safe-r) bottom-[calc(var(--foot)+8px)]' : 'bottom-(--safe-b) left-[calc(var(--safe-l)+var(--rail)+62px)]'}`}
      onClick={onReset}
    >
      <Art name="recentre" size={24} />
    </button>
  );
}
