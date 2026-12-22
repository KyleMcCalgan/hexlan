import type { GameHints, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { vertexHexIds } from './board-geometry';
import { seatName } from './format';
import { CARD_OF } from './show';

/** The short line in the ribbon at the top of the game screen: what is happening right now. */
export function ribbonText(view: GameView, hints: GameHints): string {
  const { phase, activeSeat, freeRoadsLeft, setupStep } = view.turn;
  const name = seatName(view, activeSeat);
  switch (phase) {
    case 'GAME_OVER':
      return t('end.title');
    case 'SETUP': {
      const road = setupStep?.expecting === 'road';
      if (!hints.myTurn)
        return t(road ? 'hud.setupOther.road' : 'hud.setupOther.settlement', { name });
      if (road) return t('hud.setup.road');
      return t(setupStep?.round === 2 ? 'hud.setup.second' : 'hud.setup.first');
    }
    case 'DISCARD':
      return t('hud.discard');
    case 'ROBBER_MOVE':
      return hints.myTurn ? t('hud.robber') : t('hud.turnOf', { name });
    case 'ROBBER_STEAL':
      return hints.myTurn ? t('steal.title') : t('hud.turnOf', { name });
    case 'PRE_ROLL':
      return hints.myTurn ? t('hud.yourTurn') : t('hud.turnOf', { name });
    case 'MAIN':
      if (!hints.myTurn) return t('hud.turnOf', { name });
      return freeRoadsLeft > 0 ? t('hud.freeRoads', { count: freeRoadsLeft }) : t('hud.yourMove');
  }
}

/** Who everybody is waiting for, or null when it is this player. */
export function waitingText(view: GameView, hints: GameHints): string | null {
  const others = hints.waitingFor.filter((s) => s !== hints.seat);
  if (others.length === 0 || hints.waitingFor.length !== others.length) return null;
  const names = others.map((s: SeatId) => seatName(view, s)).join(', ');
  return t('prompt.waiting', { names });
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
      card === null
        ? t('robber.nothing')
        : t('robber.blocks', { tile: `${t(`resource.${card}`)} ${cell?.token ?? ''}` }),
    detail:
      victims.length === 0
        ? t('robber.noVictims')
        : t('robber.victims', { names: victims.map((id) => seatName(view, id)).join(', ') }),
  };
}
