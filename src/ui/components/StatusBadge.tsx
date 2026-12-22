import { t } from '@/i18n';
import { useStatusStore } from '@/stores';
import { Art } from '../art';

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
      className="bubble flex items-center justify-center gap-2 text-center"
    >
      {offline === 'ready' ? <Art name="check" size={16} className="text-ok" /> : null}
      {label}
    </p>
  );
}
