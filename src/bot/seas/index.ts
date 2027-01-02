// The opponent of the Seas rules, one for every level: weak, but it keeps to the rules and finishes its games. It
// looks one step ahead and goes for one goal at a time.
import {
  hintsFromView,
  type Action,
  type EdgeId,
  type Resource,
  type SeatId,
  type VertexId,
} from '../../engine';
import { positionOf } from '../position';
import type { BotPlayer, BotView, Random } from '../types';
import { pick, shed, type Traded } from './cards';
import { placeNeutralPiece } from './neutral';
import { opening } from './opening';
import { moveThief, ownLoss, steal } from './robber';
import { mainMove, mayPlay, retire, wishes, type Turn } from './turn';
import { goalOf } from './value';
import { winningMove } from './win';

/** Far more than a turn ever takes: a guard against going round in circles. */
const MOST_ACTIONS = 60;
/** From this many ways in 36 times buildings on, a token is paid to get the robber off. */
const ROBBER_HURTS = 5;

export function createSeasBot(seat: SeatId, random: Random): BotPlayer {
  const traded: Traded = { given: new Set<Resource>(), taken: new Set<Resource>() };
  const vacated = new Set<EdgeId>();
  let turnNumber = -1;
  let actions = 0;
  let last: VertexId | null = null;

  const decide = (view: BotView): Action | null => {
    const { turn, me } = view;
    if (me === undefined || turn.phase === 'GAME_OVER') return null;
    if (turn.turnNumber !== turnNumber) {
      turnNumber = turn.turnNumber;
      actions = 0;
      traded.given.clear();
      traded.taken.clear();
    }
    const offer = view.pendingTrade;
    if (offer?.to.includes(seat) === true && offer.responses[seat] === undefined)
      return { type: 'RESPOND_TRADE', tradeId: offer.id, accept: false };
    const hints = hintsFromView(view);
    const p = positionOf(view, seat, me.hand, random);
    const plan = (): Turn => {
      const goal = goalOf(p, last);
      last = goal?.vertex ?? null;
      return { p, hints, goal, traded, vacated };
    };

    if (turn.phase === 'DISCARD') {
      const owed = hints.discardOwed;
      return owed === 0 ? null : { type: 'DISCARD', cards: shed(p, owed, wishes(plan())) };
    }
    if (turn.phase === 'DECIDE') {
      const [question] = hints.questions;
      if (question === undefined) return null;
      if (question.kind === 'neutral')
        return placeNeutralPiece(p, hints.neutralPlaces, question.piece, plan().goal);
      if (question.kind === 'giveBack')
        return { type: 'GIVE_BACK', cards: shed(p, question.count, wishes(plan())) };
      const cards: Partial<Record<Resource, number>> = {};
      for (const r of pick(p, question.count, wishes(plan()))) cards[r] = (cards[r] ?? 0) + 1;
      return { type: 'CHOOSE_GOLD', cards };
    }
    if (turn.activeSeat !== seat) return null;
    actions += 1;
    switch (turn.phase) {
      case 'SETUP':
        return opening(p, hints);
      case 'PRE_ROLL': {
        const win = winningMove(p, traded, true);
        if (win !== null) return win;
        const loss = ownLoss(p, view.robberHex);
        if (mayPlay(p, 'knight') && loss > 0) return { type: 'PLAY_KNIGHT' };
        const home = hints.duel?.robberHomes ?? [];
        if (loss >= ROBBER_HURTS && home.length > 0) {
          const hex = home.find((h) => ownLoss(p, h) === 0);
          if (hex !== undefined) return { type: 'TOKEN_ROBBER', hex };
        }
        return retire(p, hints) ?? { type: 'ROLL_DICE' };
      }
      case 'ROBBER_MOVE':
        return moveThief(p, hints);
      case 'ROBBER_STEAL':
        return steal(p, hints);
      case 'MAIN': {
        if (actions > MOST_ACTIONS && turn.freeRoadsLeft === 0) return { type: 'END_TURN' };
        const action = mainMove(plan());
        if (action?.type === 'BANK_TRADE') {
          traded.given.add(action.give);
          traded.taken.add(action.take);
        }
        return action;
      }
    }
  };

  return {
    notice: (events) => {
      for (const e of events) if (e.type === 'SHIP_MOVED' && e.seat === seat) vacated.add(e.from);
    },
    decide,
  };
}
