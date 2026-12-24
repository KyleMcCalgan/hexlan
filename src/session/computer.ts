import { presetConfig, type GameConfig } from '../engine';

/**
 * The rules of a game against the computer: those for two (D-080), but trading only with the bank and no turn timer
 * (docs/06-application-features/playing-against-the-computer.md).
 */
export function computerGameConfig(): GameConfig {
  return { ...presetConfig('twoPlayer', 2), tradeMode: 'bankOnly', turnTimer: false };
}
