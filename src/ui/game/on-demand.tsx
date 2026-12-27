import { Suspense, lazy, useState, type ComponentProps, type ComponentType } from 'react';
import { t } from '@/i18n';
import { Dialog } from '../components/Dialog';
import { Waiting } from '../components/MenuPage';
import type { BoardList as List } from './BoardList';
import type { EventLog as Log } from './EventLog';
import type { StatsPage as Stats } from './StatsPage';
import type { SummaryDialog as Summary } from './SummaryDialog';

// The pages with charts and long lists are not needed to play a game, so they are fetched when they are opened first, or when a game
// ends (performance-budgets.md). They are stored for offline use like everything else.

function onDemand<P extends object>(
  load: () => Promise<ComponentType<P>>,
  failed: ComponentType<P>,
): ComponentType<P> {
  return lazy<ComponentType<P>>(() =>
    load().then(
      (page): { default: ComponentType<P> } => ({ default: page }),
      (): { default: ComponentType<P> } => ({ default: failed }),
    ),
  );
}

const Failed = () => (
  <p role="alert" className="menu-notice">
    {t('common.loadFailed')}
  </p>
);

/** A page inside a window that is already open. */
function inWindow<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Page = onDemand<P>(load, Failed);
  return function OnDemand(props: P) {
    return (
      <Suspense fallback={<Waiting>{t('common.opening')}</Waiting>}>
        <Page {...props} />
      </Suspense>
    );
  };
}

export const StatsPage = inWindow<ComponentProps<typeof Stats>>(() =>
  import('./StatsPage').then((m) => m.StatsPage),
);
export const EventLog = inWindow<ComponentProps<typeof Log>>(() =>
  import('./EventLog').then((m) => m.EventLog),
);
export const BoardList = inWindow<ComponentProps<typeof List>>(() =>
  import('./BoardList').then((m) => m.BoardList),
);

type SummaryProps = ComponentProps<typeof Summary>;
/** There as soon as it has been fetched, so that nothing flashes on the way from the winner to the summary. */
let ready: typeof Summary | null = null;
const loadSummary = () =>
  import('./SummaryDialog').then((m) => {
    ready = m.SummaryDialog;
    return ready;
  });
const LazySummary = onDemand<SummaryProps>(loadSummary, ({ onClose }) => (
  <Dialog title={t('end.summary')} onClose={onClose} testId="summary">
    <Failed />
  </Dialog>
));

/** Fetches the summary before it is asked for; opening it tries again when this fails. */
export function prepareSummary(): void {
  loadSummary().catch(() => undefined);
}

export function SummaryDialog(props: SummaryProps) {
  // Chosen once: a window that is open stays the same window.
  const [Page] = useState<ComponentType<SummaryProps>>(() => ready ?? LazySummary);
  return (
    <Suspense
      fallback={
        <Dialog title={t('end.summary')} onClose={props.onClose}>
          <Waiting>{t('common.opening')}</Waiting>
        </Dialog>
      }
    >
      <Page {...props} />
    </Suspense>
  );
}
