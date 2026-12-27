import { BRAND } from '@/brand';
import { t } from '@/i18n';
import { useAppInfoStore, useScreenStore, useStatusStore } from '@/stores';
import { ReleaseNotes } from '../about/ReleaseNotes';
import { a } from '../about/text';
import { Art } from '../art';
import { MenuPage } from '../components/MenuPage';
import { OfflineBadge } from '../components/StatusBadge';
import { SplashArt } from '../splash/SplashArt';
import '../theme/about.css';

/** About and versions (D-114): what the app is, what is new in it, and the numbers for support. */
export function VersionScreen() {
  const version = useAppInfoStore((s) => s.info?.appVersion);
  const navigate = useScreenStore((s) => s.navigate);

  return (
    <MenuPage
      title={t('about.title')}
      wide
      testId="about"
      onBack={() => {
        navigate('home');
      }}
    >
      <div className="about">
        <header className="about-app">
          <span className="about-logo" aria-hidden="true">
            <SplashArt />
          </span>
          <div className="about-name">
            <p className="about-brand">{BRAND.name}</p>
            <p className="about-tagline">{BRAND.tagline}</p>
            {version === undefined ? null : (
              <p className="about-version" data-testid="about-version">
                {a('version', { version })}
              </p>
            )}
          </div>
          <div className="about-state">
            <OfflineBadge />
            <UpdateWaiting />
          </div>
        </header>
        <div className="about-main">
          <ReleaseNotes current={version} />
          <section className="about-privacy" aria-labelledby="about-privacy">
            <Art name="lock" size={40} />
            <div>
              <h2 id="about-privacy">{a('privacy')}</h2>
              <p>{a('privacyText')}</p>
              <p>{a('privacyCamera')}</p>
            </div>
          </section>
          <Support />
        </div>
      </div>
    </MenuPage>
  );
}

/** Only says so: the button that updates stands on the home screen, where no game is in the way. */
function UpdateWaiting() {
  const waiting = useStatusStore((s) => s.updateAvailable);
  if (!waiting) return null;
  return (
    <p role="status" data-testid="about-update" className="bubble about-update">
      {a('updateWaiting', { button: t('update.apply') })}
    </p>
  );
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

/** The numbers of this build (P1-M3-T3), the same in the PWA and the APK. */
function Support() {
  const info = useAppInfoStore((s) => s.info);
  const persisted = useStatusStore((s) => s.storagePersisted);
  const storage = useStatusStore((s) => s.storage);

  const storageLabel =
    persisted === null
      ? a('storageUnknown')
      : persisted
        ? a('storagePersistent')
        : a('storageNotPersistent');
  const usage =
    storage === null
      ? ''
      : ` (${formatMegabytes(storage.usage)} / ${formatMegabytes(storage.quota)})`;

  const rows: [string, string, string][] = info
    ? [
        [a('app'), info.appVersion, 'app-version'],
        [a('commit'), info.commit, 'commit'],
        [a('protocol'), String(info.protocolVersion), 'protocol-version'],
        [a('rules'), String(info.rulesVersion), 'rules-version'],
        [a('saveFormat'), String(info.saveFormatVersion), 'save-format-version'],
        [a('platform'), info.platformKind, 'platform'],
        [a('target'), info.buildTarget, 'build-target'],
      ]
    : [];

  return (
    <details className="fold" data-testid="support">
      <summary>
        {a('support')}
        <Art name="chevron" size={18} />
      </summary>
      <div className="fold-body">
        <p>{a('supportHint')}</p>
        <dl className="card-row grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 p-3">
          {rows.map(([label, value, id]) => (
            <div key={id} className="contents">
              <dt className="text-ink-700">{label}</dt>
              <dd data-testid={id} className="text-right font-extrabold break-all">
                {value}
              </dd>
            </div>
          ))}
          <dt className="text-ink-700">{a('storage')}</dt>
          <dd data-testid="storage" className="text-right font-extrabold">
            {storageLabel}
            {usage}
          </dd>
        </dl>
        <p className="text-center text-sm text-ink-700">{a('codename', { app: BRAND.name })}</p>
      </div>
    </details>
  );
}
