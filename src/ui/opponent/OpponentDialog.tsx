import { useState } from 'react';
import { t } from '@/i18n';
import type { BotLevel, HostSession } from '@/session';
import { useProfileStore } from '@/stores';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { OpponentCards } from './OpponentCards';

/** In the lobby: the other opponent takes the seat, name and colour with it. */
export function OpponentDialog({
  level,
  session,
  onClose,
}: {
  level: BotLevel;
  session: HostSession;
  onClose: () => void;
}) {
  const setOpponent = useProfileStore((s) => s.setOpponent);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog title={t('computer.opponent')} onClose={onClose} wide testId="opponent-dialog">
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      <OpponentCards
        value={level}
        onChange={(next) => {
          const r = session.setOpponent(next, t(`computer.${next}`));
          if (r.ok) setOpponent(next);
          else setError(t('lobby.editFailed', { reason: r.error.code }));
        }}
      />
      <Button variant="primary" large className="self-center" onClick={onClose}>
        {t('rules.done')}
      </Button>
    </Dialog>
  );
}
