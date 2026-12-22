import type { GameHints, GameView, SeatId } from '@/engine';
import { t } from '@/i18n';
import { seatName } from './format';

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
