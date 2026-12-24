// Public surface of the computer opponent (ADR-012). Only `app` loads it, with import(); session takes its types.
import type { SeatId } from '../engine';
import { createSimpleBot } from './simple';
import type { BotLevel, BotPlayer, Random } from './types';

export { botEventsOf, botViewOf } from './sight';
export type { BotEvent, BotLevel, BotModule, BotPlayer, BotView, Random } from './types';

export function createBot(_level: BotLevel, seat: SeatId, random: Random): BotPlayer {
  // Until BOT-M3 (sharp) and BOT-M4 (relaxed) replace it, both levels are the simple player.
  return createSimpleBot(seat, random);
}
