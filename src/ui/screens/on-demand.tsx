import { Suspense, lazy, type ComponentType } from 'react';
import { t } from '@/i18n';
import { useScreenStore, useSessionStore } from '@/stores';
import { MenuPage, Waiting } from '../components/MenuPage';

type Title = Parameters<typeof t>[0];

/**
 * A page whose code is fetched when it is opened first, so that the app starts with less (performance-budgets.md).
 * It is stored for offline use like everything else. When fetching fails, the page says so instead of breaking the app.
 */
function onDemand(title: Title, load: () => Promise<ComponentType>): ComponentType {
  function LoadFailed() {
    return (
      <MenuPage
        title={t(title)}
        onBack={() => {
          const { screen, mapsFrom, navigate, leaveHelp } = useScreenStore.getState();
          const { session } = useSessionStore.getState();
          if (screen === 'help') leaveHelp();
          else if (session === null) navigate('home');
          else if (screen === 'maps') navigate(mapsFrom);
          else if (screen === 'rules')
            navigate(session.status.get() === 'lobby' ? 'lobby' : 'game');
          else navigate('home');
        }}
      >
        <p role="alert" className="menu-notice">
          {t('common.loadFailed')}
        </p>
      </MenuPage>
    );
  }
  const Page = lazy<ComponentType>(() =>
    load().then(
      (page): { default: ComponentType } => ({ default: page }),
      (): { default: ComponentType } => ({ default: LoadFailed }),
    ),
  );
  return function OnDemand() {
    return (
      <Suspense
        fallback={
          <MenuPage title={t(title)}>
            <Waiting>{t('common.opening')}</Waiting>
          </MenuPage>
        }
      >
        <Page />
      </Suspense>
    );
  };
}

export const RulesPage = onDemand('rules.title', () =>
  import('./RulesScreen').then((m) => m.RulesScreen),
);
export const MapsPage = onDemand('maps.title', () =>
  import('./MapsScreen').then((m) => m.MapsScreen),
);
export const VersionPage = onDemand('about.title', () =>
  import('./VersionScreen').then((m) => m.VersionScreen),
);
export const ReplaysPage = onDemand('replays.title', () =>
  import('./ReplaysScreen').then((m) => m.ReplaysScreen),
);
export const ReplayPage = onDemand('replays.title', () =>
  import('./ReplayScreen').then((m) => m.ReplayScreen),
);
export const MapEditorPage = onDemand('editor.title', () =>
  import('./MapEditorScreen').then((m) => m.MapEditorScreen),
);
export const LeaderboardPage = onDemand('leaderboard.title', () =>
  import('./LeaderboardScreen').then((m) => m.LeaderboardScreen),
);
export const BadgesPage = onDemand('badges.title', () =>
  import('../badges/all').then((m) => m.BadgesScreen),
);
export const HelpPage = onDemand('help.title', () =>
  import('./HelpScreen').then((m) => m.HelpScreen),
);
export const DesignPage = onDemand('design.title', () =>
  import('./DesignScreen').then((m) => m.DesignScreen),
);
