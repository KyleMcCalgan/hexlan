import { BRAND } from '@/brand';
import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { InstallGuide } from '../components/InstallGuide';
import { OfflineBadge } from '../components/StatusBadge';
import { UpdateChip } from '../components/UpdateChip';

interface HomeScreenProps {
  onApplyUpdate: () => void;
}

export function HomeScreen({ onApplyUpdate }: HomeScreenProps) {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-3xl font-semibold">{BRAND.name}</h1>
      <p>{t('home.subtitle')}</p>
      <OfflineBadge />
      <UpdateChip onApply={onApplyUpdate} />
      <InstallGuide />
      <button
        type="button"
        onClick={() => {
          navigate('about');
        }}
        className="rounded bg-ink-900 px-4 py-3 text-paper-50"
      >
        {t('home.aboutButton')}
      </button>
    </main>
  );
}
