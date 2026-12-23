import { useId } from 'react';
import type { Action, GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { COSTS } from '@/session';
import { Art } from '../art';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { CardPicker } from './CardPicker';
import { whyNot } from './CostsPanel';
import { DevCard } from './DevCard';
import {
  cardGroups,
  plentyCount,
  plentyTake,
  ruleText,
  NO_CARDS,
  type CardGroup,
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
  // Another turn or a lost connection takes the question away again.
  const card = asking !== null && !rolling && hints.playableCards.includes(asking) ? asking : null;
  const back = () => {
    onForm({ ...NO_CARDS, chosen });
  };
  const play = (type: PlayedType) => {
    if (type === 'knight') onPlay({ type: 'PLAY_KNIGHT' });
    else if (type === 'road_building') onPlay({ type: 'PLAY_ROAD_BUILDING' });
    else onForm({ asking: type });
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
    <Dialog key={card} game wide title={t(`dev.${card}`)} onClose={onClose}>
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

const keyOf = ({ state, type }: CardGroup) => `${state}-${type}`;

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
  const name = useId();
  const groups = cardGroups(view, hints, rolling);
  const reason = notNow ?? whyNot(view, hints, 'devCard');
  // Every card can be chosen to read what it does. A new turn gives a card another state, and it is chosen anew.
  const card = groups.find((g) => keyOf(g) === chosen);
  return (
    <>
      <div className="flex gap-2.5">
        {groups.length === 0 ? (
          <p className="flex grow items-center justify-center px-2 text-center font-bold">
            {t('dev.none')}
          </p>
        ) : (
          <fieldset
            className="dev-cards"
            style={{
              gridTemplateColumns: `repeat(${Math.min(5, groups.length)}, minmax(0, 104px))`,
            }}
            data-testid="dev-cards"
          >
            <legend className="sr-only">{t('dev.title')}</legend>
            {groups.map((group) => {
              const { type, state, count, note } = group;
              return (
                <label key={keyOf(group)} data-state={state}>
                  <input
                    type="radio"
                    name={name}
                    checked={group === card}
                    onChange={() => {
                      onChoose(keyOf(group));
                    }}
                  />
                  <DevCard type={type} />
                  {count === 1 ? null : (
                    <span className="count dev-card-count">
                      <span aria-hidden="true">{`×${count}`}</span>
                      <span className="sr-only">{t('dev.count', { n: count })}</span>
                    </span>
                  )}
                  {state === 'new' ? <Art name="lock" size={24} className="dev-card-lock" /> : null}
                  <span className="dev-card-note">{note}</span>
                </label>
              );
            })}
          </fieldset>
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
  const name = useId();
  return (
    <div className="flex flex-col gap-2.5" data-testid="monopoly">
      <p className="text-center font-bold">{ruleText('monopoly', view)}</p>
      <fieldset className="grid grid-cols-5 gap-1.5">
        <legend className="sr-only">{t('dev.monopoly')}</legend>
        {RESOURCE_LIST.map((r) => (
          <label key={r} className="tile min-h-20 flex-col gap-0.5 px-1 text-sm">
            <input
              type="radio"
              name={name}
              checked={chosen === r}
              onChange={() => {
                onChoose(r);
              }}
            />
            {t(`resource.${r}`)}
            <Art name={r} size={42} />
            <span className="tile-tick" aria-hidden="true">
              <Art name="check" size={12} />
            </span>
          </label>
        ))}
      </fieldset>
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
