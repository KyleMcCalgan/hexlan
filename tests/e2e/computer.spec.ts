import { expect, test, type Page } from '@playwright/test';

/**
 * A game against the computer through the development build's rough way in (BOT-M5). Build v3 of the e2e setup is that
 * build; its `?steady-opponent` draws fixed numbers and does not wait.
 */
const server = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;
test.beforeEach(async ({ request }) => {
  await request.get(`${server}/__switch/v3`);
});
test.afterEach(async ({ request }) => {
  await request.get(`${server}/__switch/v1`);
});

const pieces = (page: Page) =>
  page
    .getByTestId('board')
    .evaluate((el) => Number(el.dataset.roads) + Number(el.dataset.settlements));

/** One of the player's two pieces of an opening round: a tap on a spot, then the callout. */
async function place(page: Page): Promise<void> {
  const spots = page.locator('[data-testid="target-vertex"], [data-testid="target-edge"]');
  await expect(spots.first()).toBeAttached({ timeout: 20_000 });
  await spots.first().click({ force: true });
  await page
    .getByTestId('callout')
    .getByRole('button', { name: /^Place / })
    .click();
}

test('a game against the computer is played, left and resumed', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 640, height: 360 });
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('./?steady-opponent');
  await page.getByRole('button', { name: 'Dev: play Relaxed' }).click();
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  // Four pieces each, whoever goes first.
  for (let i = 0; i < 4; i += 1) await place(page);
  await expect.poll(() => pieces(page), { timeout: 20_000 }).toBe(8);

  const roll = page.getByRole('button', { name: 'Roll dice' });
  await expect(roll).toBeVisible({ timeout: 20_000 });

  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(() => pieces(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(8);
  // Nobody is called back, and the game goes on.
  await expect(roll).toBeVisible({ timeout: 20_000 });
  expect(problems).toEqual([]);
});
