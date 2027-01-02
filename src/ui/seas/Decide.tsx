import type { ReactNode } from 'react';
import type { Action, GameEvent, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { CardPicker } from '../game/CardPicker';
import { chosenTotal } from '../game/discard';
import { RESOURCE_LIST, resourceName } from '../game/format';
import { useUpright } from '../hooks/use-upright';
import { HandRow } from '../upright/HandRow';
import { GetRow, Line, MinusRow } from '../upright/parts';
import { Sheet } from '../upright/Sheet';
import { cardsTaken } from './model';
import { s } from './text';

const NONE: Readonly<Record<Resource, number>> = { brick: 0, lumber: 0, wool: 0, grain: 0, ore: 0 };

export interface DecideProps {
  view: GameView;
  hints: GameHints;
  events: readonly GameEvent[];
  /** The cards chosen so far. The game screen keeps them, so turning the phone does not lose them. */
  chosen: Record<Resource, number>;
  onChoose: (chosen: Record<Resource, number>) => void;
  onSend: (action: Action) => void;
  timer: ReactNode;
}

/** The cards this player is asked for: some of their own choice from the bank, or two back to the other player. */
export const cardQuestion = (hints: GameHints) =>
  hints.questions.find((q) => q.kind === 'gold' || q.kind === 'giveBack');

/**
 * Choosing cards, in a sheet upright and in a window sideways.
 */
export function Decide({ view, hints, events, chosen, onChoose, onSend, timer }: DecideProps) {
  const upright = useUpright();
  const question = cardQuestion(hints);
  const hand = view.me?.hand;
  if (question === undefined || hand === undefined) return null;
  const gold = question.kind === 'gold';
  const { count } = question;
  const have = gold ? view.bankCounts : hand;
  const total = chosenTotal(chosen);
  const took = gold ? null : cardsTaken(events, view);
  const full = total >= count;
  const title = gold
    ? count === 1
      ? s('gold.titleOne')
      : s('gold.title', { n: count })
    : s('give.title', { n: count });
  const about = took === null ? null : s('give.took', { cards: took });
  const change = (r: Resource, n: number) => {
    onChoose({ ...chosen, [r]: n });
  };
  const add = (r: Resource) => {
    if (chosen[r] >= have[r]) return;
    // For one card another tap is another wish.
    if (count === 1) onChoose({ ...NONE, [r]: 1 });
    else if (!full) change(r, chosen[r] + 1);
  };
  const send = () => {
    const cards = Object.fromEntries(
      RESOURCE_LIST.flatMap((r) => (chosen[r] > 0 ? [[r, chosen[r]] as const] : [])),
    );
    onSend({ type: gold ? 'CHOOSE_GOLD' : 'GIVE_BACK', cards });
  };
  const answer = (
    <Button
      variant="confirm"
      className={upright ? 'grow text-lg' : 'w-48 text-lg'}
      disabledReason={full ? undefined : s('gold.more', { n: count - total })}
      onUnavailable={() => undefined}
      onClick={send}
    >
      {s(gold ? 'gold.take' : 'give.do')}
    </Button>
  );
  const progress = (
    <p role="status" className="bubble shrink-0 py-0.5">
      {t('discard.progress', { n: total, count })}
    </p>
  );
  const head = (
    <span className="flex items-center gap-1.5">
      {gold ? <Art name="gold" size={22} /> : null}
      {title}
    </span>
  );
  if (!upright)
    return (
      <Dialog game title={head} corner={timer} testId={gold ? 'gold' : 'give-back'}>
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold">{about}</p>
          {progress}
        </div>
        <CardPicker
          gain={gold}
          have={have}
          chosen={chosen}
          full={full && count > 1 ? t('discard.enough') : undefined}
          {...(gold ? { empty: t('dev.bankEmpty') } : {})}
          onChange={(r, n) => {
            if (n > chosen[r]) add(r);
            else change(r, n);
          }}
        />
        <div className="self-center">{answer}</div>
      </Dialog>
    );
  const minus = (
    <MinusRow
      has={(r) => chosen[r] > 0}
      empty={(r) => (gold && have[r] === 0 ? t('dev.bankEmpty') : null)}
      onBack={(r) => {
        change(r, chosen[r] - 1);
      }}
    />
  );
  if (!gold)
    return (
      <Sheet
        title={head}
        testId="give-back"
        hand={
          <HandRow
            view={view}
            taken={chosen}
            off={(r) => full || chosen[r] >= have[r]}
            label={(r, n) =>
              t('upright.discardToken', { resource: resourceName(r), n: chosen[r], left: n })
            }
            onTap={add}
          />
        }
        actions={answer}
      >
        <div className="up-line">
          <span>{about ?? t('upright.tapCards')}</span>
          {progress}
        </div>
        {minus}
      </Sheet>
    );
  return (
    <Sheet
      title={head}
      testId="gold"
      hand={
        <HandRow
          view={view}
          label={(r, n) => t('upright.inHand', { resource: t(`resource.${r}`), n })}
        />
      }
      actions={answer}
    >
      <Line title={t('trade.offerWant')}>{progress}</Line>
      <BankRow have={have} chosen={chosen} full={full && count > 1} onTap={add} />
      {minus}
    </Sheet>
  );
}

/** The five kinds with what the bank still has of each. */
function BankRow({
  have,
  chosen,
  full,
  onTap,
}: {
  have: Readonly<Record<Resource, number>>;
  chosen: Readonly<Record<Resource, number>>;
  full: boolean;
  onTap: (r: Resource) => void;
}) {
  return (
    <div className="bank-row">
      <GetRow
        count={(r) => chosen[r]}
        off={(r) => full || chosen[r] >= have[r]}
        label={(r, n) =>
          `${t('pick.add', { resource: resourceName(r) })}. ${t('pick.group', { resource: t(`resource.${r}`), n, have: have[r] })}`
        }
        onTap={onTap}
      />
      <div className="up-five bank-left" aria-hidden="true">
        {RESOURCE_LIST.map((r) => (
          <span key={r} className="chip">
            {have[r] - chosen[r]}
          </span>
        ))}
      </div>
    </div>
  );
}
