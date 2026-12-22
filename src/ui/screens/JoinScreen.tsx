import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import type { ClientSession } from '@/session';
import { useCapabilitiesStore, useScreenStore, useSessionStore } from '@/stores';
import { closeMessage } from '../close-message';
import { useObservable } from '../hooks/use-observable';
import { Button } from '../components/Button';
import { ConnectionReport } from '../components/ConnectionReport';
import { PasteBox, pasteReason } from '../components/PasteBox';
import { QrDisplay } from '../components/QrDisplay';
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
  const scanner = useCapabilitiesStore((s) => s.scanner);

  const client = session?.role === 'client' ? session : null;

  const submit = async (text: string) => {
    if (busy || client !== null) return;
    setBusy(true);
    setError(null);
    const release = await scanner?.hold();
    try {
      const result = await join(text, playerName.trim(), { rejoin: rejoin !== null });
      if (!result.ok) {
        const reason = result.error.code === 'REFUSED' ? result.error.reason : result.error.code;
        setError(t('join.failed', { reason }));
      }
    } catch (e) {
      setError(t('join.failed', { reason: e instanceof Error ? e.message : String(e) }));
    } finally {
      release?.();
      setBusy(false);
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
            expect="offer"
            startLabel={t('join.scanOffer')}
            onAccept={(text) => {
              setOffer(text);
              void submit(text);
            }}
          />
          <PasteBox
            label={t('join.offerLabel')}
            expect="offer"
            value={offer}
            onChange={setOffer}
            testId="offer-input"
          />
          <Button
            variant="primary"
            large
            disabledReason={pasteReason(offer, 'offer', t('join.step1'))}
            onClick={() => {
              void submit(offer);
            }}
          >
            {t('join.useOffer')}
          </Button>
          {busy ? <p role="status">{t('join.preparing')}</p> : null}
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
      <QrDisplay text={client.answerText} label={t('join.answerLabel')} />
      <p className="text-xl font-bold" data-testid="confirmation-code">
        {t('pair.codeIs', { code: client.confirmationCode })}
      </p>
      <TextCode label={t('join.answerText')} text={client.answerText} />
      {status === 'closed' ? (
        <>
          <p role="alert">
            {closeReason === null ? t('closed.connection_failed') : closeMessage(closeReason)}
          </p>
          <ConnectionReport lines={client.connectionReport()} />
        </>
      ) : (
        <p role="status">{t('join.waiting')}</p>
      )}
      <Button onClick={onLeave}>{t('common.cancel')}</Button>
    </>
  );
}
