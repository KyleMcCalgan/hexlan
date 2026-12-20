import { useScreenStore } from '@/stores';
import { HomeScreen } from './screens/HomeScreen';
import { VersionScreen } from './screens/VersionScreen';

interface AppShellProps {
  onApplyUpdate: () => void;
}

/** Renders the current screen of the state machine. */
export function AppShell({ onApplyUpdate }: AppShellProps) {
  const screen = useScreenStore((s) => s.screen);
  return screen === 'about' ? <VersionScreen /> : <HomeScreen onApplyUpdate={onApplyUpdate} />;
}
