import { t } from '@/i18n';
import type { PairingTextCheck } from '@/session';

/** The sentence that says why a code is refused. */
export function checkMessage(
  check: Extract<PairingTextCheck, { ok: false }>,
  expect: 'offer' | 'answer',
): string {
  return check.reason === 'wrong_kind'
    ? t(`check.wrong_kind.${expect}`)
    : t(`check.${check.reason}`);
}
