import { expect, test, type Page } from '@playwright/test';
import { RULES_VERSION, presetConfig, startBadgeLog, startStats } from '../../src/engine';
import { createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { playedGame, type PlayedGame } from '../kit/replay-kit';
import { pid } from '../kit/record-kit';
import { prefer3D } from './support/board';
import { SMALL, axeProblems, layoutProblems, placeOne, startGame } from './support/game';
import { enterName, joinGame, openPlay } from './support/home';
import { pair } from './support/two-players';

/** Emotes (D-117) between two pages. Chromium only: it says nothing about phones (AGENTS.md rule 2). */
const UPRIGHT = { width: 360, height: 640 };
const button = (page: Page) => page.getByRole('button', { name: 'Emotes' });
const panel = (page: Page) => page.getByTestId('emote-panel');
const pops = (page: Page) => page.getByTestId('emote');
const heard = (page: Page) =>
  page.evaluate(() =>
    (Reflect.get(window, 'soundNames') as string[]).filter((name) => name.startsWith('emote-')),
  );

async function sendOne(page: Page, name: string): Promise<void> {
  await button(page).click();
  await panel(page).getByRole('button', { name }).click();
}
/** Until the button can be used again. */
const rested = (page: Page) =>
  expect(button(page)).not.toHaveAttribute('aria-disabled', 'true', { timeout: 8_000 });

test('an emote goes to the others with its sound, one every five seconds, and can be turned off', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, guest, close } = await startGame(browser, { size: UPRIGHT, flatBoard: true });
  const errors: string[] = [];
  for (const p of [host, guest])
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
  for (const p of [host, guest]) p.on('pageerror', (e) => errors.push(e.message));

  // Also during the opening, and whoever's turn it is.
  await sendOne(host, 'No Deal');
  await expect(panel(host)).toHaveCount(0);
  await expect(pops(guest)).toHaveAttribute('data-emote', 'goat');
  await expect(pops(guest)).toContainText('Ana');
  await expect(guest.getByTestId('emote-said')).toHaveText('Ana: No Deal');
  await expect(pops(host)).toContainText('You');
  await expect.poll(() => heard(host)).toEqual(['emote-goat']);
  await expect.poll(() => heard(guest)).toEqual(['emote-goat']);

  // The button waits. The board underneath can be used all the while.
  await expect(button(host)).toHaveAttribute('aria-disabled', 'true');
  await expect(host.getByTestId('emote-wait')).toBeVisible();
  await button(host).click({ force: true });
  await expect(panel(host)).toHaveCount(0);
  expect(await placeOne([host, guest], 0)).toBe(true);
  for (const p of [host, guest]) await expect(pops(p)).toHaveCount(0, { timeout: 5_000 });
  await rested(host);

  // Without a finished game there is no badge to send yet.
  await button(guest).click();
  await panel(guest).getByRole('button', { name: 'Badges' }).click();
  await expect(panel(guest)).toContainText('No badges yet');
  await panel(guest).getByRole('button', { name: 'Back to the emotes' }).click();
  // Esc and a tap beside it close the panel and send nothing.
  await guest.keyboard.press('Escape');
  await expect(panel(guest)).toHaveCount(0);
  await button(guest).click();
  await guest.mouse.click(180, 150);
  await expect(panel(guest)).toHaveCount(0);
  await expect(pops(guest)).toHaveCount(0);

  // The host mutes Ben: only on this phone, and nobody is told.
  await host.locator('[data-seat-pill]').click();
  const ben = host.getByRole('switch', { name: "Ben's emotes" });
  await expect(ben).toHaveAttribute('aria-checked', 'true');
  await ben.click();
  await expect(ben).toHaveAttribute('aria-checked', 'false');
  await host.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await sendOne(guest, 'Bravo');
  await expect(pops(guest)).toHaveCount(1);
  await host.waitForTimeout(700);
  await expect(pops(host)).toHaveCount(0);
  expect(await heard(host)).toEqual(['emote-goat']);
  await rested(guest);

  // All of them off: no button, no picture, no sound, and the phone remembers it.
  await guest.getByRole('button', { name: 'Menu' }).click();
  await guest.getByRole('switch', { name: 'Emotes' }).click();
  await guest.getByRole('button', { name: 'Resume' }).click();
  await expect(button(guest)).toHaveCount(0);
  const before = await heard(guest);
  await sendOne(host, 'Sorry!');
  await expect(pops(host)).toHaveCount(1);
  await guest.waitForTimeout(700);
  await expect(pops(guest)).toHaveCount(0);
  expect(await heard(guest)).toEqual(before);
  expect(await guest.evaluate(() => localStorage.getItem('hexlan.emotes'))).toBe('off');
  expect(errors).toEqual([]);
  await close();
});

