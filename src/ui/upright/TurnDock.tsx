import type { ReactNode } from 'react';
import type { GameHints, GameView, Resource } from '@/engine';
import { t } from '@/i18n';
import { Art, Die } from '../art';
import { Button } from '../components/Button';
import { whyNot } from '../game/CostsPanel';
import { CardStack, TurnRibbon } from '../game/Hud';
import { HandRow } from './HandRow';

export interface TurnDockProps {
  view: GameView;
  hints: GameHints;
  rolling: boolean;
  justRolled: boolean;
  /** Cards still on their way to the hand, and to the stack of development cards. */
  coming: Partial<Record<Resource, number>>;
  cardsComing: number;
  /** Why this player cannot trade or build now. */
  notNow: string | undefined;
  /** What stands in for the buttons: the question about a piece, or the way back to the results. */
  instead: ReactNode;
  /** Instead of the hint what to tap now: a hint of its own, with a button. */
  prompt?: ReactNode;
  /** Something above the dice, such as who still has to discard. */
  extra: ReactNode;
  /** How many players have accepted the offer that is out; null without an offer. */
  accepted: number | null;
  onBuy: () => void;
  onTrade: (resource: Resource | null) => void;
  onCards: () => void;
  onRoll: () => void;
  onEnd: () => void;
  onUnavailable: (reason: string) => void;
}

/** The bottom of the upright screen while no sheet is open: dice, whose move it is, the hand and the buttons. */
export function TurnDock(props: TurnDockProps) {
  const { view, hints, rolling, notNow, onTrade, onUnavailable } = props;
  return (
    <div className="up-dock">
      {props.extra}
      <TurnRibbon view={view} hints={hints} rolling={rolling} justRolled={props.justRolled} />
      <HandRow
        view={view}
        coming={props.coming}
        label={(r, n) => t('hud.tradeToken', { resource: t(`resource.${r}`), n })}
        onTap={(r) => {
          if (notNow === undefined) onTrade(r);
          else onUnavailable(notNow);
        }}
      />
      <div className="up-actions" data-board-avoid="" data-testid="actions">
        <Actions {...props} />
      </div>
    </div>
  );
}

function Actions(props: TurnDockProps) {
  const { view, hints, rolling, notNow, accepted, instead, onUnavailable } = props;
  const { phase } = view.turn;
  if (instead !== null) return instead;
  if (props.prompt != null) return props.prompt;
  const noCard = whyNot(view, hints, 'devCard');
  if (hints.myTurn && phase === 'SETUP')
    return <p className="bubble up-hint">{t('upright.tapSpot')}</p>;
  if (hints.robberHexes.length > 0 && !rolling)
    return <p className="bubble up-hint">{t('upright.tapTile')}</p>;
  const stack = (
    <CardStack
      view={view}
      coming={props.cardsComing}
      glow={!rolling && hints.playableCards.length > 0}
      onOpen={props.onCards}
    />
  );
  // Nothing else stands here meanwhile. The row keeps its height and catches the taps meant for Roll dice.
  if (!hints.myTurn) return stack;
  return (
    <>
      {stack}
      {hints.canRoll ? null : (
        <Button
          variant="confirm"
          className="up-plus"
          aria-label={t('build.do.devCard')}
          disabledReason={notNow ?? noCard}
          onUnavailable={onUnavailable}
          onClick={props.onBuy}
        >
          <span aria-hidden="true">+</span>
        </Button>
      )}
      <Button
        round
        className="relative"
        disabledReason={notNow}
        onUnavailable={onUnavailable}
        onClick={() => {
          props.onTrade(null);
        }}
      >
        <Art name="trade" size={28} />
        {t('bar.trade')}
        {accepted === null ? null : (
          <span className="delta absolute -top-2 -right-1" data-testid="offer-out">
            <span className="sr-only">{t('trade.offerOut', { n: accepted })}</span>
            <span aria-hidden="true">{accepted === 0 ? '...' : accepted}</span>
          </span>
        )}
      </Button>
      {hints.canRoll ? (
        <Button variant="primary" className="up-main text-lg" onClick={props.onRoll}>
          <span className="flex">
            <Die value={5} size={26} turn={-8} />
            <Die value={3} size={26} turn={8} />
          </span>
          {t('act.roll')}
        </Button>
      ) : (
        <Button
          variant="primary"
          className="up-main text-xl"
          disabledReason={!hints.canEndTurn || rolling ? (notNow ?? t('act.need.turn')) : undefined}
          onUnavailable={onUnavailable}
          onClick={props.onEnd}
        >
          {t('act.endTurn')}
        </Button>
      )}
    </>
  );
}
