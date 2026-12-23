import { t } from '@/i18n';
import { useScreenStore } from '@/stores';
import { Button } from '../components/Button';
import { MenuPage } from '../components/MenuPage';

/** The finished games on this phone (D-096). Loaded on demand. */
export function ReplaysScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  return (
    <MenuPage title={t('replays.title')} wide testId="replays">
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
