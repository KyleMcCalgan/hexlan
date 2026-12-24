import type { GameEvent, GameView } from '../engine';
import type { BotEvent, BotView } from './types';

/** The one way a view reaches an opponent: without the seed (ADR-012). */
export function botViewOf(view: GameView): BotView {
  const out: BotView & { seed?: string } = { ...view };
  delete out.seed;
  return out;
}

/** The same for events: the seed is in `GAME_STARTED`, which `projectEventFor` passes on unchanged. */
export function botEventsOf(events: readonly GameEvent[]): BotEvent[] {
  return events.map((event) =>
    event.type === 'GAME_STARTED'
      ? { type: event.type, version: event.version, order: [...event.order] }
      : event,
  );
}
