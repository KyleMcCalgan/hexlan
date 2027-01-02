// Public surface of the computer opponent (ADR-012). Only `app` loads it, with import(); session takes its types.
import type { SeatId } from '../engine';
import { createRelaxedBot } from './relaxed';
import { createSeasBot } from './seas';
import { createSharpBot } from './sharp';
import type { BotLevel, BotPlayer, BotView, Random } from './types';

export { botEventsOf, botViewOf } from './sight';
export type { BotEvent, BotLevel, BotModule, BotPlayer, BotView, Random } from './types';

/**
 * The rules of the game are only known from the first view, so the player is made then. With the Seas rules there is
 * one player for every level (src/bot/seas).
 */
export function createBot(level: BotLevel, seat: SeatId, random: Random): BotPlayer {
  let player: BotPlayer | null = null;
  const of = (view: BotView): BotPlayer => {
    if (player !== null) return player;
    if (view.config.seas !== undefined) player = createSeasBot(seat, random);
    else if (level === 'sharp') player = createSharpBot(seat, random);
    else player = createRelaxedBot(seat, random);
    return player;
  };
  return {
    notice: (events, view) => {
      of(view).notice(events, view);
    },
    decide: (view) => of(view).decide(view),
  };
}
