import { t } from '@/i18n';
import type { RelayProblem } from '@/session';

/** The free allowance starts afresh at midnight UTC. */
function nextDay(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return next.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/** Why online play does not work right now, in a sentence. */
export const onlineProblem = (problem: RelayProblem): string =>
  problem === 'spent' ? t('online.spent', { time: nextDay() }) : t(`online.${problem}`);
