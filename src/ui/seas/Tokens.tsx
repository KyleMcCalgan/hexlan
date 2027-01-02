import type { ReactNode } from 'react';
import type { Action, GameHints, GameView } from '@/engine';
import { Art } from '../art';
import { Dialog } from '../components/Dialog';
import { SeatLabel } from '../game/SeatLabel';
import { seatName } from '../game/format';
import { tokenReasons } from './model';
import { s } from './text';
import { TokenArt } from './TokenArt';

/** How many trade tokens this player has. It glows while they can be used, and opens what they do. */
export function TokenButton({
  view,
  hints,
  rolling,
  onOpen,
}: {
  view: GameView;
  hints: GameHints;
  rolling: boolean;
  onOpen: () => void;
}) {
  const n = view.forSeat === 'public' ? undefined : view.seats[view.forSeat]?.tokens;
  if (n === undefined) return null;
  const can = !rolling && (hints.duel?.canTrade ?? false);
  return (
    <button
      type="button"
      className={`pill token-button ${can ? 'pill-active' : ''}`}
      aria-label={s('tokens.n', { n })}
      data-testid="tokens-button"
      data-board-avoid=""
      onClick={onOpen}
    >
      <TokenArt size={26} />
      <span className="tabular-nums">{n}</span>
    </button>
  );
}

/** Three things to do with tokens, each one tap. What cannot be done says why in place of what it does. */
export function TokenDialog({
  view,
  hints,
  notNow,
  onAct,
  onClose,
}: {
  view: GameView;
  hints: GameHints;
  notNow: string | undefined;
  onAct: (action: Action) => void;
  onClose: () => void;
}) {
  const me = hints.seat;
  const other = view.seatOrder.find((id) => id !== me);
  if (me === null || other === undefined) return null;
  const why = tokenReasons(view, hints, notNow);
  const home = hints.duel?.robberHomes[0];
  const desert = Object.values(view.board.hexes).some((h) => h.terrain === 'desert');
  return (
    <Dialog game title={s('tokens')} onClose={onClose} testId="tokens">
      <ul className="token-seats">
        {[me, other].map((id) => (
          <li key={id} className="chip">
            <SeatLabel view={view} seat={id} size={20} />
            <TokenArt size={20} />
            {view.seats[id]?.tokens ?? 0}
          </li>
        ))}
      </ul>
      <TokenAction
        id="trade"
        picture={<Art name="hand" size={40} />}
        title={s('tokens.trade')}
        about={s('tokens.trade.about', { name: seatName(view, other) })}
        price={-why.cost}
        why={why.trade}
        onClick={() => {
          onAct({ type: 'TOKEN_TRADE' });
        }}
      />
      <TokenAction
        id="robber"
        picture={<Art name="robber" size={40} />}
        title={s('tokens.robber')}
        about={s(desert ? 'tokens.robber.desert' : 'tokens.robber.off')}
        price={-why.cost}
        why={why.robber}
        onClick={() => {
          if (home !== undefined) onAct({ type: 'TOKEN_ROBBER', hex: home });
        }}
      />
      <TokenAction
        id="knight"
        picture={<Art name="knight" size={40} />}
        title={s('tokens.knight')}
        about={s('tokens.knight.about')}
        price={2}
        why={why.knight}
        onClick={() => {
          onAct({ type: 'RETIRE_KNIGHT' });
        }}
      />
    </Dialog>
  );
}

function TokenAction({
  id,
  picture,
  title,
  about,
  price,
  why,
  onClick,
}: {
  id: string;
  picture: ReactNode;
  title: string;
  about: string;
  /** Tokens it brings; less than nothing is what it costs. */
  price: number;
  why: string | undefined;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="card-row token-action"
      aria-disabled={why !== undefined || undefined}
      data-testid={`token-${id}`}
      onClick={() => {
        if (why === undefined) onClick();
      }}
    >
      {picture}
      <span className="min-w-0 grow">
        <span className="block text-lg leading-tight font-extrabold">{title}</span>
        <span
          className={`block text-sm leading-tight font-bold ${why === undefined ? '' : 'text-bad'}`}
        >
          {why === undefined || why === '' ? about : why}
        </span>
      </span>
      <span className="token-price" data-gain={price > 0}>
        {price > 0 ? `+${price}` : `−${-price}`}
        <TokenArt size={22} />
      </span>
    </button>
  );
}
