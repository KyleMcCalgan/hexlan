import { t } from '@/i18n';
import { useAppInfoStore, useScreenStore, useStatusStore } from '@/stores';
import { OfflineBadge } from '../components/StatusBadge';

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

/** Version and build screen (P1-M3-T3). The same screen is shown by the PWA and the APK. */
export function VersionScreen() {
  const info = useAppInfoStore((s) => s.info);
  const navigate = useScreenStore((s) => s.navigate);
  const persisted = useStatusStore((s) => s.storagePersisted);
  const storage = useStatusStore((s) => s.storage);

  const storageLabel =
    persisted === null
      ? t('about.storageUnknown')
      : persisted
        ? t('about.storagePersistent')
        : t('about.storageNotPersistent');
  const usage =
    storage === null
      ? ''
      : ` (${formatMegabytes(storage.usage)} / ${formatMegabytes(storage.quota)})`;

  const rows: [string, string, string][] = info
    ? [
        [t('about.app'), info.appVersion, 'app-version'],
        [t('about.commit'), info.commit, 'commit'],
        [t('about.protocol'), String(info.protocolVersion), 'protocol-version'],
        [t('about.rules'), String(info.rulesVersion), 'rules-version'],
        [t('about.saveFormat'), String(info.saveFormatVersion), 'save-format-version'],
        [t('about.platform'), info.platformKind, 'platform'],
        [t('about.target'), info.buildTarget, 'build-target'],
      ]
    : [];

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t('about.title')}</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map(([label, value, id]) => (
          <div key={id} className="contents">
            <dt className="text-ink-700">{label}</dt>
            <dd data-testid={id} className="font-mono">
              {value}
            </dd>
          </div>
        ))}
        <dt className="text-ink-700">{t('about.storage')}</dt>
        <dd data-testid="storage">
          {storageLabel}
          {usage}
        </dd>
      </dl>
      <OfflineBadge />
      <p className="text-sm text-ink-700">{t('about.codename')}</p>
      <button
        type="button"
        onClick={() => {
          navigate('home');
        }}
        className="rounded border border-ink-900 px-4 py-3"
      >
        {t('about.back')}
      </button>
    </main>
  );
}
