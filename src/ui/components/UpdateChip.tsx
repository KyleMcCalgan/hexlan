import { t } from '@/i18n';
import { useStatusStore } from '@/stores';

interface UpdateChipProps {
  /** Called when the user taps Update. Never called automatically. */
  onApply: () => void;
}

/** A small chip, never a modal (docs/07-platforms-and-distribution/service-worker-and-offline.md). */
export function UpdateChip({ onApply }: UpdateChipProps) {
  const updateAvailable = useStatusStore((s) => s.updateAvailable);
  if (!updateAvailable) return null;
  return (
    <div
      role="status"
      data-testid="update-chip"
      className="flex items-center gap-3 rounded-md border border-ink-900 bg-paper-200 px-3 py-2 text-sm"
    >
      <span>{t('update.available')}</span>
      <button
        type="button"
        onClick={onApply}
        className="min-h-11 rounded-md bg-ink-900 px-3 text-paper-50"
      >
        {t('update.apply')}
      </button>
    </div>
  );
}
