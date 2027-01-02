import { Suspense, lazy, useState, type ComponentType } from 'react';
import { t } from '@/i18n';
import { useScreenStore, useSessionStore } from '@/stores';
import { MenuPage, Waiting } from '../components/MenuPage';

// The game is the largest part of the app and the home screen does not need it, so it is fetched apart
// (performance-budgets.md): ahead of time, while the player is still choosing how to play.

/** There once it has been fetched, so that nothing flashes on the way from the lobby to the board. */
let ready: ComponentType | null = null;
const loadGame = () =>
  import('./GameScreen').then((m) => {
    ready = m.GameScreen;
    return ready;
  });

/** Fetches the game before it is asked for; opening it tries again when this fails. */
export function prepareGame(): void {
  if (ready === null) loadGame().catch(() => undefined);
}

/** The game is saved, so going home loses nothing: it can be resumed there. */
function LoadFailed() {
  return (
    <MenuPage
      title={t('game.title')}
      onBack={() => {
        useSessionStore.getState().discard();
        useScreenStore.getState().navigate('home');
      }}
    >
      <p role="alert" className="menu-notice">
        {t('common.loadFailed')}
      </p>
    </MenuPage>
  );
}

const LazyGame = lazy<ComponentType>(() =>
  loadGame().then(
    (page): { default: ComponentType } => ({ default: page }),
    (): { default: ComponentType } => ({ default: LoadFailed }),
  ),
);

export function GamePage() {
  // Chosen once: a game that is open stays the same component.
  const [Page] = useState<ComponentType>(() => ready ?? LazyGame);
  return (
    <Suspense
      fallback={
        <MenuPage title={t('game.title')}>
          <Waiting>{t('common.opening')}</Waiting>
        </MenuPage>
      }
    >
      <Page />
    </Suspense>
  );
}
