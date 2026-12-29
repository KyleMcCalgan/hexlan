import { expect, test, type Page } from '@playwright/test';
import { RULES_VERSION, presetConfig, startBadgeLog, startStats } from '../../src/engine';
import { createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { pid } from '../kit/record-kit';
import { playedGame, type PlayedGame } from '../kit/replay-kit';
import { prefer3D } from './support/board';
import { enterName, joinGame } from './support/home';
import { pair } from './support/two-players';

/**
 * A game that is won brings a Starlight badge (D-111): the scene on the winner's screen, the banner on the other, and
 * the badge on the page afterwards. The game is resumed one move before its end; that somebody took an award four
 * times is put into its notes. Two browser contexts, Chromium only: it says nothing about phones (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const [ana, ben] = [pid('a'), pid('b')];

/**
 * To 15 points: a shorter game counts for hardly any badge. The first of these games that ends the right way, and in
 * which nobody has the 10 Knights for another Starlight: Ben's own would keep the banner about Ana's away.
 */
function wonByBuilding(): PlayedGame {
  const config = { ...presetConfig('twoPlayer', 2), turnTimer: false };
  for (let n = 8; n < 30; n += 1) {
    const game = playedGame({ n, config, target: config.victoryTarget });
    const [seat, action] = game.log.moves.at(-1) ?? ['s1', { type: 'END_TURN' }];
    const knights = Object.values(game.states.at(-1)?.seats ?? {}).map((s) => s.playedKnights);
    if (seat === 's0' && action.type === 'BUILD_CITY' && Math.max(...knights) < 10) return game;
  }
  throw new Error('no such game');
}

function saveBeforeTheEnd({ log, states }: PlayedGame) {
  const state = states.at(-2);
  if (state === undefined) throw new Error('no state');
  const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'Ana', config: state.config });
  if (!made.ok) throw new Error('no lobby');
  const { players } = log.setup;
  const badges = structuredClone(startBadgeLog(state));
  if (badges.seats.s0 !== undefined) badges.seats.s0.taken = 4;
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
          name: ['Ana', 'Ben'][i] ?? '',
          colour: players[i]?.colour ?? 'c1',
          state: 'connected',
          playerId: [ana, ben][i],
        })),
      },
      tokens: { s1: 't'.repeat(22) },
      state,
      stats: startStats(state),
      badges,
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

/** Makes the browser this player's, with an unfinished game if there is one. */
async function become(page: Page, playerId: string, name: string, save?: object): Promise<void> {
  await page.goto('./');
  await enterName(page, name);
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    .toContain('app');
  await page.evaluate(
    ({ profile, game }) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction(['profile', 'saves'], 'readwrite');
          tx.objectStore('profile').put(profile);
          if (game !== undefined) tx.objectStore('saves').put(game);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    { profile: { key: 'me', playerId, name, colour: null }, game: save },
  );
  await page.reload();
}

test('a Starlight badge has its scene here and a banner there', async ({ browser }, info) => {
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

  await become(host, ana, 'Ana', saveBeforeTheEnd(game));
  await become(guest, ben, 'Ben');
  await host.getByRole('button', { name: 'Resume' }).click();
  await expect(host.getByRole('heading', { name: 'Call Ben back' })).toBeVisible();
  await joinGame(guest, 'Ben');
  await pair(host, guest);
  for (const p of [host, guest])
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });

  await host.locator(`.target[data-id="${last.vertex}"]`).click({ force: true });
  await host.waitForTimeout(500);
  await host.getByRole('button', { name: /^(Build|Place) (a|the) / }).click();

  // The other phone hears about it and gets no scene of its own.
  await expect(guest.getByTestId('badge-news')).toContainText('Ana earned Starlight: Mine Now', {
    timeout: 15_000,
  });
  await expect(guest.getByTestId('starlight')).toHaveCount(0);

  // The first tap goes to the end of the scene, the second out of it, back to the winner screen.
  const scene = host.getByTestId('starlight');
  await expect(scene).toBeVisible({ timeout: 15_000 });
  await expect(scene).toContainText('Mine Now');
  await host.keyboard.press('Escape');
  await expect(scene).toBeVisible();
  await host.keyboard.press('Escape');
  await expect(scene).toHaveCount(0);
  await expect(host.getByTestId('end')).toBeVisible();
  await expect(host.getByTestId('earned')).toContainText('Mine Now');

  // Counted again from what is stored.
  await host.reload();
  await host.getByTestId('badges-button').click();
  await expect(host.getByTestId('badge-mine-now')).toHaveAccessibleName('Mine Now, Starlight');
  await expect(host.getByTestId('badge-hotspot-hero')).toHaveAccessibleName('Hotspot Hero, Timber');
  expect(problems).toEqual([]);
  for (const c of contexts) await c.close();
});
