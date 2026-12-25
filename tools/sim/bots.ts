import { createBot, type BotPlayer } from '../../src/bot';
import { createRelaxedBot } from '../../src/bot/relaxed';
import { RELAXED_WEIGHTS } from '../../src/bot/relaxed/weights';
import { createSharpBot } from '../../src/bot/sharp';
import { SHARP_WEIGHTS, type Weights } from '../../src/bot/sharp/weights';
import { createSimpleBot } from '../../src/bot/simple';
import type { SeatId } from '../../src/engine';

export const BOT_NAMES = ['simple', 'relaxed', 'sharp', 'variant', 'relaxedVariant'] as const;
export type BotName = (typeof BOT_NAMES)[number];

export type MakeBot = (seat: SeatId, random: () => number) => BotPlayer;

export const BOTS: Record<BotName, MakeBot> = {
  simple: createSimpleBot,
  relaxed: (seat, random) => createBot('relaxed', seat, random),
  sharp: (seat, random) => createBot('sharp', seat, random),
  // Sharp with other weights, for tuning: SIM_W='{"harm":0.8}' against plain sharp.
  variant: (seat, random) => createSharpBot(seat, random, variantWeights()),
  // The same for relaxed.
  relaxedVariant: (seat, random) =>
    createRelaxedBot(seat, random, { ...RELAXED_WEIGHTS, ...envWeights() }),
};

function variantWeights(): Weights {
  return { ...SHARP_WEIGHTS, ...(envWeights() as Partial<Weights>) };
}

function envWeights(): object {
  return JSON.parse(process.env.SIM_W ?? '{}') as object;
}
