import { expect, test } from '@playwright/test';
import { board, pair, placeNext } from './support/two-players';
import { timerOff } from './support/rules';

/**
 * A map from the first line to a game that goes on the next day (D-084): drawn, stored, tried out, played by two, kept
 * by the other player, and resumed. Two contexts on one machine; nothing here says anything about phones (AGENTS.md
 * rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const PORTRAIT = { width: 360, height: 640 };
const LANDSCAPE = { width: 844, height: 390 };
const SHOTS = process.env.FLOW_SHOTS;

test('a drawn map is played, kept by the other player, and resumed', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(180_000);
  const contexts = [
    await browser.newContext({ viewport: PORTRAIT }),
    await browser.newContext({ viewport: PORTRAIT }),
  ];
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  const pages = [host, guest];
  for (const p of pages) p.setDefaultTimeout(20_000);
  const problems: string[] = [];
  for (const p of pages) p.on('pageerror', (e) => problems.push(e.message));
  const turn = async (size: { width: number; height: number }) => {
    for (const p of pages) await p.setViewportSize(size);
  };
  const shot = async (page: typeof host, name: string) => {
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/${name}.png` });
  };

  // Drawn.
  await host.goto('./');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'My maps' }).click();
  await host.getByRole('button', { name: 'Draw a map' }).click();
  await host.getByRole('button', { name: 'Shapes' }).click();
  await host.getByRole('button', { name: 'Two islands' }).click();
  const tiles = Number(/^\d+/.exec(await host.getByTestId('tile-count').innerText())?.[0]);
  expect(tiles).toBeGreaterThan(19);

  // Tried out.
  await host.getByRole('button', { name: 'Preview' }).click();
  const preview = host.getByTestId('preview-dialog');
  await expect(preview.getByTestId('map-preview')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  await host.waitForTimeout(SHOTS === undefined ? 0 : 3000);
  await shot(host, 'preview');
  await preview.getByRole('button', { name: 'Shuffle' }).click();
  await host.waitForTimeout(SHOTS === undefined ? 0 : 1000);
  await shot(host, 'preview-shuffled');
  await preview.getByRole('button', { name: 'Close' }).click();

  // Stored.
  await host.getByRole('button', { name: 'Save', exact: true }).click();
  const save = host.getByTestId('save-dialog');
  await save.getByLabel('Name').fill('Twins');
  await save.getByRole('checkbox', { name: 'islands' }).check();
  await save.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(host.getByTestId('map-list')).toContainText('Twins');
  await host.getByRole('button', { name: 'Back' }).click();

  // Picked, with amounts to go with it.
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await timerOff(host);
  await host.getByTestId('rules-board').click();
  await host.getByRole('radio', { name: 'My map' }).click();
  await host.getByTestId('map-picker').getByRole('button', { name: 'Twins' }).first().click();
  await expect(host.getByTestId('chosen-map')).toHaveText('Twins');
  const dialog = host.getByTestId('rules-dialog');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await host.getByTestId('rules-supplies').click();
  const supplies = host.getByTestId('supplies');
  await supplies.scrollIntoViewIfNeeded();
  await supplies.getByRole('radio', { name: /^Fit/ }).check();
  await supplies.getByRole('button', { name: 'Keep with this map' }).click();
  await expect(supplies.getByRole('button', { name: 'Keep with this map' })).toHaveCount(0);
  await shot(host, 'rules');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await host.getByRole('button', { name: 'Done' }).click();
  await host.getByRole('button', { name: 'Add a player' }).click();
  await guest.goto('./');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await pair(host, guest);
  await expect(guest.getByTestId('lobby-map')).toHaveText('Twins', { timeout: 30_000 });

  // Played.
  for (const p of pages) await p.getByRole('checkbox', { name: 'Ready' }).click();
  await host.getByRole('button', { name: 'Start the game' }).click();
  for (const p of pages) await expect(p.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  await turn(LANDSCAPE);
  for (const p of pages)
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await shot(host, 'game-start');
  for (let n = 0; n < 8; n += 1) await placeNext(pages, n);
  for (const p of pages)
    await expect(p.getByTestId('game')).toHaveAttribute('data-show', 'none', { timeout: 10_000 });
  await shot(guest, 'game');

  // Kept by the other player.
  await guest.getByRole('button', { name: 'Menu' }).click();
  await guest.getByRole('button', { name: 'Save this map' }).click();
  await expect(guest.getByTestId('map-kept')).toHaveText('Saved to My maps');

  // Both apps are closed; the game goes on, and both have the map.
  const before = await board(host);
  await turn(PORTRAIT);
  await host.reload();
  await guest.reload();
  await guest.getByRole('button', { name: 'My maps' }).click();
  await expect(guest.getByTestId('map-list')).toContainText('by Ana');
  await guest.getByRole('button', { name: 'Back' }).click();
  await host.getByTestId('unfinished').getByRole('button', { name: 'Resume' }).click();
  await guest.getByRole('button', { name: 'Rejoin your game' }).click();
  await pair(host, guest);
  await turn(LANDSCAPE);
  for (const p of pages) {
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(p.getByTestId('pause')).toHaveCount(0);
    expect(await board(p)).toEqual(before);
  }
  expect(problems).toEqual([]);
  for (const c of contexts) await c.close();
});
