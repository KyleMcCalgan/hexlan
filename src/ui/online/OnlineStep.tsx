import { useState } from 'react';
import { t } from '@/i18n';
import { ROOM_CODE_LENGTH, readRoomCode } from '@/session';
import { goOnline, useRoomStore, useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';

/** Playing over the internet (ADR-014): open a room, or type the code of somebody else's. */
export function OnlineStep({ name }: { name: string }) {
  const navigate = useScreenStore((s) => s.navigate);
  const createHost = useSessionStore((s) => s.createHost);
  const joinRoom = useSessionStore((s) => s.joinRoom);
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const invite = useRoomStore((s) => s.invite);
  const setInvite = useRoomStore((s) => s.setInvite);
  const [typed, setTyped] = useState(invite ?? '');
  const [error, setError] = useState<string | null>(null);
  const code = readRoomCode(typed);

  const host = () => {
    const made = createHost(name);
    const { session } = useSessionStore.getState();
    if (!made.ok || session?.role !== 'host') {
      setError(t('home.hostFailed', { reason: made.ok ? '' : made.error.code }));
      return;
    }
    goOnline(session);
    navigate('lobby');
  };
  const join = () => {
    if (code === null) {
      setError(t('online.badCode'));
      return;
    }
    setRejoining(false);
    const joined = joinRoom(code, name);
    if (joined.ok) {
      setInvite(null);
      navigate('join');
    } else setError(t('join.failed', { reason: joined.error.code }));
  };

  return (
    <>
      <form
        className="flex flex-col items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          join();
        }}
      >
        <label className="flex flex-col gap-1 text-center font-extrabold">
          {t('online.codeLabel')}
          <input
            type="text"
            value={typed}
            // Room for a space or a dash in the middle.
            maxLength={ROOM_CODE_LENGTH + 2}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            data-testid="room-input"
            className="field text-center uppercase"
            onChange={(event) => {
              setError(null);
              setTyped(event.target.value);
            }}
          />
        </label>
        {error === null ? null : (
          <p role="alert" className="text-center text-sm font-bold text-bad">
            {error}
          </p>
        )}
        <Button type="submit" variant={code === null ? 'secondary' : 'primary'} large>
          {t('home.joinButton')}
        </Button>
      </form>
      {invite === null ? (
        <Button
          variant={code === null ? 'primary' : 'secondary'}
          className="home-choice"
          onClick={host}
        >
          {t('home.hostButton')}
          <span>{t('online.hostHelp')}</span>
        </Button>
      ) : null}
      <p className="text-center text-sm text-ink-700">{t('online.note')}</p>
    </>
  );
}
