import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import type { ClientSession } from '@/session';
import { useScreenStore, useSessionStore } from '@/stores';
import { closeMessage } from '../close-message';
import { useObservable } from '../hooks/use-observable';
import { Button } from '../components/Button';
import { QrCode } from '../components/QrCode';
import { QrScanPanel } from '../components/QrScanPanel';
import { TextCode } from '../components/TextCode';

/** Client side of pairing: take the host's code, show ours, wait for the host to connect. */
export function JoinScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const session = useSessionStore((s) => s.session);
  const playerName = useSessionStore((s) => s.playerName);
  const join = useSessionStore((s) => s.join);
  const rejoin = useSessionStore((s) => s.rejoin);
  const discard = useSessionStore((s) => s.discard);
  const [offer, setOffer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const client = session?.role === 'client' ? session : null;

  const submit = async (text: string) => {
    if (busy || client !== null) return;
    setBusy(true);
    setError(null);
    const result = await join(text, playerName.trim(), { rejoin: rejoin !== null });
    setBusy(false);
    if (!result.ok) {
      const reason = result.error.code === 'REFUSED' ? result.error.reason : result.error.code;
      setError(t('join.failed', { reason }));
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">
        {rejoin === null ? t('join.title') : t('rejoin.title')}
      </h1>
      {rejoin === null ? null : <p>{t('rejoin.help')}</p>}
      {client === null ? (
        <>
          <p>{t('join.step1')}</p>
          <QrScanPanel
            startLabel={t('join.scanOffer')}
            onText={(text) => {
              setOffer(text);
              void submit(text);
            }}
          />
          <label className="flex flex-col gap-1 font-bold">
            {t('join.offerLabel')}
            <textarea
              value={offer}
              rows={4}
              data-testid="offer-input"
              onChange={(event) => {
                setOffer(event.target.value);
              }}
              className="break-all border border-ink-900/40 p-2 font-mono text-sm font-normal"
            />
          </label>
          <Button
            variant="primary"
            large
            disabledReason={offer.trim() === '' ? t('join.step1') : undefined}
            onClick={() => {
              void submit(offer);
            }}
          >
            {t('join.useOffer')}
          </Button>
          {error === null ? null : <p role="alert">{error}</p>}
          <Button
            onClick={() => {
              navigate('home');
            }}
          >
            {t('common.back')}
          </Button>
        </>
      ) : (
        <JoinProgress
          client={client}
          onLeave={() => {
            discard();
            navigate('home');
          }}
        />
      )}
    </main>
  );
}

function JoinProgress({ client, onLeave }: { client: ClientSession; onLeave: () => void }) {
  const navigate = useScreenStore((s) => s.navigate);
  const status = useObservable(client.status);
  const seat = useObservable(client.mySeat);
  const closeReason = useObservable(client.closeReason);

  useEffect(() => {
    if (seat === null) return;
    if (status === 'lobby') navigate('lobby');
    if (status === 'playing' || status === 'paused') navigate('game');
  }, [status, seat, navigate]);

  return (
    <>
      <p>{t('join.step2')}</p>
      <QrCode text={client.answerText} label={t('join.answerLabel')} />
      <p className="text-xl font-bold" data-testid="confirmation-code">
        {t('pair.codeIs', { code: client.confirmationCode })}
      </p>
      <TextCode label={t('join.answerText')} text={client.answerText} />
      {status === 'closed' ? (
        <p role="alert">
          {closeReason === null ? t('closed.connection_failed') : closeMessage(closeReason)}
        </p>
      ) : (
        <p role="status">{t('join.waiting')}</p>
      )}
      <Button onClick={onLeave}>{t('common.cancel')}</Button>
    </>
  );
}