test('the button, the panel and the switches fit both ways round', async ({ browser }) => {
  test.setTimeout(120_000);
  const { host, close } = await startGame(browser, { size: UPRIGHT, flatBoard: true });
  for (const size of [UPRIGHT, SMALL]) {
    await host.setViewportSize(size);
    await expect(button(host)).toBeInViewport({ ratio: 1 });
    const box = await button(host).boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(48);
    await expect.poll(() => layoutProblems(host)).toEqual([]);
    await button(host).click();
    await expect(panel(host)).toBeInViewport({ ratio: 1 });
    await expect(panel(host).getByRole('button')).toHaveCount(8);
    // It comes up in a moment; half faded in, its colours would not count.
    await host.waitForTimeout(300);
    expect(await axeProblems(host)).toEqual([]);
    await host.keyboard.press('Escape');

    await host.getByRole('button', { name: 'Menu' }).click();
    const menu = host.getByTestId('menu');
    await expect(menu.getByRole('switch', { name: 'Emotes' })).toBeInViewport({ ratio: 1 });
    const label = menu.getByText('Emotes', { exact: true });
    expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(
      await menu.locator('.dialog-body').evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBe(0);
    await host.getByRole('button', { name: 'Resume' }).click();
  }
  await close();
});

test('with reduced motion an emote stands still', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser, { size: UPRIGHT, flatBoard: true });
  await guest.emulateMedia({ reducedMotion: 'reduce' });
  await sendOne(host, 'Any Day Now');
  await expect(pops(guest)).toHaveCount(1);
  const moving = await pops(guest).evaluate((el) =>
    el
      .getAnimations({ subtree: true })
      .map((a) => (a instanceof CSSAnimation ? a.animationName : 'other')),
  );
  expect(moving).toEqual(['emote-fade']);
  await close();
});

/** A game that Ana wins with her next move, without the Knights for a Starlight, which would take the screen. */
function almostWon(): PlayedGame {
  const config = { ...presetConfig('twoPlayer', 2), turnTimer: false };
  for (let n = 8; n < 30; n += 1) {
    const game = playedGame({ n, config, target: config.victoryTarget });
    const [seat, action] = game.log.moves.at(-1) ?? ['s1', { type: 'END_TURN' }];
    const knights = game.states.at(-1)?.seats.s0?.playedKnights ?? 0;
    if (seat === 's0' && action.type === 'BUILD_CITY' && knights < 10) return game;
  }
  throw new Error('no such game');
}

function saveOf({ log, states }: PlayedGame) {
  const state = states.at(-2);
  if (state === undefined) throw new Error('no state');
  const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'Ana', config: state.config });
  if (!made.ok) throw new Error('no lobby');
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
          colour: log.setup.players[i]?.colour ?? 'c1',
          state: 'connected',
          playerId: [pid('a'), pid('b')][i],
        })),
      },
      tokens: { s1: 't'.repeat(22) },
      state,
      stats: startStats(state),
      badges: startBadgeLog(state),
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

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

test('on the winner screen emotes and earned badges show above the window', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(90_000);
  const game = almostWon();
  const last = game.log.moves.at(-1)?.[1];
  if (last === undefined || !('vertex' in last)) throw new Error('no place');
  const contexts = [
    await browser.newContext({ viewport: UPRIGHT }),
    await browser.newContext({ viewport: SMALL }),
  ];
  // Only the 3D board says which spot is which.
  for (const c of contexts) await prefer3D(c);
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  const problems: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => problems.push(e.message));
  await become(host, pid('a'), 'Ana', saveOf(game));
  await become(guest, pid('b'), 'Ben');
  await host.getByRole('button', { name: 'Resume' }).click();
  // Nothing while the game waits for somebody.
  await expect(host.getByRole('heading', { name: 'Call Ben back' })).toBeVisible();
  await joinGame(guest, 'Ben');
  await pair(host, guest);
  await expect(button(guest)).toBeVisible();
  await expect(host.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  await host.locator(`.target[data-id="${last.vertex}"]`).click({ force: true });
  await host.getByRole('button', { name: /^(Build|Place) (a|the) / }).click();
  for (const p of [host, guest]) {
    await expect(p.getByTestId('end')).toBeVisible({ timeout: 20_000 });
    await expect(button(p)).toBeInViewport({ ratio: 1 });
  }

  await sendOne(guest, 'Bravo');
  await expect(pops(host)).toHaveAttribute('data-emote', 'crab');
  // On top of the winner's window, not under it.
  expect(await pops(host).evaluate((el) => el.matches(':popover-open'))).toBe(true);

  // Ana has just earned her first badges and shows one of them.
  await button(host).click();
  await panel(host).getByRole('button', { name: 'Badges' }).click();
  await expect(panel(host)).toContainText(/\d+ of 28/);
  await panel(host).locator('.emote-many button').first().click();
  const fromAna = guest.locator('.emote-pop[data-seat="s0"]');
  await expect(fromAna).toContainText('Ana');
  await expect(fromAna.locator('.emote-what')).not.toBeEmpty();
  await expect(host.getByTestId('end')).toBeVisible();
  if (process.env.SHOTS !== undefined) {
    await guest.waitForTimeout(500);
    for (const [name, p] of [
      ['upright', host],
      ['sideways', guest],
    ] as const)
      await p.screenshot({ path: `${process.env.SHOTS}/won-${name}.png` });
    await rested(guest);
    await sendOne(guest, 'Sorry!');
    await host.waitForTimeout(900);
    await host.screenshot({ path: `${process.env.SHOTS}/won-upright-other.png` });
    await button(host).click();
    await host.waitForTimeout(400);
    await host.screenshot({ path: `${process.env.SHOTS}/won-upright-panel.png` });
  }
  expect(problems).toEqual([]);
  for (const c of contexts) await c.close();
});

test('against the computer there are none', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(60_000);
  await page.goto('./');
  await enterName(page, 'Ana');
  await openPlay(page);
  const play = page.getByTestId('play');
  await play.getByRole('button', { name: /^Against the computer/ }).click();
  await play.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  await expect(button(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('switch')).toHaveCount(0);
});
