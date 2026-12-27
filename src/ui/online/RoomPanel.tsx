import { useState } from 'react';
import { t } from '@/i18n';
import type { HostSession } from '@/session';
import { goOnline } from '@/stores';
import { Button } from '../components/Button';
import { Waiting } from '../components/MenuPage';
import { useObservable } from '../hooks/use-observable';
import { onlineProblem } from './problem';

const linkTo = (code: string) => `${window.location.href.split('#')[0] ?? ''}#join=${code}`;

/** The host's room: its code to pass on, or why there is none. `alone`: nobody has used the code yet. */
export function RoomPanel({ session, alone = false }: { session: HostSession; alone?: boolean }) {
  const room = useObservable(session.room);
  const [copied, setCopied] = useState(false);
  if (room === null) return null;
  if (room.state === 'connecting') return <Waiting>{t('online.opening')}</Waiting>;
  if (room.state === 'closed')
    return (
      <div className="flex flex-col items-center gap-2" data-testid="room-problem">
        <p role="alert" className="menu-notice">
          {onlineProblem(room.problem ?? 'unreachable')}
        </p>
        <Button
          variant="primary"
          onClick={() => {
            goOnline(session, room.problem === 'taken');
          }}
        >
          {t(room.problem === 'taken' ? 'online.newCode' : 'pair.tryAgain')}
        </Button>
      </div>
    );
  const link = linkTo(room.code);
  const shares = typeof navigator.share === 'function';
  return (
    <div className="flex flex-col items-center gap-2 text-center" data-testid="room">
      <p className="font-bold">{t('online.code')}</p>
      <output className="room-code" data-testid="room-code">
        {room.code}
      </output>
      {room.state === 'retrying' ? (
        <p role="status" className="menu-notice">
          {t('online.retrying')}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        {shares ? (
          <Button
            onClick={() => {
              void navigator.share({ url: link }).catch(() => undefined);
            }}
          >
            {t('online.share')}
          </Button>
        ) : (
          <Button
            onClick={() => {
              void navigator.clipboard
                .writeText(link)
                .then(() => {
                  setCopied(true);
                })
                .catch(() => undefined);
            }}
          >
            {copied ? t('common.copied') : t('online.copy')}
          </Button>
        )}
        {alone ? (
          <Button
            variant="quiet"
            onClick={() => {
              setCopied(false);
              goOnline(session, true);
            }}
          >
            {t('online.newCode')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
