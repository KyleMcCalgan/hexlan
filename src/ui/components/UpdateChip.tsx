import { t } from '@/i18n';
import { useStatusStore } from '@/stores';
import { Button } from './Button';

interface UpdateChipProps {
  /** Called when the user taps Update. Never called automatically. */
  onApply: () => void;
}

/** A small chip, never a modal (docs/07-platforms-and-distribution/service-worker-and-offline.md). */
export function UpdateChip({ onApply }: UpdateChipProps) {
  const updateAvailable = useStatusStore((s) => s.updateAvailable);
  if (!updateAvailable) return null;
  return (
    <div role="status" data-testid="update-chip" className="bubble flex items-center gap-3">
      <span>{t('update.available')}</span>
      <Button variant="confirm" onClick={onApply}>
        {t('update.apply')}
      </Button>
    </div>
  );
}
