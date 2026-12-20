import { AppShell } from '@/ui';

interface AppProps {
  onApplyUpdate: () => void;
}

export function App({ onApplyUpdate }: AppProps) {
  return <AppShell onApplyUpdate={onApplyUpdate} />;
}
