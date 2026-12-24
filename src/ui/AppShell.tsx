import type { ReactNode } from 'react';
import { useScreenStore, useSessionStore } from '@/stores';
import { useTapSounds } from './hooks/use-tap-sounds';
import { HomeScreen } from './screens/HomeScreen';
import { JoinScreen } from './screens/JoinScreen';
import { GameScreen } from './screens/GameScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { MapsScreen } from './screens/MapsScreen';
import { DesignPage, HelpPage, MapEditorPage, ReplayPage, ReplaysPage } from './screens/on-demand';
import { RulesScreen } from './screens/RulesScreen';
import { VersionScreen } from './screens/VersionScreen';
import { Splash } from './Splash';

interface AppShellProps {
  onApplyUpdate: () => void;
}

/** The current screen of the state machine, under the splash screen while the app opens. */
export function AppShell({ onApplyUpdate }: AppShellProps) {
  useTapSounds();
  return (
    <>
      <CurrentScreen onApplyUpdate={onApplyUpdate} />
      <Splash />
    </>
  );
}

function CurrentScreen({ onApplyUpdate }: AppShellProps) {
  const screen = useScreenStore((s) => s.screen);
  const helpFrom = useScreenStore((s) => s.helpFrom);
  const hasSession = useSessionStore((s) => s.session !== null);
  switch (screen) {
    case 'join':
      return hasSession && useSessionStore.getState().session?.role === 'host' ? (
        <LobbyScreen />
      ) : (
        <JoinScreen />
      );
    case 'lobby':
      return <LobbyScreen />;
    case 'game':
      return <Game />;
    case 'help':
      return helpFrom === 'game' ? <Game over={<HelpPage />} /> : <HelpPage />;
    case 'rules': {
      const status = useSessionStore.getState().session?.status.get();
      return status === 'playing' || status === 'paused' || status === 'ended' ? (
        <Game over={<RulesScreen />} />
      ) : (
        <RulesScreen />
      );
    }
    case 'leaderboard':
      return <LeaderboardScreen />;
    case 'maps':
      return <MapsScreen />;
    case 'map-editor':
      return <MapEditorPage />;
    case 'replays':
      return <ReplaysPage />;
    case 'replay':
      return <ReplayPage />;
    case 'about':
      return <VersionScreen />;
    case 'design':
      return <DesignPage />;
    case 'home':
      return <HomeScreen onApplyUpdate={onApplyUpdate} />;
  }
}

/**
 * The game, and a page to read over it: the rulebook or the rules of this game. The game stays as it is underneath,
 * out of sight and out of reach, so that nothing half done is lost and its sounds still say when it is the player's turn.
 */
function Game({ over }: { over?: ReactNode }) {
  return (
    <>
      <div className={over === undefined ? 'contents' : 'invisible fixed inset-0 overflow-hidden'}>
        <GameScreen />
      </div>
      {over}
    </>
  );
}
