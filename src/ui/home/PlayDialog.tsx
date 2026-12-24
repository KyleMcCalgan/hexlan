import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { useHasUnfinished } from '../components/ResumeCard';

/** Behind the Play card: the name of this player, and host or join. */
export function PlayDialog({ onClose }: { onClose: () => void }) {
  const navigate = useScreenStore((s) => s.navigate);
  const playerName = useSessionStore((s) => s.playerName);
  const setPlayerName = useSessionStore((s) => s.setPlayerName);
  const createHost = useSessionStore((s) => s.createHost);
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const unfinished = useHasUnfinished();
  const [error, setError] = useState<string | null>(null);
  const [opener] = useState(() => document.activeElement);
  const field = useRef<HTMLInputElement>(null);

  const name = playerName.trim();
  const needName = name === '' ? t('home.nameNeeded') : undefined;
  const askName = (reason: string) => {
    setError(reason);
    field.current?.focus();
  };
  // Only somebody without a name has to type; for everybody else the keyboard stays away.
  // The dialog takes the focus first: its effect runs before this one.
  useEffect(() => {
    if (useSessionStore.getState().playerName.trim() === '') field.current?.focus();
    // Back to the card, so that the keyboard goes on where it was.
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [opener]);

  return (
    <Dialog title={t('home.play')} onClose={onClose} testId="play">
      <label className="flex flex-col gap-1 text-center font-extrabold">
        {t('home.nameLabel')}
        <input
          ref={field}
          type="text"
          value={playerName}
          maxLength={20}
          autoComplete="nickname"
          aria-describedby="player-name-hint"
          onChange={(event) => {
            setError(null);
            setPlayerName(event.target.value);
          }}
          className="field text-center"
        />
      </label>
      {error === null ? (
        <p id="player-name-hint" className="text-center text-sm text-ink-700">
          {t('home.nameHint')}
        </p>
      ) : (
        <p id="player-name-hint" role="alert" className="text-center text-sm font-bold text-bad">
          {error}
        </p>
      )}
      {/* One gold button only: going on comes first while there is a game to go back to. */}
      <Button
        variant={unfinished ? 'secondary' : 'primary'}
        className="home-choice"
        disabledReason={needName}
        onUnavailable={askName}
        onClick={() => {
          const result = createHost(name);
          if (result.ok) navigate('lobby');
          else setError(t('home.hostFailed', { reason: result.error.code }));
        }}
      >
        {t('home.hostButton')}
        <span>{t('home.hostHelp')}</span>
      </Button>
      <Button
        className="home-choice"
        disabledReason={needName}
        onUnavailable={askName}
        onClick={() => {
          setRejoining(false);
          navigate('join');
        }}
      >
        {t('home.joinButton')}
        <span>{t('home.joinHelp')}</span>
      </Button>
    </Dialog>
  );
}
