import { describe, expect, it } from 'vitest';
import { applyAction, getLegalActions } from '../../src/engine';
import { edit } from '../../src/engine/testing/kit';
import { harbourLine, sailing, settle } from '../../src/engine/testing/seas-kit';
import { forcedAction } from '../../src/session/turn-clock';
import { defined } from '../../src/engine/util';

describe('time is up with the Seas rules', () => {
  it('lays a ship with a card for free roads when there is no road to lay', () => {
    const sea = sailing();
    const start = defined(harbourLine(sea, 2).corners[0]);
    const state = edit(settle(sea, 's0', start), (d) => {
      d.turn.freeRoadsLeft = 1;
      defined(d.seats.s0).remaining.roads = 0;
    });
    expect(getLegalActions(state, 's0').roadEdges).toEqual([]);
    const forced = defined(forcedAction(state, () => 0) ?? undefined);
    expect(forced.action.type).toBe('BUILD_SHIP');
    expect(applyAction(state, forced.action, forced.seat).ok).toBe(true);
  });
});
