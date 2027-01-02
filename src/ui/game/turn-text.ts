import type { GameHints, GameView } from '@/engine';
import { t } from '@/i18n';
import { vertexHexIds } from './board-geometry';
import { seatName } from './format';
import { CARD_OF } from './show';

/** The short line in the ribbon at the top of the game screen: what is happening right now. */
export function ribbonText(view: GameView, hints: GameHints): string {
  const { phase, activeSeat, freeRoadsLeft, setupStep } = view.turn;
  const name = seatName(view, activeSeat);
  const seas = view.config.seas !== undefined;
  switch (phase) {
    case 'GAME_OVER':
      return t('end.title');
    case 'SETUP': {
      const road = setupStep?.expecting === 'road';
      if (!hints.myTurn)
        return t(road ? 'hud.setupOther.road' : 'hud.setupOther.settlement', { name });
      if (road) return t(seas ? 'hud.setup.way' : 'hud.setup.road');
      return t(setupStep?.round === 2 ? 'hud.setup.second' : 'hud.setup.first');
    }
    case 'DECIDE':
      return decideText(view, hints);
    case 'DISCARD':
      return t('hud.discard');
    case 'ROBBER_MOVE':
      return hints.myTurn ? t(seas ? 'hud.robberPirate' : 'hud.robber') : t('hud.turnOf', { name });
    case 'ROBBER_STEAL':
      return hints.myTurn ? t('steal.title') : t('hud.turnOf', { name });
    case 'PRE_ROLL':
      if (hints.myTurn && view.turn.firstRoll !== undefined) return t('hud.rollAgain');
      return hints.myTurn ? t('hud.yourTurn') : t('hud.turnOf', { name });
    case 'MAIN':
      if (!hints.myTurn) return t('hud.turnOf', { name });
      return freeRoadsLeft > 0
        ? t(seas ? 'hud.freeWays' : 'hud.freeRoads', { count: freeRoadsLeft })
        : t('hud.yourMove');
  }
}

/** What is asked of this player, or else who has still to choose. */
function decideText(view: GameView, hints: GameHints): string {
  const [mine] = hints.questions;
  if (mine !== undefined)
    return t(mine.kind === 'neutral' ? `hud.neutral.${mine.piece}` : `hud.${mine.kind}`);
  const asked = view.turn.questions ?? [];
  const names = asked.map((q) => seatName(view, q.seat)).join(', ');
  return t(asked[0]?.kind === 'gold' ? 'hud.goldOther' : 'hud.decideOther', { names });
}

/** While the dice are still moving. */
export function rollingText(view: GameView): string {
  const { activeSeat } = view.turn;
  return view.forSeat === activeSeat
    ? t('hud.rolling')
    : t('hud.rollingOther', { name: seatName(view, activeSeat) });
}

/** The result, for a moment after the roll. */
export function rolledText(view: GameView): string {
  const { activeSeat, lastRoll } = view.turn;
  const n = (lastRoll?.[0] ?? 0) + (lastRoll?.[1] ?? 0);
  return view.forSeat === activeSeat
    ? t('hud.youRolled', { n })
    : t('hud.rolled', { name: seatName(view, activeSeat), n });
}

/** What standing on this tile would do: the card with the tick and the cross says it before the robber moves. */
export function robberText(view: GameView, hex: string): { title: string; detail: string } {
  const cell = view.board.hexes[hex];
  const card = cell === undefined ? null : CARD_OF[cell.terrain];
  const victims = view.seatOrder.filter(
    (id) =>
      id !== view.forSeat &&
      (view.seats[id]?.handCount ?? 0) > 0 &&
      Object.entries(view.pieces.buildings).some(
        ([vertex, b]) => b.seat === id && vertexHexIds(vertex).includes(hex),
      ),
  );
  return {
    title:
      cell === undefined || (card === null && cell.terrain !== 'unknown')
        ? t('robber.nothing')
        : t('robber.blocks', {
            tile: `${card === null ? t('robber.unknown') : t(`resource.${card}`)} ${
              cell.token ?? (cell.tokenHidden === true ? '?' : '')
            }`.trim(),
          }),
    detail:
      victims.length === 0
        ? t('robber.noVictims')
        : t('robber.victims', { names: victims.map((id) => seatName(view, id)).join(', ') }),
  };
}
