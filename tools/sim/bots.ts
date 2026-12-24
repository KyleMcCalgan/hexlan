import { createBot, type BotPlayer } from '../../src/bot';
import { createSimpleBot } from '../../src/bot/simple';
import type { SeatId } from '../../src/engine';

export const BOT_NAMES = ['simple', 'relaxed', 'sharp'] as const;
export type BotName = (typeof BOT_NAMES)[number];

export type MakeBot = (seat: SeatId, random: () => number) => BotPlayer;

export const BOTS: Record<BotName, MakeBot> = {
  simple: createSimpleBot,
  relaxed: (seat, random) => createBot('relaxed', seat, random),
  sharp: (seat, random) => createBot('sharp', seat, random),
};
