import { expect, type Page } from '@playwright/test';
import { RULES_VERSION, startStats, type GameState } from '../../../src/engine';
import { addBot, createLobby } from '../../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../../src/session/saved-game';
import { COMPUTER_PAINT, COMPUTER_PLAYERS, COMPUTER_TOKEN } from '../../../src/session/computer';
import { putStored } from './computer';

export const SEAS_GAME = 's'.repeat(22);

/** As the app would have saved it against the computer. */
function saved(state: GameState, playerId: string) {
  const made = createLobby({
    sessionId: 't'.repeat(22),
    hostName: 'Ana',
    hostPlayerId: playerId,
    config: state.config,
  });
  if (!made.ok) throw new Error('no lobby');
  const seated = addBot(made.host, 's0', {
    name: 'Simple',
    playerId: COMPUTER_PLAYERS.relaxed,
    seatToken: COMPUTER_TOKEN,
    paint: COMPUTER_PAINT.relaxed,
  });
  if (!seated.ok) throw new Error('no seat');
  const { lobby, tokens } = seated.host;
  return packSave(
    {
      formatVersion: SAVE_FORMAT_VERSION,
      rulesVersion: RULES_VERSION,
      appVersion: 'test',
      gameId: SEAS_GAME,
      lobby: {
        ...lobby,
        status: 'started',
        seats: lobby.seats.map((s, i) => ({ ...s, colour: i === 0 ? 'c1' : 'c2' })),
      },
      tokens,
      state,
      stats: startStats(state),
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

/** Saves the game for the player of this phone and goes on with it. */
export async function playSeas(page: Page, state: GameState): Promise<void> {
  const stored = () =>
    page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const db = indexedDB.open('app');
          db.onsuccess = () => {
            const get = db.result.transaction('profile').objectStore('profile').get('me');
            get.onsuccess = () => {
              db.result.close();
              resolve((get.result as { playerId?: string } | undefined)?.playerId ?? '');
            };
          };
        }),
    );
  await expect.poll(stored).not.toBe('');
  await putStored(page, 'saves', saved(state, await stored()));
  await page.reload();
  await page
    .getByRole('button', { name: /^(Continue|Resume)/ })
    .first()
    .click();
  await expect(page.getByTestId('game')).toBeVisible({ timeout: 20_000 });
}
