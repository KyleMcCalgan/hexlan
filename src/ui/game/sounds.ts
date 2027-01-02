import type { GameEvent, GameView } from '@/engine';
import type { SoundName } from '@/stores';
import { edgeHexIds, vertexHexIds } from './board-geometry';

// Which sounds belong to what has just happened. Every phone plays them all (D-077), except the few that are
// about one player: a turn, lost cards, a robber on a tile of theirs and an offer to them (D-078).

/** When a piece touches the board (FALL_MS in board3d/drop.ts), and when the dice lie still (show.css, --rest). */
const LANDS_MS = 260;
const DICE_MS = 300;
const REST_MS = 620;
/** After a piece of the player before. */
const NEXT_MS = 700;

export interface Cue {
  name: SoundName;
  at: number;
}

/** Whether this player has a house or city on a corner of the tile. */
function livesOn(view: GameView, hex: string): boolean {
  return Object.entries(view.pieces.buildings).some(
    ([vertex, b]) => b.seat === view.forSeat && vertexHexIds(vertex).includes(hex),
  );
}

/** Whether this player has a ship beside this space of the sea. */
const sailsBy = (view: GameView, hex: string | null): boolean =>
  hex !== null &&
  Object.entries(view.pieces.ships ?? {}).some(
    ([edge, seat]) => seat === view.forSeat && edgeHexIds(edge).includes(hex),
  );

/** Whether the game has just begun: nothing is on the board yet. */
export const justBegun = (view: GameView): boolean =>
  view.turn.phase === 'SETUP' &&
  Object.keys(view.pieces.buildings).length === 0 &&
  Object.keys(view.pieces.roads).length === 0;

/** The sounds for these new events, each at most once. `view` is the game after them. */
export function soundsFor(events: readonly GameEvent[], view: GameView): Cue[] {
  const cues = new Map<SoundName, number>();
  const add = (name: SoundName, at = 0) => {
    if (!cues.has(name)) cues.set(name, at);
  };
  const me = view.forSeat;
  for (const e of events) {
    switch (e.type) {
      case 'DICE_ROLLED':
        add('dice', DICE_MS);
        if (e.total === 7) add('seven', REST_MS);
        break;
      case 'SETUP_PLACED':
        add('build', LANDS_MS);
        // The opening has no TURN_STARTED: the road of one player hands over to the next.
        if (
          e.piece !== 'settlement' &&
          e.seat !== me &&
          view.turn.phase === 'SETUP' &&
          view.turn.activeSeat === me
        )
          add('turn', NEXT_MS);
        break;
      case 'BUILT':
      case 'SHIP_MOVED':
      case 'NEUTRAL_PLACED':
        add('build', LANDS_MS);
        break;
      case 'DEV_CARD_BOUGHT':
      case 'DEV_CARD_PLAYED':
        add('card');
        break;
      case 'DISCARDED':
        if (e.seat === me) add('discard');
        break;
      case 'ROBBER_MOVED':
        add('thud', LANDS_MS);
        if (livesOn(view, e.hex)) add('robber', LANDS_MS + 160);
        break;
      case 'PIRATE_MOVED':
        add('thud', LANDS_MS);
        if (sailsBy(view, e.hex)) add('robber', LANDS_MS + 160);
        break;
      case 'ROBBER_SENT_HOME':
        add('thud');
        break;
      case 'GOLD_CHOSEN':
        if (e.seat === me) add('gain');
        break;
      case 'TOKENS_GAINED':
        if (e.seat === me && view.turn.phase !== 'SETUP') add('gain');
        break;
      case 'CARDS_MOVED':
        add(e.from === me ? 'discard' : 'trade');
        break;
      case 'BONUS_POINTS':
        add('award', 300);
        break;
      case 'TRADE_PROPOSED':
        if (me !== 'public' && e.to.includes(me)) add('offer');
        break;
      case 'TRADE_COMPLETED':
      case 'BANK_TRADED':
        add('trade');
        break;
      case 'AWARD_CHANGED':
        if (e.to !== null && view.winner === null) add('award', 300);
        break;
      case 'TURN_STARTED':
        if (e.seat === me) add('turn', cues.has('build') ? NEXT_MS : 0);
        break;
      case 'GAME_WON':
        add('win', 300);
        break;
      default:
        break;
    }
  }
  return [...cues].map(([name, at]) => ({ name, at }));
}
