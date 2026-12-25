import {
  applyConfigPatch,
  presetConfig,
  type ConfigResult,
  type GameConfig,
  type GameConfigPatch,
  type SeatId,
  type SecretId,
} from '../engine';
import type { BotLevel } from '../bot';
import type { LobbyState } from '../protocol';

/**
 * A game against the computer (docs/06-application-features/playing-against-the-computer.md): what is fixed about it,
 * for the parts of the app that need it without loading the opponent.
 */

/**
 * The player id of each opponent. Records and saved games name the opponent by it, so it never changes once released.
 * A phone that joins with one of these is a guest.
 */
export const COMPUTER_PLAYERS: Readonly<Record<BotLevel, SecretId>> = {
  relaxed: 'computer-relaxed-00001',
  sharp: 'computer-sharp-0000001',
};

/** The colour each would like (D-105): clear of the four ready ones and of every tile, so that its roads stand out. */
export const COMPUTER_PAINT: Readonly<Record<BotLevel, string>> = {
  relaxed: '#16d0c8',
  sharp: '#932dd5',
};

/** The seat token of the computer's seat. Nobody uses it; a saved game needs one. */
export const COMPUTER_TOKEN: SecretId = 'computer-seat-token-00';

/** Which opponent a player id is; null for a person. */
export function computerLevel(playerId: SecretId | undefined | null): BotLevel | null {
  const levels = Object.keys(COMPUTER_PLAYERS) as BotLevel[];
  return levels.find((level) => COMPUTER_PLAYERS[level] === playerId) ?? null;
}

/** The computer's seat of a lobby; null when only people play. */
export function computerSeat(lobby: LobbyState): { seat: SeatId; level: BotLevel } | null {
  for (const s of lobby.seats) {
    const level = s.isBot === true ? computerLevel(s.playerId) : null;
    if (level !== null) return { seat: s.seat, level };
  }
  return null;
}

/** The rules for two (D-080), but trading only with the bank and no turn timer. */
export function computerGameConfig(): GameConfig {
  return { ...presetConfig('twoPlayer', 2), tradeMode: 'bankOnly', turnTimer: false };
}

/** The wanted changes on top of `base`. Refused is what a computer game does not offer. */
export function computerRules(
  wanted: GameConfigPatch,
  base: GameConfig = computerGameConfig(),
): ConfigResult {
  const merged = applyConfigPatch(base, wanted);
  if (!merged.ok) return merged;
  const { playerCount, tradeMode, turnTimer } = merged.config;
  const issues = [
    ...(playerCount === 2 ? [] : ['playerCount']),
    ...(tradeMode === 'bankOnly' ? [] : ['tradeMode']),
    ...(turnTimer ? ['turnTimer'] : []),
  ].map((path) => ({ path, message: 'not offered against the computer' }));
  return issues.length === 0 ? merged : { ok: false, issues };
}

export type Pace = 'normal' | 'fast';
