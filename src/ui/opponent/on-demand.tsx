import { lazy, type ComponentType } from 'react';
import { t } from '@/i18n';

/**
 * The windows of a game against the computer are fetched when they are opened first (performance-budgets.md). They are
 * stored for offline use like everything else. When fetching fails, the window says so.
 */
function onDemand<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  return lazy<ComponentType<P>>(() =>
    load().then(
      (part): { default: ComponentType<P> } => ({ default: part }),
      (): { default: ComponentType<P> } => ({ default: LoadFailed }),
    ),
  );
}

function LoadFailed() {
  return (
    <p role="alert" className="menu-notice">
      {t('computer.loadFailed')}
    </p>
  );
}

export const OpponentStep = onDemand(() => import('./OpponentStep').then((m) => m.OpponentStep));
export const DailyStep = onDemand(() => import('../daily/DailyStep').then((m) => m.DailyStep));
export const OpponentDialog = onDemand(() =>
  import('./OpponentDialog').then((m) => m.OpponentDialog),
);
