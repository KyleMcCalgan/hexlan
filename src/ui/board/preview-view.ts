import type { Fog, GameView, MapShape } from '@/engine';
import { centredShape, createGame, mapIssues, presetConfig, projectFor } from '@/session';

/** Only the land and the harbours count for a preview; these fields a map must have. */
const NOTE = { id: 'preview000000000000000', name: 'preview', author: '', tags: [] };

/** The board a game with this seed draws on this shape, with nobody on it and under its fog: on the tiles the shape
 * names, else everywhere. Null while the shape cannot be played. */
export function previewView(
  shape: MapShape,
  seed: string,
  fog: Fog | null = null,
): GameView | null {
  if (mapIssues(shape).length > 0) return null;
  const standard = presetConfig('standard', 2);
  const { fogged, ...land } = centredShape(shape);
  const own = fog !== null && fogged !== undefined;
  const map = { ...NOTE, ...land, ...(own ? { fog, fogged } : {}) };
  const config = {
    ...standard,
    board: {
      ...standard.board,
      layout: 'custom' as const,
      map,
      ...(fog === null || own ? {} : { fog }),
    },
  };
  const players = [
    { id: 's0' as const, name: '', colour: 'c1' as const },
    { id: 's1' as const, name: '', colour: 'c2' as const },
  ];
  return projectFor(createGame(config, seed, players), 'public');
}
