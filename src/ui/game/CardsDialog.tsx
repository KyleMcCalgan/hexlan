import type { Action, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { CardChoices } from './CardChoices';
import { CardPicker } from './CardPicker';
import { whyNot } from './CostsPanel';
import { MonopolyTiles } from './MonopolyTiles';
import {
  askedCard,
  cardGroups,
  groupKey,
  playAtOnce,
  plentyCount,
  plentyTake,
  ruleText,
  NO_CARDS,
  type CardsForm,
  type PlayedType,
} from './dev-cards';
import { RESOURCE_LIST, bundleText, resourceName } from './format';

export interface CardsDialogProps {
  view: GameView;
  hints: GameHints;
  /** The dice are still moving: nothing may be played, and nothing may give the result away. */
  rolling: boolean;
  /** Why nothing can be bought at this moment, whatever the player holds. */
  notNow: string | undefined;
  /** What has been chosen so far. */
  form: CardsForm;
  onForm: (change: Partial<CardsForm>) => void;
  onBuy: () => void;
  onPlay: (action: Action) => void;
  onClose: () => void;
}

/** The development cards in hand: a tap chooses one, and one button plays it. Two kinds ask for resources first. */
export function CardsDialog(props: CardsDialogProps) {
  const { view, hints, rolling, form, onForm, onPlay, onClose } = props;
  const { chosen, asking } = form;
  const card = askedCard(asking, hints, rolling);
  const back = () => {
    onForm({ ...NO_CARDS, chosen });
  };
  const play = (type: PlayedType) => {
    const action = playAtOnce(type);
    if (action !== null) onPlay(action);
    else if (type === 'year_of_plenty' || type === 'monopoly') onForm({ asking: type });
  };
  // The key opens a new dialog for each step, so a screen reader hears its title and the focus starts there.
  if (card === null)
    return (
      <Dialog key="list" game wide title={t('dev.title')} onClose={onClose}>
        <CardList
          {...props}
          chosen={chosen}
          onChoose={(key) => {
            onForm({ chosen: key });
          }}
          onAsk={play}
        />
      </Dialog>
    );
  return (
    <Dialog key={card} game wide title={t(`dev.${card}`)} onClose={onClose} onStepBack={back}>
      {card === 'monopoly' ? (
        <MonopolyPicker
          view={view}
          chosen={form.monopoly}
          onChoose={(monopoly) => {
            onForm({ monopoly });
          }}
          onPlay={onPlay}
          onBack={back}
        />
      ) : (
        <PlentyPicker
          view={view}
          chosen={form.plenty}
          onChoose={(plenty) => {
            onForm({ plenty });
          }}
          onPlay={onPlay}
          onBack={back}
        />
      )}
    </Dialog>
  );
}

function CardList({
  view,
  hints,
  rolling,
  notNow,
  onBuy,
  chosen,
  onChoose,
  onAsk,
}: CardsDialogProps & {
  chosen: string | null;
  onChoose: (key: string) => void;
  onAsk: (card: PlayedType) => void;
}) {
  const groups = cardGroups(view, hints, rolling);
  const reason = notNow ?? whyNot(view, hints, 'devCard');
  // Every card can be chosen to read what it does. A new turn gives a card another state, and it is chosen anew.
  const card = groups.find((g) => groupKey(g) === chosen);
  return (
    <>
      <div className="flex gap-2.5">
        {groups.length === 0 ? (
          <p className="flex grow items-center justify-center px-2 text-center font-bold">
            {t('dev.none')}
          </p>
        ) : (
          <CardChoices groups={groups} chosen={card} width={104} onChoose={onChoose} />
        )}
        <div className="flex w-26 shrink-0 flex-col items-center gap-1.5 text-center text-xs font-extrabold">
          <Button
            className="w-26 px-1"
            disabledReason={reason}
            onUnavailable={() => undefined}
            onClick={onBuy}
          >
            {t('dev.buy')}
          </Button>
          <p className="chip gap-1.5 px-2">
            <span className="sr-only">{bundleText(COSTS.devCard)}</span>
            {RESOURCE_LIST.filter((r) => r in COSTS.devCard).map((r) => (
              <Art key={r} name={r} size={22} />
            ))}
          </p>
          <p className="chip px-2.5 text-xs">{t('build.inDeck', { n: view.devDeckCount })}</p>
          {reason === undefined ? null : (
            <p className="text-bad" data-testid="buy-reason">
              {reason}
            </p>
          )}
        </div>
      </div>
      {groups.length === 0 ? null : (
        <div className="play-row" data-testid="play-row">
          <p role="status" className="min-w-0 flex-1 text-right font-bold">
            {card === undefined ? t('dev.choose') : ruleText(card.type, view)}
          </p>
          <Button
            variant="confirm"
            className="min-w-36 text-lg"
            disabledReason={
              card === undefined
                ? t('dev.choose')
                : card.state === 'playable'
                  ? undefined
                  : card.note
            }
            onUnavailable={() => undefined}
            onClick={() => {
              if (card !== undefined && card.type !== 'victory_point') onAsk(card.type);
            }}
          >
            {t('dev.play')}
          </Button>
        </div>
      )}
    </>
  );
}

function PlentyPicker({
  view,
  chosen,
  onChoose,
  onPlay,
  onBack,
}: {
  view: GameView;
  chosen: CardsForm['plenty'];
  onChoose: (chosen: CardsForm['plenty']) => void;
  onPlay: (action: Action) => void;
  onBack: () => void;
}) {
  const count = plentyCount(view.bankCounts);
  const total = RESOURCE_LIST.reduce((n, r) => n + chosen[r], 0);
  const take = total === count ? plentyTake(chosen) : null;
  return (
    <div className="flex flex-col gap-2" data-testid="plenty">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold">{ruleText('year_of_plenty', view)}</p>
        <p role="status" className="bubble shrink-0 py-1">
          {t('discard.progress', { n: total, count })}
        </p>
      </div>
      <CardPicker
        gain
        have={view.bankCounts}
        chosen={chosen}
        full={total >= count ? t('discard.enough') : undefined}
        empty={t('dev.bankEmpty')}
        onChange={(r, n) => {
          onChoose({ ...chosen, [r]: n });
        }}
      />
      <Answer
        confirm={t('dev.confirm')}
        reason={
          count === 0
            ? t('dev.bankAllGone')
            : take === null
              ? t('dev.need.cards', { n: count - total })
              : undefined
        }
        onConfirm={() => {
          if (take !== null) onPlay({ type: 'PLAY_YEAR_OF_PLENTY', take });
        }}
        onBack={onBack}
      />
    </div>
  );
}

function MonopolyPicker({
  view,
  chosen,
  onChoose,
  onPlay,
  onBack,
}: {
  view: GameView;
  chosen: Resource | null;
  onChoose: (resource: Resource) => void;
  onPlay: (action: Action) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col gap-2.5" data-testid="monopoly">
      <p className="text-center font-bold">{ruleText('monopoly', view)}</p>
      <MonopolyTiles chosen={chosen} onChoose={onChoose} />
      <Answer
        confirm={
          chosen === null ? t('dev.confirm') : t('dev.takeAll', { resource: resourceName(chosen) })
        }
        reason={chosen === null ? t('dev.need.resource') : undefined}
        onConfirm={() => {
          if (chosen !== null) onPlay({ type: 'PLAY_MONOPOLY', resource: chosen });
        }}
        onBack={onBack}
      />
    </div>
  );
}

/** Green plays the card, red goes back to the cards. What is still missing is said between the two. */
function Answer({
  confirm,
  reason,
  onConfirm,
  onBack,
}: {
  confirm: string;
  reason?: string | undefined;
  onConfirm: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex items-start justify-center gap-3">
      <Button variant="confirm" className="min-w-36" disabledReason={reason} onClick={onConfirm}>
        {confirm}
      </Button>
      <Button variant="danger" className="min-w-32" onClick={onBack}>
        {t('act.cancel')}
      </Button>
    </div>
  );
}
