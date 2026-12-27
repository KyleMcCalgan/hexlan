import { t } from '@/i18n';
import type { CloseReason } from '@/session';
import { onlineProblem } from './online/problem';

/** The sentence that says why a session ended. */
export function closeMessage(reason: CloseReason): string {
  switch (reason.kind) {
    case 'rejected':
      if (reason.code === 'VERSION_MISMATCH' || reason.code === 'RULES_MISMATCH')
        return t('closed.version');
      if (reason.code === 'SESSION_MISMATCH') return t('resume.otherGame');
      if (reason.code === 'BAD_TOKEN') return t('resume.otherSeat');
      if (reason.code === 'GAME_IN_PROGRESS') return t('online.inProgress');
      if (reason.code === 'SESSION_FULL') return t('online.full');
      return t('closed.rejected', { reason: reason.code });
    case 'bad_pairing':
      return t('closed.bad_pairing', { reason: reason.detail });
    case 'online':
      return onlineProblem(reason.problem);
    default:
      return t(`closed.${reason.kind}`);
  }
}
