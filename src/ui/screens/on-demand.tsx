import { Suspense, lazy, type ComponentType, type ReactNode } from 'react';
import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { Button } from '../components/Button';
import { MenuPage, Waiting } from '../components/MenuPage';

function LoadFailed() {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <MenuPage title={t('replays.title')}>
      <p role="alert" className="menu-notice">
        {t('replay.loadFailed')}
      </p>
      <Button
        large
        onClick={() => {
          navigate('home');
        }}
      >
        {t('common.back')}
      </Button>
    </MenuPage>
  );
}

/** A page whose code is fetched when it is opened first. When that fails, it says so instead of breaking the app. */
function onDemand(load: () => Promise<ComponentType>) {
  return lazy<ComponentType>(() =>
    load().then(
      (page): { default: ComponentType } => ({ default: page }),
      (): { default: ComponentType } => ({ default: LoadFailed }),
    ),
  );
}

const Replays = onDemand(() => import('./ReplaysScreen').then((m) => m.ReplaysScreen));
const Replay = onDemand(() => import('./ReplayScreen').then((m) => m.ReplayScreen));

function Loading({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <MenuPage title={t('replays.title')}>
          <Waiting>{t('replay.loading')}</Waiting>
        </MenuPage>
      }
    >
      {children}
    </Suspense>
  );
}

export const ReplaysPage = () => (
  <Loading>
    <Replays />
  </Loading>
);
export const ReplayPage = () => (
  <Loading>
    <Replay />
  </Loading>
);
