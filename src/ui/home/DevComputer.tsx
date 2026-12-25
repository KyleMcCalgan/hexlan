import { useState } from 'react';
import { t } from '@/i18n';
import { useProfileStore, useScreenStore, useSessionStore } from '@/stores';
import { Button } from '../components/Button';

/**
 * The rough way into a game against the computer, until its screens exist. Development builds only, so its own words
 * are not in the i18n layer: that would put them into the app.
 */
export function DevComputer() {
  const navigate = useScreenStore((s) => s.navigate);
  const playComputer = useSessionStore((s) => s.playComputer);
  // A game started before the player's id is known would count as a guest's.
  const known = useProfileStore((s) => s.playerId !== null);
  const [error, setError] = useState<string | null>(null);

  const play = async (level: 'relaxed' | 'sharp') => {
    const name = useSessionStore.getState().playerName.trim();
    const r = await playComputer(level, name === '' ? 'You' : name, t(`computer.${level}`));
    if (r.ok) navigate('game');
    else setError(r.error.code === 'REFUSED' ? r.error.reason : r.error.code);
  };

  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Button
        disabledReason={known ? undefined : 'Still opening'}
        onClick={() => void play('relaxed')}
      >
        Dev: play Relaxed
      </Button>
      <Button
        disabledReason={known ? undefined : 'Still opening'}
        onClick={() => void play('sharp')}
      >
        Dev: play Sharp
      </Button>
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
    </div>
  );
}
