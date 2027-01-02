import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import type { ClientSession } from '@/session';
import { useCapabilitiesStore, useScreenStore, useSessionStore } from '@/stores';
import { closeMessage } from '../close-message';
import { releaseAfter } from '../hooks/use-pairing';
import { useObservable } from '../hooks/use-observable';
import { Button } from '../components/Button';
import { ConnectionReport } from '../components/ConnectionReport';
import { MenuPage, Waiting } from '../components/MenuPage';
import { Fold } from '../components/Options';
import { PasteBox } from '../components/PasteBox';
import { QrDisplay } from '../components/QrDisplay';
import { QrScanPanel } from '../components/QrScanPanel';
import { TextCode } from '../components/TextCode';
import { prepareGame } from './game-page';

/** Connecting takes a moment, and showing the code to the host a little longer. */
const REPORT_AFTER_MS = 20_000;

/** Client side of pairing: take the host's code, show ours, wait for the host to connect. */
export function JoinScreen() {
  const navigate = useScreenStore((s) => s.navigate);
  const session = useSessionStore((s) => s.session);
  const playerName = useSessionStore((s) => s.playerName);
  const join = useSessionStore((s) => s.join);
  const joinRoom = useSessionStore((s) => s.joinRoom);
  const rejoin = useSessionStore((s) => (s.rejoining ? s.rejoin : null));
  const setRejoining = useSessionStore((s) => s.setRejoining);
  const discard = useSessionStore((s) => s.discard);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scanner = useCapabilitiesStore((s) => s.scanner);

  useEffect(prepareGame, []);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const client = session?.role === 'client' ? session : null;

  const submit = async (text: string) => {
    if (busy || client !== null) return;
    setBusy(true);
    setError(null);
    const release = (await scanner?.hold()) ?? (() => undefined);
    let kept = false;
    try {
      const result = await join(text, playerName.trim(), { rejoin: rejoin !== null });
      if (result.ok) {
        const joining = useSessionStore.getState().session;
        if (joining !== null) {
          kept = true;
          releaseAfter(joining.status, (now) => now === 'joining', release);
        }
        // Left while the answer was being made: nobody will ever show it to the host.
        if (gone.current) discard();
      } else {
        const reason = result.error.code === 'REFUSED' ? result.error.reason : result.error.code;
        setError(t('join.failed', { reason }));
      }
    } catch (e) {
      setError(t('join.failed', { reason: e instanceof Error ? e.message : String(e) }));
    } finally {
      if (!kept) release();
      setBusy(false);
    }
  };

  const title = rejoin === null ? t('join.title') : t('rejoin.title');
  if (client !== null) {
    return (
      <JoinProgress
        client={client}
        title={title}
        onLeave={() => {
          discard();
          navigate('home');
        }}
        onRetry={() => {
          // The host knows better which game is open: the next code is taken as it comes.
          if (client.closeReason.get()?.kind === 'rejected') setRejoining(false);
          discard();
          if (client.roomCode !== null) joinRoom(client.roomCode, playerName.trim());
        }}
      />
    );
  }
  return (
    <MenuPage
      title={title}
      onBack={() => {
        navigate('home');
      }}
    >
      {rejoin === null ? null : <p className="menu-notice">{t('rejoin.help')}</p>}
      {busy ? (
        <Waiting>{t('join.preparing')}</Waiting>
      ) : (
        <h2 className="text-center text-xl">{t('join.step1')}</h2>
      )}
      <QrScanPanel
        expect="offer"
        busy={busy}
        onAccept={(text) => {
          void submit(text);
        }}
      />
      {error === null ? null : (
        <p role="alert" className="menu-notice">
          {error}
        </p>
      )}
      <Fold title={t('text.instead')} open={scanner?.available !== true} testId="paste-fold">
        <PasteBox
          label={t('join.offerLabel')}
          expect="offer"
          onAccept={(text) => {
            void submit(text);
          }}
          testId="offer-input"
        />
      </Fold>
    </MenuPage>
  );
}

function JoinProgress({
  client,
  title,
  onLeave,
  onRetry,
}: {
  client: ClientSession;
  title: string;
  onLeave: () => void;
  onRetry: () => void;
}) {
  const navigate = useScreenStore((s) => s.navigate);
  const status = useObservable(client.status);
  const seat = useObservable(client.mySeat);
  const closeReason = useObservable(client.closeReason);

  useEffect(() => {
    if (seat === null) return;
    if (status === 'lobby') navigate('lobby');
    if (status === 'playing' || status === 'paused') navigate('game');
  }, [status, seat, navigate]);

  if (status === 'closed') {
    return (
      <MenuPage title={title} onLeave={onLeave}>
        <p role="alert" className="menu-notice">
          {closeReason === null ? t('closed.connection_failed') : closeMessage(closeReason)}
        </p>
        <Button variant="primary" large onClick={onRetry}>
          {t('pair.tryAgain')}
        </Button>
        <Button onClick={onLeave}>{t('closed.home')}</Button>
        <ConnectionReport read={() => client.connectionReport()} />
      </MenuPage>
    );
  }
  if (client.roomCode !== null) {
    return (
      <MenuPage title={title} onLeave={onLeave}>
        <Waiting>{t('online.joining')}</Waiting>
        <Button variant="danger" onClick={onLeave}>
          {t('common.cancel')}
        </Button>
      </MenuPage>
    );
  }
  return (
    <MenuPage title={title} wide onLeave={onLeave}>
      <div className="pair">
        <section className="pair-step">
          <h2 className="text-center text-xl">{t('join.step2')}</h2>
          <QrDisplay text={client.answerText} label={t('join.answerLabel')} />
        </section>
        <section className="pair-step">
          <Waiting>{t('join.waiting')}</Waiting>
          <Fold title={t('text.send')}>
            <TextCode label={t('join.answerText')} text={client.answerText} />
          </Fold>
          <Button variant="danger" onClick={onLeave}>
            {t('common.cancel')}
          </Button>
          <ConnectionReport
            read={() => client.connectionReport()}
            afterMs={REPORT_AFTER_MS}
            note={t('join.slow')}
          />
        </section>
      </div>
    </MenuPage>
  );
}
