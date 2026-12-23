import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';

/** Watching one finished game (D-096). Loaded on demand. */
export function ReplayScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <MenuPage title={t('replay.title')} testId="replay">
      <Button
        large
        onClick={() => {
          navigate('replays');
        }}
      >
        {t('replay.back')}
      </Button>
    </MenuPage>
  );
}
