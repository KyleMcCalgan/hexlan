import { createGame, seasConfig, type GameConfig, type GameState } from '../../../src/engine';
import { factsOf, legalRoadEdges, legalSettlementVertices } from '../../../src/engine/placement';
import { legalShipEdges, shipTargets } from '../../../src/engine/seas/ships';

/** Games of Seas against the computer, each at a moment worth testing. Used by the unit tests as well. */

const CONFIG: GameConfig = {
  ...seasConfig('shores', 2),
  seatOrderMode: 'lobby',
  tradeMode: 'bankOnly',
  turnTimer: false,
};

const fresh = (seed: string): GameState =>
  createGame(CONFIG, seed, [
    { id: 's0', name: 'Ana', colour: 'c1' },
    { id: 's1', name: 'Simple', colour: 'c2' },
  ]);

/**
 * The player's turn after the rolls: two settlements for each, the player's first at the coast with two ships in a
 * line, and cards of every kind in the hand.
 */
export function sailingGame(change: (s: GameState) => void = () => undefined): GameState {
  for (let n = 1; n < 60; n += 1) {
    const s = structuredClone(fresh(`seas-e2e-${n}`));
    Object.assign(s.turn, {
      phase: 'MAIN',
      diceRolled: true,
      turnNumber: 5,
      activeSeat: 's0',
      setupStep: null,
      lastRoll: [3, 5],
    });
    const settle = (seat: 's0' | 's1', coast: boolean) => {
      const at = legalSettlementVertices(factsOf(s), seat, true).find((v) => {
        if (!coast) return true;
        s.pieces.buildings[v] = { seat, kind: 'settlement' };
        const ships = legalShipEdges(factsOf(s), seat, v).length;
        Reflect.deleteProperty(s.pieces.buildings, v);
        return ships > 1;
      });
      if (at === undefined) throw new Error('no place');
      s.pieces.buildings[at] = { seat, kind: 'settlement' };
      const left = s.seats[seat]?.remaining;
      if (left !== undefined) left.settlements -= 1;
      return at;
    };
    const home = settle('s0', true);
    settle('s1', false);
    settle('s0', false);
    settle('s1', false);
    const ships: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      const edge = legalShipEdges(factsOf(s), 's0', i === 0 ? home : null).find(
        (e) => i === 0 || !legalShipEdges(factsOf(s), 's0', home).includes(e),
      );
      if (edge === undefined) break;
      (s.pieces.ships ??= {})[edge] = 's0';
      ships.push(edge);
    }
    const last = ships[1];
    if (last === undefined || shipTargets(factsOf(s), 's0', last).length < 2) continue;
    if (legalRoadEdges(factsOf(s), 's0').length === 0) continue;
    const me = s.seats.s0;
    const bot = s.seats.s1;
    if (me === undefined || bot === undefined) continue;
    me.remaining.ships = (me.remaining.ships ?? 0) - ships.length;
    for (const seat of [me, bot])
      for (const r of ['brick', 'lumber', 'wool', 'grain', 'ore'] as const) {
        const count = seat === me ? 2 : 1;
        seat.hand[r] += count;
        s.bank[r] -= count;
      }
    change(s);
    return s;
  }
  throw new Error('no such game');
}

/** The very start: the first settlement of the opening. */
export const openingGame = (): GameState => structuredClone(fresh('seas-e2e-opening'));

const ask = (s: GameState, questions: NonNullable<GameState['turn']['flow']>[number]) => {
  s.turn.phase = 'DECIDE';
  s.turn.flow = [questions, { do: 'phase', phase: 'MAIN' }];
};

/** Somebody has found gold: two cards to choose. */
export const askGold = (s: GameState, seat: 's0' | 's1' = 's0') => {
  ask(s, { do: 'ask', since: 1, questions: [{ kind: 'gold', seat, count: 2 }] });
};

/** The player has to place a neutral road. */
export const askNeutral = (s: GameState) => {
  ask(s, { do: 'ask', since: 1, questions: [{ kind: 'neutral', seat: 's0', piece: 'road' }] });
};
