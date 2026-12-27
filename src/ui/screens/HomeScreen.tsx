import { useState } from 'react';
import { BRAND } from '@/brand';
import { t } from '@/i18n';
import {
  useMapStore,
  useReplayStore,
  useRoomStore,
  useScreenStore,
  useSessionStore,
  useStatusStore,
} from '@/stores';
import { Art, Die } from '../art';
import { Backdrop, Sprig } from '../art/Scenery';
import { BadgesButton } from '../badges/BadgesButton';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { InstallGuide } from '../components/InstallGuide';
import { ResumeCard } from '../components/ResumeCard';
import { OfflineBadge } from '../components/StatusBadge';
import { UpdateChip } from '../components/UpdateChip';
import { VolumeSlider } from '../components/VolumeSlider';
import { HelpButton } from '../help/HelpButton';
import { Carousel } from '../home/Carousel';
import { HomeCard } from '../home/HomeCard';
import { PlayDialog } from '../home/PlayDialog';
import { LeaderboardButton } from '../leaderboard/LeaderboardButton';

interface HomeScreenProps {
  onApplyUpdate: () => void;
}

export function HomeScreen({ onApplyUpdate }: HomeScreenProps) {
  const session = useSessionStore((s) => s.session);
  const canInstall = useStatusStore((s) => s.installHint) === 'ios-share-sheet';
  const navigate = useScreenStore((s) => s.navigate);
  const maps = useMapStore((s) => s.maps.length);
  const replays = useReplayStore((s) => s.games.length);
  const [open, setOpen] = useState<'menu' | 'install' | 'play' | null>(null);
  const invite = useRoomStore((s) => s.invite);
  const setInvite = useRoomStore((s) => s.setInvite);
  const close = () => {
    setOpen(null);
    setInvite(null);
  };
  const goBack = () => {
    navigate(session?.status.get() === 'lobby' ? 'lobby' : 'game');
  };

  return (
    <main className="menu-page home">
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
      <div className="home-side">
        <Logo />
        <UpdateChip onApply={onApplyUpdate} />
        {session === null ? (
          <ResumeCard />
        ) : (
          <section className="home-now" aria-labelledby="home-session">
            <h2 id="home-session" className="ribbon">
              {t('home.sessionTitle')}
            </h2>
            <Button variant="primary" large onClick={goBack}>
              {t('home.returnButton')}
            </Button>
          </section>
        )}
      </div>
      <Carousel
        label={t('home.cards')}
        slides={[
          {
            id: 'play',
            name: t('home.play'),
            card: (
              <HomeCard
                scene="play"
                title={t('home.play')}
                about={session === null ? t('home.playAbout') : t('home.returnButton')}
                popup={session === null}
                onOpen={() => {
                  if (session === null) setOpen('play');
                  else goBack();
                }}
              />
            ),
          },
          {
            id: 'maps',
            name: t('home.maps'),
            card: (
              <HomeCard
                scene="maps"
                title={t('home.maps')}
                about={
                  maps === 0
                    ? t('maps.none')
                    : maps === 1
                      ? t('maps.one')
                      : t('maps.count', { n: maps })
                }
                onOpen={() => {
                  navigate('maps');
                }}
              />
            ),
          },
          {
            id: 'replays',
            name: t('replays.title'),
            card: (
              <HomeCard
                scene="replays"
                title={t('replays.title')}
                about={
                  replays === 0
                    ? t('replays.none')
                    : replays === 1
                      ? t('replays.one')
                      : t('replays.count', { n: replays })
                }
                onOpen={() => {
                  navigate('replays');
                }}
              />
            ),
          },
        ]}
      />
      <div className="home-more">
        {/* The smaller ways on, side by side: as many as there are share the width. */}
        <div className="home-links">
          <LeaderboardButton />
          <BadgesButton />
          <HelpButton />
        </div>
        <div className="menu-foot home-foot">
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
      </div>
      {/* A shared link opens this at once. */}
      {open === 'play' || (open === null && invite !== null && session === null) ? (
        <PlayDialog onClose={close} />
      ) : null}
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
