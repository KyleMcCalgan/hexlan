// Public surface of the computer opponent (ADR-012). Only `app` loads it, with import(); session takes its types.
import type { SeatId } from '../engine';
import { createRelaxedBot } from './relaxed';
import { createSharpBot } from './sharp';
import type { BotLevel, BotPlayer, Random } from './types';

export { botEventsOf, botViewOf } from './sight';
export type { BotEvent, BotLevel, BotModule, BotPlayer, BotView, Random } from './types';

export function createBot(level: BotLevel, seat: SeatId, random: Random): BotPlayer {
  return level === 'sharp' ? createSharpBot(seat, random) : createRelaxedBot(seat, random);
}
