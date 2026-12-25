// Public surface of the computer opponent (ADR-012). Only `app` loads it, with import(); session takes its types.
import type { SeatId } from '../engine';
import { createSharpBot } from './sharp';
import { createSimpleBot } from './simple';
import type { BotLevel, BotPlayer, Random } from './types';

export { botEventsOf, botViewOf } from './sight';
export type { BotEvent, BotLevel, BotModule, BotPlayer, BotView, Random } from './types';

export function createBot(level: BotLevel, seat: SeatId, random: Random): BotPlayer {
  // Until BOT-M4, the relaxed level is the simple player.
  return level === 'sharp' ? createSharpBot(seat, random) : createSimpleBot(seat, random);
}
