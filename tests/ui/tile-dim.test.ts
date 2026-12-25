import { describe, expect, it } from 'vitest';
import { payingTiles } from '../../src/ui/game/TileDim';

describe('the dark layer over the board', () => {
  it('is cut out for the tiles that pay out and for no other look', () => {
    expect(
      payingTiles([
        { id: 'h0,0', look: 'gain' },
        { id: 'h1,0', look: 'robber' },
        { id: 'h0,1', look: 'gain' },
      ]),
    ).toEqual(['h0,0', 'h0,1']);
    for (const look of ['info', 'choice', 'chosen', 'robber'] as const)
      expect(payingTiles([{ id: 'h0,0', look }])).toEqual([]);
  });
});
