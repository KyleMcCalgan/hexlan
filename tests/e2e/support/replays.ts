import { expect, type Page } from '@playwright/test';
import type { StoredReplay, StoredReplayData } from '../../../src/persistence';
import { storedGame, type PlayedGame } from '../../kit/replay-kit';
import { prefer3D } from './board';
import { enterName } from './home';

/**
 * Opens the app with these replays in its database. They are put there directly; that a game which is really played
 * ends up there is tested with two players.
 */
export async function openWithReplays(
  page: Page,
  games: readonly { game: PlayedGame; over?: Partial<StoredReplay> }[],
  /** As on a new phone the board is flat; the specs that watch have chosen 3D (see board.ts). */
  { flatBoard = false } = {},
): Promise<void> {
  if (!flatBoard) await prefer3D(page);
  await page.goto('./');
  await enterName(page, 'Ana');
  const stored = games.map(({ game, over }) => storedGame(game, over));
  // The app makes the database when it opens; only then can something be put into it.
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await indexedDB.databases()).find((d) => d.name === 'app')?.version ?? 0,
      ),
    )
    .toBeGreaterThanOrEqual(3);
  await page.evaluate(
    (entries: { head: StoredReplay; data: StoredReplayData }[]) =>
      new Promise<void>((done, failed) => {
        const open = indexedDB.open('app');
        open.onerror = () => {
          failed(new Error('no database'));
        };
        open.onsuccess = () => {
          const tx = open.result.transaction(['replays', 'replayData'], 'readwrite');
          for (const { head, data } of entries) {
            tx.objectStore('replays').put(head);
            tx.objectStore('replayData').put(data);
          }
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => {
            failed(new Error('not stored'));
          };
        };
      }),
    stored,
  );
  await page.reload();
}
