import { expect, test, type Page } from '@playwright/test';
import { RULES_VERSION, presetConfig, startStats } from '../../src/engine';
import { createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { playedGame, type PlayedGame } from '../kit/replay-kit';
import { prefer3D } from './support/board';
import { pair } from './support/two-players';
import { enterName, joinGame } from './support/home';

/**
 * A game that is resumed one move before its end and then won: the whole replay is on both phones, although only the
 * host knew the moves (PF-07). Two browser contexts paired by pasted text; Chromium only, and nothing here says
 * anything about phones (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

/** A game the host wins by building a city or a settlement. */
function wonByBuilding(): PlayedGame {
  const config = { ...presetConfig('standard', 2), turnTimer: false };
  for (let n = 1; n < 200; n += 1) {
    const game = playedGame({ n, config });
    const [seat, action] = game.log.moves.at(-1) ?? ['s1', { type: 'END_TURN' }];
    if (seat === 's0' && (action.type === 'BUILD_CITY' || action.type === 'BUILD_SETTLEMENT'))
      return game;
  }
  throw new Error('no such game');
}

function saveBeforeTheEnd({ log, states }: PlayedGame) {
  const state = states.at(-2);
  if (state === undefined) throw new Error('no state');
  const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'Ana', config: state.config });
  if (!made.ok) throw new Error('no lobby');
  const { players } = log.setup;
  return packSave(
    {
      formatVersion: SAVE_FORMAT_VERSION,
      rulesVersion: RULES_VERSION,
      appVersion: 'test',
      gameId: 'g'.repeat(22),
      lobby: {
        ...made.host.lobby,
        seats: made.host.lobby.seats.map((s, i) => ({
          ...s,
          name: players[i]?.name ?? '',
          colour: players[i]?.colour ?? 'c1',
          state: 'connected',
        })),
      },
      tokens: { s1: 't'.repeat(22) },
      state,
      stats: startStats(state),
      log: { players, moves: log.moves.slice(0, -1) },
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

async function store(page: Page, value: object): Promise<void> {
  await page.evaluate(
    (what) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(what);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    value,
  );
  await page.reload();
}

test('a resumed game that is won can be watched from its first move on both phones', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(150_000);
  const game = wonByBuilding();
  const last = game.log.moves.at(-1)?.[1];
  if (last === undefined || !('vertex' in last)) throw new Error('no place');
  const viewport = { width: 390, height: 844 };
  const contexts = [await browser.newContext({ viewport }), await browser.newContext({ viewport })];
  for (const c of contexts) await prefer3D(c);
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  const problems: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => problems.push(e.message));

  await host.goto('./');
  await enterName(host, 'Ana');
  await expect
    .poll(() => host.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    .toContain('app');
  await store(host, saveBeforeTheEnd(game));
  await host.getByRole('button', { name: 'Resume' }).click();
  await expect(host.getByRole('heading', { name: 'Call Ben back' })).toBeVisible();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pair(host, guest);
  for (const p of [host, guest])
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });

  await host.locator(`.target[data-id="${last.vertex}"]`).click({ force: true });
  await host.waitForTimeout(500);
  await host.getByRole('button', { name: /^(Build|Place) (a|the) / }).click();

  const total = game.log.moves.length;
  for (const p of [host, guest]) {
    await expect(p.getByTestId('end')).toBeVisible({ timeout: 15_000 });
    // Opened anew, so what is shown comes from the phone's storage.
    await expect
      .poll(() =>
        p.evaluate(
          () =>
            new Promise<number>((done) => {
              const open = indexedDB.open('app');
              open.onsuccess = () => {
                const ask = open.result.transaction('replays').objectStore('replays').count();
                ask.onsuccess = () => {
                  open.result.close();
                  done(ask.result);
                };
              };
            }),
        ),
      )
      .toBe(1);
    await p.reload();
    await p.getByRole('button', { name: /^Replays/ }).click();
    await p.getByRole('button', { name: 'Watch: Ana won' }).click();
    const caption = p.getByTestId('caption');
    await expect(caption).toContainText(`Move 0 of ${total}`);
    await p.getByRole('button', { name: 'One move forward' }).click();
    await expect(caption).toContainText('Opening');
    await p.getByRole('slider').fill(String(total));
    await expect(caption).toContainText('Ana won the game.');
  }
  expect(problems).toEqual([]);
  for (const c of contexts) await c.close();
});
