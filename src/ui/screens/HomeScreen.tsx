import { useState } from 'react';
import { BRAND } from '@/brand';
import { t } from '@/i18n';
import { useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { InstallGuide } from '../components/InstallGuide';
import { OfflineBadge } from '../components/StatusBadge';
import { UpdateChip } from '../components/UpdateChip';

interface HomeScreenProps {
  onApplyUpdate: () => void;
}

export function HomeScreen({ onApplyUpdate }: HomeScreenProps) {
  const navigate = useScreenStore((s) => s.navigate);
  const session = useSessionStore((s) => s.session);
  const playerName = useSessionStore((s) => s.playerName);
  const setPlayerName = useSessionStore((s) => s.setPlayerName);
  const createHost = useSessionStore((s) => s.createHost);
  const rejoin = useSessionStore((s) => s.rejoin);
  const [error, setError] = useState<string | null>(null);

  const name = playerName.trim();
  const needName = name === '' ? t('home.nameNeeded') : undefined;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-3xl font-semibold">{BRAND.name}</h1>
      <p>{t('home.subtitle')}</p>
      <OfflineBadge />
      <UpdateChip onApply={onApplyUpdate} />
      <InstallGuide />
      {session === null ? (
        <>
          <label className="flex flex-col gap-1 font-bold">
            {t('home.nameLabel')}
            <input
              type="text"
              value={playerName}
              maxLength={20}
              autoComplete="nickname"
              onChange={(event) => {
                setPlayerName(event.target.value);
              }}
              className="min-h-11 border border-ink-900/40 px-2 font-normal"
            />
            <span className="text-sm font-normal text-ink-700">{t('home.nameHint')}</span>
          </label>
          <Button
            variant="primary"
            large
            disabledReason={needName}
            onClick={() => {
              const result = createHost(name);
              if (result.ok) {
                setError(null);
                navigate('lobby');
              } else {
                setError(t('home.hostFailed', { reason: result.error.code }));
              }
            }}
          >
            {t('home.hostButton')}
          </Button>
          <Button
            large
            disabledReason={needName}
            onClick={() => {
              navigate('join');
            }}
          >
            {t('home.joinButton')}
          </Button>
          {rejoin === null ? null : (
            <Button
              variant="primary"
              large
              onClick={() => {
                navigate('join');
              }}
            >
              {t('rejoin.button')}
            </Button>
          )}
          {error === null ? null : <p role="alert">{error}</p>}
        </>
      ) : (
        <Button
          variant="primary"
          large
          onClick={() => {
            navigate(session.status.get() === 'lobby' ? 'lobby' : 'game');
          }}
        >
          {t('home.returnButton')}
        </Button>
      )}
      <Button
        onClick={() => {
          navigate('design');
        }}
      >
        {t('home.designButton')}
      </Button>
      <Button
        onClick={() => {
          navigate('about');
        }}
      >
        {t('home.aboutButton')}
      </Button>
    </main>
  );
}
