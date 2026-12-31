import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import type { PairingHandle } from '@/session';
import { useCapabilitiesStore } from '@/stores';
import { Button } from '../components/Button';
import { ConnectionReport } from '../components/ConnectionReport';
import { MenuPage, Waiting } from '../components/MenuPage';
import { Fold } from '../components/Options';
import { PasteBox } from '../components/PasteBox';
import { QrDisplay } from '../components/QrDisplay';
import { QrScanPanel } from '../components/QrScanPanel';
import { TextCode } from '../components/TextCode';
import { useObservable } from '../hooks/use-observable';

interface PairingSheetProps {
  handle: PairingHandle;
  /** The player who is called back into a running game. Left out for a new player. */
  who?: string;
  onClose: () => void;
  onRetry: () => void;
}

function submitError(result: { ok: false; error: { code: string; reason?: string } }): string {
  const reason = result.error.reason ?? result.error.code;
  switch (reason) {
    case 'BAD_CODE':
      return t('pair.bad.BAD_CODE');
    case 'EXPIRED':
      return t('pair.bad.EXPIRED');
    case 'NOT_WAITING':
      return t('pair.bad.NOT_WAITING');
    default:
      return t('pair.bad.generic', { reason });
  }
}

/** Host side of pairing: show the offer, take the joining phone's answer, and close
 * by itself when they have joined. Also opens during a landscape game. */
export function PairingSheet({ handle, who, onClose, onRetry }: PairingSheetProps) {
  const phase = useObservable(handle.phase);
  const failure = useObservable(handle.failure);
  const camera = useCapabilitiesStore((s) => s.scanner?.available === true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const over = phase === 'joined' || phase === 'cancelled';
  useEffect(() => {
    if (over) onClose();
  }, [over, onClose]);

  const submit = async (text: string) => {
    if (busy || phase !== 'offer_ready') return;
    setBusy(true);
    setError(null);
    const result = await handle.submitAnswer(text);
    setBusy(false);
    if (!result.ok) setError(submitError(result));
  };
  const cancel = (
    <Button
      variant="danger"
      onClick={() => {
        handle.cancel();
      }}
    >
      {t('common.cancel')}
    </Button>
  );

  return (
    <MenuPage
      title={who === undefined ? t('pair.title') : t('resume.callTitle', { name: who })}
      wide={phase === 'offer_ready'}
      testId="pairing-sheet"
      onLeave={() => {
        if (phase === 'failed') onClose();
        else handle.cancel();
      }}
    >
      {phase === 'offer_ready' ? (
        <div className="pair">
          <section className="pair-step">
            <h2 className="text-center text-xl">{t('pair.step1')}</h2>
            <QrDisplay text={handle.offerText} label={t('pair.qrLabel')} />
            <p className="text-center text-sm">
              {t(who === undefined ? 'pair.step1Help' : 'resume.callHelp')}
            </p>
          </section>
          <section className="pair-step">
            <h2 className="text-center text-xl">{t('pair.step2')}</h2>
            <QrScanPanel
              expect="answer"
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
            <Fold title={t('text.instead')} open={!camera} testId="paste-fold">
              <TextCode label={t('pair.offerText')} text={handle.offerText} />
              <PasteBox
                label={t('pair.answerLabel')}
                expect="answer"
                onAccept={(text) => {
                  void submit(text);
                }}
                testId="answer-input"
              />
            </Fold>
            {cancel}
          </section>
        </div>
      ) : null}
      {phase === 'connecting' ? (
        <>
          <Waiting>{t('pair.connecting')}</Waiting>
          {cancel}
          <ConnectionReport read={() => handle.report()} afterMs={3_000} />
        </>
      ) : null}
      {phase === 'failed' ? (
        <>
          <p role="alert" className="menu-notice">
            {failure === 'UNHEARD'
              ? t('closed.unheard')
              : t('pair.failed', { reason: failure ?? 'unknown' })}
          </p>
          <Button variant="primary" large onClick={onRetry}>
            {t('pair.tryAgain')}
          </Button>
          <Button variant="danger" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <ConnectionReport read={() => handle.report()} />
        </>
      ) : null}
    </MenuPage>
  );
}
