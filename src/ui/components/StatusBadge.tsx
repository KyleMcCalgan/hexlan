import { t } from '@/i18n';
import { useStatusStore } from '@/stores';

/** Shows whether the app can start with no internet. */
export function OfflineBadge() {
  const offline = useStatusStore((s) => s.offline);
  const label =
    offline === 'ready'
      ? t('offline.ready')
      : offline === 'preparing'
        ? t('offline.preparing')
        : t('offline.unsupported');
  return (
    <p
      role="status"
      data-testid="offline-status"
      data-state={offline}
      className="rounded border border-ink-900/20 bg-paper-100 px-3 py-2 text-sm"
    >
      {label}
    </p>
  );
}
