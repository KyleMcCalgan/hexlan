import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { startGame } from './support/game';
import { playCard } from './support/home';

/** The splash screen (PF-06, D-088). What the phone itself shows before the page is beyond a browser test. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const splash = (page: Page) => page.getByTestId('splash');

/** How long the splash is on the screen, timed inside the page so that a slow test runner adds nothing. */
async function timeSplash(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let since: number | null = null;
    new MutationObserver(() => {
      const there = document.querySelector('.splash') !== null;
      if (there && since === null) since = performance.now();
      if (!there && since !== null) {
        document.documentElement.dataset.splashMs ??= String(performance.now() - since);
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

async function shownFor(page: Page): Promise<number> {
  await expect(splash(page)).toHaveCount(0, { timeout: 10_000 });
  return Number(await page.locator('html').getAttribute('data-splash-ms'));
}

test('shows on opening, is gone after about 1.5 s and not again after a reload', async ({
  page,
}) => {
  await timeSplash(page);
  await page.goto('./');
  await expect(splash(page)).toBeVisible();
  await expect(splash(page)).toHaveAttribute('aria-hidden', 'true');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`)).toEqual([]);
  const ms = await shownFor(page);
  expect(ms).toBeGreaterThan(1300);
  expect(ms).toBeLessThan(4000);
  await expect(playCard(page)).toBeVisible();

  await page.reload();
  await expect(playCard(page)).toBeVisible();
  await expect(splash(page)).toHaveCount(0);
});

test('a tap skips it and presses nothing under it', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 640 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await timeSplash(page);
  await page.goto('./');
  await expect(splash(page)).toBeVisible();
  const box = await playCard(page).boundingBox();
  if (box === null) throw new Error('no button under the splash');
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  expect(await shownFor(page)).toBeLessThan(1400);
  // Time enough for the menu to have opened, had the card been pressed.
  await page.waitForTimeout(500);
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('play')).toHaveCount(0);
  await context.close();
});

test('a key skips it', async ({ page }) => {
  await timeSplash(page);
  await page.goto('./');
  await expect(splash(page)).toBeVisible();
  await page.keyboard.press('Enter');
  expect(await shownFor(page)).toBeLessThan(1400);
});

test('it stands still with reduced motion', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await timeSplash(page);
  await page.goto('./');
  await expect(splash(page)).toBeVisible();
  expect(await splash(page).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(page.locator('.splash-name')).toHaveCSS('opacity', '1');
  expect(await shownFor(page)).toBeGreaterThan(1300);
  await context.close();
});

test('it gives way at once when a game was left a short while ago', async ({ page }) => {
  await timeSplash(page);
  await page.goto('./');
  await expect(splash(page)).toHaveCount(0, { timeout: 10_000 });
  // A seat in somebody else's game, as a phone writes it when the game starts.
  await page.evaluate(
    () =>
      new Promise<void>((done, failed) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction('rejoin', 'readwrite');
          tx.objectStore('rejoin').put({
            sessionId: 'left-just-now-0123456789',
            seatToken: 'token-0123456789-abcdef',
            seat: 's1',
            hostName: 'Ana',
            savedAt: Date.now() - 60_000,
          });
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => {
            failed(new Error('not stored'));
          };
        };
      }),
  );
  // A new tab is a fresh start: only the game left a short while ago holds the splash back.
  const again = await page.context().newPage();
  await timeSplash(again);
  await again.goto('./');
  await expect(again.getByRole('button', { name: 'Rejoin your game' })).toBeVisible();
  await expect(splash(again)).toHaveCount(0);
  // It may show for the moment the storage takes to open, or not at all.
  const ms = Number((await again.locator('html').getAttribute('data-splash-ms')) ?? '0');
  expect(ms).toBeLessThan(1200);
});

test('it never flashes when the app was put aside in the middle of a game', async ({ browser }) => {
  const { host: ana } = await startGame(browser);
  const again = await ana.context().newPage();
  await timeSplash(again);
  // The page goes as a phone throws one away: hidden first.
  // `close` with this option does not wait for the page to be gone, so wait for that too.
  const gone = ana.waitForEvent('close');
  await ana.close({ runBeforeUnload: true });
  await gone;
  await again.goto('./');
  await expect(playCard(again)).toBeVisible();
  await expect(again.locator('html')).not.toHaveAttribute('data-splash-ms');
  await expect(splash(again)).toHaveCount(0);
  await again.context().close();
});
