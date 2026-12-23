import { useScreenStore, useSessionStore } from '@/stores';
import { useTapSounds } from './hooks/use-tap-sounds';
import { DesignScreen } from './screens/DesignScreen';
import { HomeScreen } from './screens/HomeScreen';
import { JoinScreen } from './screens/JoinScreen';
import { GameScreen } from './screens/GameScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { MapEditorScreen } from './screens/MapEditorScreen';
import { MapsScreen } from './screens/MapsScreen';
import { ReplayPage, ReplaysPage } from './screens/on-demand';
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
  const hasSession = useSessionStore((s) => s.session !== null);
  // The browser back button must not strand an active session on the home screen with no way back
  // to it other than the button there; the lobby screen is the session's home.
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
      return <GameScreen />;
    case 'rules':
      return <RulesScreen />;
    case 'leaderboard':
      return <LeaderboardScreen />;
    case 'maps':
      return <MapsScreen />;
    case 'map-editor':
      return <MapEditorScreen />;
    case 'replays':
      return <ReplaysPage />;
    case 'replay':
      return <ReplayPage />;
    case 'about':
      return <VersionScreen />;
    case 'design':
      return <DesignScreen />;
    case 'home':
      return <HomeScreen onApplyUpdate={onApplyUpdate} />;
  }
}
