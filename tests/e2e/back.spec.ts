import { expect, test, type Page } from '@playwright/test';
import { hostGame, joinGame, playCard } from './support/home';
import { placeOne, startGame } from './support/game';

/** The phone's back button does what the control on the screen does (D-103). */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

test('back while showing the code to the host cancels, without a dead end', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('no pages');
  await host.goto('./');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  const box = guest.getByTestId('offer-input');
  if (!(await box.isVisible())) await guest.getByText('Use text instead').click();
  await box.fill(offer);
  await expect(guest.getByRole('heading', { name: '2. Show this to the host' })).toBeVisible();
  // A code that fills the screen is closed first.
  await guest.locator('.qr-tap').click();
  await expect(guest.getByTestId('qr-big')).toBeVisible();
  await guest.goBack();
  await expect(guest.getByTestId('qr-big')).toHaveCount(0);
  await guest.goBack();
  await expect(playCard(guest)).toContainText('With others or against the computer');
  // And the host's code is put away in the same manner, back in the lobby.
  await host.goBack();
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  for (const c of contexts) await c.close();
});

test('back in a game opens and closes the menu and never loses the game', async ({ browser }) => {
  test.setTimeout(120_000);
  const { host, guest, close } = await startGame(browser);
  const board = host.getByTestId('board');
  const menu = host.getByTestId('menu');
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: 'Flat board' }).click();
  await expect(board).toHaveAttribute('data-renderer', 'flat');
  // Marks this very drawing of the board: a game that was built again would have a new one.
  await board.evaluate((el) => {
    el.setAttribute('data-kept', 'yes');
  });
  for (let i = 0; i < 4; i += 1) {
    await host.goBack();
    await expect(menu).toBeVisible();
    await host.goBack();
    await expect(menu).toHaveCount(0);
  }
  // The options of this game are read over the game, which stays as it was.
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: 'Game options' }).click();
  await expect(host.getByTestId('rules')).toBeVisible();
  await host.goBack();
  await expect(board).toHaveAttribute('data-renderer', 'flat');
  await expect(board).toHaveAttribute('data-kept', 'yes');
  await expect(menu).toHaveCount(0);

  // A chosen spot is given up before the menu opens.
  await expect.poll(() => placeOne([host, guest], 0), { timeout: 15_000 }).toBe(true);
  // Whoever placed the settlement goes on with a road, as soon as the host has answered.
  const edges = (p: Page) => p.getByTestId('target-edge').count();
  await expect
    .poll(async () => (await edges(host)) + (await edges(guest)), { timeout: 15_000 })
    .toBeGreaterThan(0);
  const page = (await edges(guest)) > 0 ? guest : host;
  await page.getByTestId('target-edge').first().click({ force: true });
  await expect(page.getByTestId('callout')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('callout')).toHaveCount(0);
  await expect(page.getByTestId('menu')).toHaveCount(0);
  await expect(page.getByTestId('game')).toBeVisible();
  await close();
});
