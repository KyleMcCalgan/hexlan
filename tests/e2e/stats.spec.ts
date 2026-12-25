import { expect, test, type Page } from '@playwright/test';
import {
  axeProblems,
  handleSeven,
  pieceCount,
  placeOne,
  startGame,
  turnIsMine,
} from './support/game';

/** The statistics during the game (D-110): opened from the menu, the same on both phones. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SHOTS = process.env.STATS_SHOTS;
const SIZES = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
  { width: 844, height: 390 },
  { width: 640, height: 360 },
];

/** Pictures at the four sizes, when somebody asks for them. */
async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS === undefined) return;
  const before = page.viewportSize();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(700);
    await page.screenshot({
      path: `${SHOTS}/stats-${name}-${String(size.width)}x${String(size.height)}.png`,
    });
  }
  if (before !== null) await page.setViewportSize(before);
}

/** How far the open window would scroll, down and across. */
const overflow = (page: Page) =>
  page
    .locator('dialog .dialog-body')
    .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);

async function openStats(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByTestId('menu').getByRole('button', { name: 'Statistics', exact: true }).click();
  return page.getByTestId('stats');
}

/** Notes what the page says about the number of rolls for as long as the dice are still moving. */
const watchCount = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = [];
    Reflect.set(window, 'whileRolling', seen);
    window.setInterval(() => {
      if (document.querySelector('.roll-result:not(.roll-leaving)') === null) return;
      seen.push(document.querySelector('[data-testid="stats-count"]')?.textContent ?? '');
    }, 30);
  });

const numbers = (page: Page) =>
  page.getByTestId('stats').evaluate((el) => ({
    rolls: [...el.querySelectorAll('.dice-count')].map((x) => x.textContent),
    players: [...el.querySelectorAll('td[data-seat]')]
      .map((td) => {
        const row = td.closest('tr')?.getAttribute('data-testid') ?? '';
        return `${row} ${td.getAttribute('data-seat') ?? ''} ${td.textContent}`;
      })
      .sort(),
  }));

test('the statistics are in the menu, wait for the dice and agree on both phones', async ({
  browser,
}) => {
  test.setTimeout(SHOTS === undefined ? 180_000 : 480_000);
  const { host, guest, close } = await startGame(browser);
  const problems: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => problems.push(e.message));

  await openStats(host);
  await expect(host.getByTestId('stats-empty')).toBeVisible();
  await shot(host, 'empty');
  await host.getByTestId('menu').waitFor({ state: 'hidden' });
  await host.getByRole('button', { name: 'Close', exact: true }).click();

  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne([host, guest], i), { timeout: 15_000 }).toBe(true);
    for (const p of [host, guest])
      await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }

  const ROLLS = SHOTS === undefined ? 4 : 14;
  for (let i = 0; i < ROLLS; i += 1) {
    await expect
      .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()), {
        timeout: 20_000,
      })
      .toBe(1);
    const roller = (await turnIsMine(host).count()) > 0 ? host : guest;
    const other = roller === host ? guest : host;
    // On the last two turns, one for each phone, the other player reads along while the dice are moving.
    const reading = i >= ROLLS - 2;
    if (reading) {
      await openStats(other);
      await expect(other.getByTestId('stats-count')).toHaveText(`${String(i)} rolls`);
      await watchCount(other);
    }
    await turnIsMine(roller).click();
    // A 7 may ask for discards first, which this test does not play: hands are still small.
    await handleSeven(roller);
    if (reading) {
      await expect(other.getByTestId('stats-count')).toHaveText(`${String(i + 1)} rolls`);
      const seen = await other.evaluate(() => Reflect.get(window, 'whileRolling') as string[]);
      expect(seen.length).toBeGreaterThan(0);
      expect([...new Set(seen)]).toEqual([`${String(i)} rolls`]);
      await other.getByRole('button', { name: 'Close', exact: true }).click();
    }
    await roller.getByRole('button', { name: 'End turn' }).click();
  }

  await openStats(host);
  await openStats(guest);
  await expect(guest.getByTestId('stats-count')).toHaveText(`${String(ROLLS)} rolls`);
  await expect
    .poll(async () => JSON.stringify(await numbers(guest)))
    .toBe(JSON.stringify(await numbers(host)));
  // Each phone has its own player in the first column.
  await expect(host.getByTestId('stats-table').locator('thead th').nth(1)).toContainText('Ana');
  await expect(guest.getByTestId('stats-table').locator('thead th').nth(1)).toContainText('Ben');
  await shot(host, 'page');
  expect(await axeProblems(host)).toEqual([]);
  for (const size of SIZES) {
    await host.setViewportSize(size);
    // The page may scroll down on a small phone, never sideways.
    await expect.poll(async () => (await overflow(host))[1]).toBe(0);
  }
  await host.getByRole('button', { name: 'Close', exact: true }).click();
  await host.getByRole('button', { name: 'Menu' }).click();
  await shot(host, 'menu');
  for (const size of SIZES) {
    await host.setViewportSize(size);
    await expect.poll(() => overflow(host)).toEqual([0, 0]);
  }
  expect(problems).toEqual([]);
  await close();
});
