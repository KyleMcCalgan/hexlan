import type { TradeOffer } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';

/** One player's answer to an offer, as a mark and a word. */
export function AnswerMark({
  who,
  answer,
}: {
  who: string;
  answer: TradeOffer['responses'][keyof TradeOffer['responses']] | undefined;
}) {
  return (
    <span role="status" className="flex shrink-0 items-center gap-1 text-sm font-bold">
      <span className="sr-only">{who}</span>
      {answer === undefined ? (
        <span className="spinner size-5" aria-hidden="true" />
      ) : answer === 'accept' ? (
        <Art name="check" size={20} className="text-leaf-500" />
      ) : (
        <Art name="cross" size={18} className="text-berry-500" />
      )}
      {t(
        answer === undefined
          ? 'trade.pending'
          : answer === 'accept'
            ? 'trade.accepted'
            : 'trade.declined',
      )}
    </span>
  );
}
