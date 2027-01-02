import { describe, expect, it } from 'vitest';
import {
  gameRecordSchema,
  gameReplaySchema,
  gameStateSchema,
  hashState,
  projectFor,
  replayTables,
  replayView,
  seasConfig,
} from '../../src/engine';
import { storedReplaySchema } from '../../src/persistence/storage';
import { describeReplay } from '../../src/session';
import { playedGame } from '../kit/replay-kit';

/** A game with the Seas rules is kept, shown again and noted like any other. */
describe('a finished Seas game', () => {
  it.each([2, 3, 4] as const)('of %i players can be stored and watched', (players) => {
    const { replay, record, states } = playedGame({
      players,
      target: 7,
      config: seasConfig('shores', players),
    });
    const stored = gameReplaySchema.parse(JSON.parse(JSON.stringify(replay)));
    const tables = replayTables(stored);
    const last = states.at(-1);
    const end = tables.at(-1);
    if (last === undefined || end === undefined) throw new Error('no game');
    expect(tables).toHaveLength(states.length);
    expect(hashState(replayView(stored, end))).toBe(hashState(replayView(replay, end)));
    expect(end.dyn.pieces).toEqual(projectFor(last, 'public').pieces);
    expect(gameRecordSchema.safeParse(record).error).toBeUndefined();
    expect(record.rules.seas).toEqual({ scenario: 'shores', ships: 15 });
    const card = describeReplay(stored, record);
    expect(storedReplaySchema.safeParse(card).error).toBeUndefined();
    expect(card.picture.sea?.length).toBeGreaterThan(10);
    expect(card.picture.ships?.length).toBeGreaterThan(0);
  });

  it('can be saved and opened again at any moment', () => {
    const { states } = playedGame({ n: 3, target: 7, config: seasConfig('shores', 2) });
    for (const state of states.filter((_, i) => i % 15 === 0)) {
      const again = gameStateSchema.parse(JSON.parse(JSON.stringify(state)));
      expect(hashState(again)).toBe(hashState(state));
    }
  });
});
