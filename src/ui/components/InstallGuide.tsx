import { t } from '@/i18n';
import { useStatusStore } from '@/stores';

/** iOS has no install prompt, so we show how to add the app to the Home Screen. */
export function InstallGuide() {
  const hint = useStatusStore((s) => s.installHint);
  if (hint !== 'ios-share-sheet') return null;
  return (
    <section data-testid="install-guide" className="card-row p-3">
      <h2 className="text-lg">{t('install.title')}</h2>
      <p>{t('install.steps')}</p>
    </section>
  );
}
