import { useState } from 'react';
import { BRAND } from '@/brand';
import { t } from '@/i18n';
import { useScreenStore, useSessionStore, useStatusStore } from '@/stores';
import { Art, Die } from '../art';
import { Backdrop, Sprig } from '../art/Scenery';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { InstallGuide } from '../components/InstallGuide';
import { MenuCard } from '../components/MenuPage';
import { ResumeCard, useHasUnfinished } from '../components/ResumeCard';
import { OfflineBadge } from '../components/StatusBadge';
import { UpdateChip } from '../components/UpdateChip';
import { VolumeSlider } from '../components/VolumeSlider';
import { LeaderboardButton } from '../leaderboard/LeaderboardButton';
import { MapsButton } from '../maps/MapsButton';
import { ReplaysButton } from '../replays/ReplaysButton';

interface HomeScreenProps {
  onApplyUpdate: () => void;
}

export function HomeScreen({ onApplyUpdate }: HomeScreenProps) {
  const session = useSessionStore((s) => s.session);
  const canInstall = useStatusStore((s) => s.installHint) === 'ios-share-sheet';
  const navigate = useScreenStore((s) => s.navigate);
  const [open, setOpen] = useState<'menu' | 'install' | null>(null);
  const close = () => {
    setOpen(null);
  };

  return (
    <main className="menu-page">
      <Backdrop />
      <div className="menu-corner">
        <Button
          round
          aria-label={t('menu.title')}
          aria-haspopup="dialog"
          onClick={() => {
            setOpen('menu');
          }}
        >
          <Art name="menu" />
        </Button>
      </div>
      <Logo />
      <UpdateChip onApply={onApplyUpdate} />
      {session === null ? (
        <>
          <ResumeCard />
          <StartCard />
        </>
      ) : (
        <MenuCard title={<h2 className="ribbon">{t('home.sessionTitle')}</h2>}>
          <Button
            variant="primary"
            large
            onClick={() => {
              navigate(session.status.get() === 'lobby' ? 'lobby' : 'game');
            }}
          >
            {t('home.returnButton')}
          </Button>
          <MapsButton />
        </MenuCard>
      )}
      <div className="menu-foot flex flex-col items-center gap-3">
        <OfflineBadge />
        {canInstall ? (
          <Button
            onClick={() => {
              setOpen('install');
            }}
          >
            {t('home.installButton')}
          </Button>
        ) : null}
      </div>
      {open === 'menu' ? (
        <Dialog title={t('menu.title')} onClose={close}>
          <VolumeSlider />
          <Button
            onClick={() => {
              navigate('about');
            }}
          >
            {t('home.aboutButton')}
          </Button>
          <Button
            onClick={() => {
              navigate('design');
            }}
          >
            {t('home.designButton')}
          </Button>
          {canInstall ? (
            <Button
              onClick={() => {
                setOpen('install');
              }}
            >
              {t('home.installButton')}
            </Button>
          ) : null}
        </Dialog>
      ) : null}
      {open === 'install' ? (
        <Dialog title={t('home.installButton')} onClose={close}>
          <InstallGuide />
        </Dialog>
      ) : null}
    </main>
  );
}

function Logo() {
  return (
    <div className="logo">
      <span className="logo-dice">
        <Die value={5} size={52} turn={-10} />
        <Die value={3} size={52} turn={8} />
      </span>
      <div className="logo-plate">
        <Sprig />
        <h1 className="ribbon">{BRAND.name}</h1>
        <Sprig flip />
      </div>
    </div>
  );
}

/** The name, and what to do with it: host or join. */
function StartCard() {
  const navigate = useScreenStore((s) => s.navigate);
  const playerName = useSessionStore((s) => s.playerName);
  const setPlayerName = useSessionStore((s) => s.setPlayerName);
  const createHost = useSessionStore((s) => s.createHost);
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const unfinished = useHasUnfinished();
  const [error, setError] = useState<string | null>(null);

  const name = playerName.trim();
  const needName = name === '' ? t('home.nameNeeded') : undefined;
  const join = () => {
    setRejoining(false);
    navigate('join');
  };

  return (
    <MenuCard
      title={
        <label htmlFor="player-name" className="ribbon">
          {t('home.nameLabel')}
        </label>
      }
    >
      <div>
        <input
          id="player-name"
          type="text"
          value={playerName}
          maxLength={20}
          autoComplete="nickname"
          aria-describedby="player-name-hint"
          onChange={(event) => {
            setPlayerName(event.target.value);
          }}
          className="field text-center"
        />
        <p id="player-name-hint" className="mt-1 text-center text-sm text-ink-700">
          {t('home.nameHint')}
        </p>
      </div>
      {/* One gold button only: going on comes first while there is a game to go back to. */}
      <Button
        variant={unfinished ? 'secondary' : 'primary'}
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
      <Button large disabledReason={needName} onClick={join}>
        {t('home.joinButton')}
      </Button>
      <LeaderboardButton />
      <ReplaysButton />
      <MapsButton />
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
    </MenuCard>
  );
}
