import { useState } from 'react';
import { t } from '@/i18n';
import type { PairingHandle } from '@/session';
import { Button } from '../components/Button';
import { ConnectionReport } from '../components/ConnectionReport';
import { PasteBox, pasteReason } from '../components/PasteBox';
import { QrDisplay } from '../components/QrDisplay';
import { QrScanPanel } from '../components/QrScanPanel';
import { TextCode } from '../components/TextCode';
import { useObservable } from '../hooks/use-observable';

interface PairingSheetProps {
  handle: PairingHandle;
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

/** Host side of pairing: show the offer, take the joining phone's answer. */
export function PairingSheet({ handle, onClose, onRetry }: PairingSheetProps) {
  const phase = useObservable(handle.phase);
  const code = useObservable(handle.confirmationCode);
  const failure = useObservable(handle.failure);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (text: string) => {
    if (busy || phase !== 'offer_ready') return;
    setBusy(true);
    setError(null);
    const result = await handle.submitAnswer(text);
    setBusy(false);
    if (!result.ok) setError(submitError(result));
  };

  return (
    <main
      className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-6"
      data-testid="pairing-sheet"
    >
      <h1 className="text-2xl font-semibold">{t('pair.title')}</h1>
      <p>{t(`seat.${handle.seat}`)}</p>
      {phase === 'offer_ready' ? (
        <>
          <p>{t('pair.step1')}</p>
          <QrDisplay text={handle.offerText} label={t('pair.qrLabel')} />
          <p className="text-sm">{t('pair.expires')}</p>
          <TextCode label={t('pair.offerText')} text={handle.offerText} />
          <p>{t('pair.step2')}</p>
          <QrScanPanel
            expect="answer"
            startLabel={t('pair.scanAnswer')}
            onAccept={(text) => {
              setAnswer(text);
              void submit(text);
            }}
          />
          <PasteBox
            label={t('pair.answerLabel')}
            expect="answer"
            value={answer}
            onChange={setAnswer}
            testId="answer-input"
          />
          <Button
            variant="primary"
            large
            disabledReason={pasteReason(answer, 'answer', t('pair.step2'))}
            onClick={() => {
              void submit(answer);
            }}
          >
            {t('pair.submitAnswer')}
          </Button>
          {error === null ? null : <p role="alert">{error}</p>}
          <Button
            onClick={() => {
              handle.cancel();
            }}
          >
            {t('common.cancel')}
          </Button>
        </>
      ) : null}
      {code !== null && (phase === 'connecting' || phase === 'joined') ? (
        <p className="text-xl font-bold" data-testid="confirmation-code">
          {t('pair.codeIs', { code })}
        </p>
      ) : null}
      {phase === 'connecting' ? (
        <>
          <p role="status">{t('pair.connecting')}</p>
          <Button
            onClick={() => {
              handle.cancel();
            }}
          >
            {t('common.cancel')}
          </Button>
        </>
      ) : null}
      {phase === 'joined' ? (
        <>
          <p role="status">{t('pair.joined')}</p>
          <Button variant="primary" large onClick={onClose}>
            {t('common.back')}
          </Button>
        </>
      ) : null}
      {phase === 'failed' ? (
        <>
          <p role="alert">{t('pair.failed', { reason: failure ?? 'unknown' })}</p>
          <ConnectionReport lines={handle.report()} />
          <Button variant="primary" large onClick={onRetry}>
            {t('pair.tryAgain')}
          </Button>
          <Button onClick={onClose}>{t('common.back')}</Button>
        </>
      ) : null}
      {phase === 'cancelled' ? (
        <>
          <p role="status">{t('pair.cancelled')}</p>
          <Button onClick={onClose}>{t('common.back')}</Button>
        </>
      ) : null}
    </main>
  );
}
