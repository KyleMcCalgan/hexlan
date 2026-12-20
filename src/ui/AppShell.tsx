import { useScreenStore } from '@/stores';
import { DesignScreen } from './screens/DesignScreen';
import { HomeScreen } from './screens/HomeScreen';
import { VersionScreen } from './screens/VersionScreen';

interface AppShellProps {
  onApplyUpdate: () => void;
}

/** Renders the current screen of the state machine. */
export function AppShell({ onApplyUpdate }: AppShellProps) {
  const screen = useScreenStore((s) => s.screen);
  switch (screen) {
    case 'about':
      return <VersionScreen />;
    case 'design':
      return <DesignScreen />;
    case 'home':
      return <HomeScreen onApplyUpdate={onApplyUpdate} />;
  }
}
