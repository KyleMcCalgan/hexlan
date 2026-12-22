import { useState } from 'react';
import { t } from '@/i18n';
import type { PairingHandle } from '@/session';
import { useCapabilitiesStore } from '@/stores';
import { Button } from '../components/Button';
import { ConfirmationCode } from '../components/ConfirmationCode';
import { ConnectionReport } from '../components/ConnectionReport';
import { MenuPage, Waiting } from '../components/MenuPage';
import { Fold } from '../components/Options';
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

/** Host side of pairing: show the offer, take the joining phone's answer. Also opens during a landscape game. */
export function PairingSheet({ handle, onClose, onRetry }: PairingSheetProps) {
  const phase = useObservable(handle.phase);
  const code = useObservable(handle.confirmationCode);
  const failure = useObservable(handle.failure);
  const camera = useCapabilitiesStore((s) => s.scanner?.available === true);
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
  const seat = (
    <p className="text-center text-sm font-bold text-ink-700">{t(`seat.${handle.seat}`)}</p>
  );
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
    <MenuPage title={t('pair.title')} wide={phase === 'offer_ready'} testId="pairing-sheet">
      {phase === 'offer_ready' ? null : seat}
      {phase === 'offer_ready' ? (
        <div className="pair">
          <section className="pair-step">
            <h2 className="text-center text-xl">{t('pair.step1')}</h2>
            <QrDisplay text={handle.offerText} label={t('pair.qrLabel')} />
            {seat}
            <p className="text-center text-sm">
              {t('pair.step1Help')} {t('pair.expires')}
            </p>
            <Fold title={t('text.send')}>
              <TextCode label={t('pair.offerText')} text={handle.offerText} />
            </Fold>
          </section>
          <section className="pair-step">
            <h2 className="text-center text-xl">{t('pair.step2')}</h2>
            <QrScanPanel
              expect="answer"
              startLabel={t('pair.scanAnswer')}
              onAccept={(text) => {
                setAnswer(text);
                void submit(text);
              }}
            />
            {error === null ? null : (
              <p role="alert" className="menu-notice">
                {error}
              </p>
            )}
            <Fold title={t('text.instead')} open={!camera} testId="paste-fold">
              <PasteBox
                label={t('pair.answerLabel')}
                expect="answer"
                value={answer}
                onChange={setAnswer}
                testId="answer-input"
              />
              <Button
                variant="confirm"
                disabledReason={pasteReason(answer, 'answer', t('pair.needAnswer'))}
                onClick={() => {
                  void submit(answer);
                }}
              >
                {t('pair.submitAnswer')}
              </Button>
            </Fold>
            {cancel}
          </section>
        </div>
      ) : null}
      {code !== null && (phase === 'connecting' || phase === 'joined') ? (
        <ConfirmationCode code={code} />
      ) : null}
      {phase === 'connecting' ? (
        <>
          <Waiting>{t('pair.connecting')}</Waiting>
          {cancel}
        </>
      ) : null}
      {phase === 'joined' ? (
        <>
          <p role="status" className="text-center text-xl font-extrabold text-ok">
            {t('pair.joined')}
          </p>
          <Button variant="primary" large onClick={onClose}>
            {t('common.back')}
          </Button>
        </>
      ) : null}
      {phase === 'failed' ? (
        <>
          <p role="alert" className="menu-notice">
            {t('pair.failed', { reason: failure ?? 'unknown' })}
          </p>
          <Button variant="primary" large onClick={onRetry}>
            {t('pair.tryAgain')}
          </Button>
          <Button onClick={onClose}>{t('common.back')}</Button>
          <ConnectionReport lines={handle.report()} />
        </>
      ) : null}
      {phase === 'cancelled' ? (
        <>
          <p role="status" className="text-center font-bold">
            {t('pair.cancelled')}
          </p>
          <Button variant="primary" onClick={onClose}>
            {t('common.back')}
          </Button>
        </>
      ) : null}
    </MenuPage>
  );
}
