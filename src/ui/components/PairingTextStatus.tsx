import { t } from '@/i18n';
import type { PairingTextCheck } from '@/session';

/** The sentence that says what a code is, or why it is refused. */
export function checkMessage(check: PairingTextCheck, expect: 'offer' | 'answer'): string {
  if (!check.ok) {
    return check.reason === 'wrong_kind'
      ? t(`check.wrong_kind.${expect}`)
      : t(`check.${check.reason}`);
  }
  if (check.kind === 'answer') return t('check.answerOk');
  const seat =
    check.seat === null ? null : t(`seat.s${String(check.seat) as '0' | '1' | '2' | '3'}`);
  if (check.rejoin) {
    return seat === null ? t('check.offerRejoinAny') : t('check.offerRejoinOk', { seat });
  }
  return seat === null ? t('check.offerAny') : t('check.offerOk', { seat });
}

export function PairingTextStatus({
  check,
  expect,
}: {
  check: PairingTextCheck;
  expect: 'offer' | 'answer';
}) {
  return (
    <p
      role={check.ok ? 'status' : 'alert'}
      data-testid="text-check"
      data-ok={check.ok ? 'true' : 'false'}
      className={check.ok ? 'font-bold text-ok' : 'font-bold text-bad'}
    >
      {check.ok ? '✓ ' : '✗ '}
      {checkMessage(check, expect)}
    </p>
  );
}
