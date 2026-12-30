import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  enterName,
  expectName,
  hostGame,
  joinGame,
  mapsCard,
  nameField,
  openPlay,
  playCard,
  replaysCard,
} from './support/home';

/** The home screen (D-100): three cards to swipe between, and what must stay in reach round them. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SHOTS = process.env.HOME_SHOTS;
const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

async function open(page: Page, size = { width: 390, height: 844 }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto('./');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

/** How far a card is from the middle of the row, in pixels. */
const offCentre = (page: Page, scene: string) =>
  page.getByTestId(`home-${scene}`).evaluate((card) => {
    const row = card.closest('ul');
    if (row === null) return Infinity;
    const [a, b] = [card.getBoundingClientRect(), row.getBoundingClientRect()];
    return Math.abs(a.left + a.width / 2 - b.left - b.width / 2);
  });
const expectInMiddle = (page: Page, scene: string) =>
  expect.poll(() => offCentre(page, scene)).toBeLessThan(3);
const dot = (page: Page, name: string) => page.getByRole('button', { name: `Show ${name}` });

/** A seat in somebody else's game, as a phone writes it when the game starts. */
async function leaveSeat(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done, failed) => {
        const db = indexedDB.open('app');
        db.onsuccess = () => {
          const tx = db.result.transaction('rejoin', 'readwrite');
          tx.objectStore('rejoin').put({
            sessionId: 'left-just-now-0123456789',
            seatToken: 'token-0123456789-abcdef',
            seat: 's1',
            hostName: 'Benjamin',
            savedAt: Date.now() - 60_000,
          });
          tx.oncomplete = () => {
            db.result.close();
            done();
          };
          tx.onerror = () => {
            failed(new Error('not stored'));
          };
        };
      }),
  );
}

async function look(page: Page, name: string): Promise<void> {
  for (const size of SIZES) {
    const where = `${name} ${JSON.stringify(size)}`;
    await page.setViewportSize(size);
    await page.waitForTimeout(200);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`),
      where,
    ).toEqual([]);
    const wrong = await page.evaluate(() => {
      const root = document.documentElement;
      const found: string[] = [];
      if (root.scrollWidth > innerWidth) found.push('scrolls sideways');
      if (root.scrollHeight > innerHeight)
        found.push(`scrolls down by ${String(root.scrollHeight - innerHeight)}`);
      for (const el of document.querySelectorAll('button, input')) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && (box.width < 43.5 || box.height < 43.5))
          found.push(`small: ${el.getAttribute('aria-label') ?? el.textContent}`);
      }
      return found;
    });
    expect(wrong, where).toEqual([]);
    if (SHOTS !== undefined)
      await page.screenshot({
        path: `${SHOTS}/${name}-${String(size.width)}x${String(size.height)}.png`,
      });
  }
}

test('fits every screen without scrolling and has no accessibility violations', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page);
  await look(page, 'new');
  await openPlay(page);
  await look(page, 'play-new');
  await nameField(page).fill('Wilhelmina Longname');
  await look(page, 'play');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Leaderboard' })).toBeVisible();
  await look(page, 'home');
  await leaveSeat(page);
  await page.reload();
  await expect(page.getByTestId('unfinished')).toBeVisible();
  await look(page, 'unfinished');
});

test('a finger swipes from card to card, one at a time', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'only Chromium can be told to swipe');
  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();
  await open(page);
  await expectInMiddle(page, 'play');
  const cdp = await context.newCDPSession(page);
  const swipe = async (distance: number) => {
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: 420 }],
      });
    const from = 195 - distance / 2;
    await touch('touchStart', from);
    for (let n = 1; n <= 8; n += 1) await touch('touchMove', from + (distance * n) / 8);
    await touch('touchEnd');
  };
  await swipe(-180);
  await expectInMiddle(page, 'maps');
  await expect(dot(page, 'Maps')).toHaveAttribute('aria-current', 'true');
  await swipe(-180);
  await expectInMiddle(page, 'replays');
  await swipe(180);
  await expectInMiddle(page, 'maps');
  // Swiping opens nothing; a tap does.
  await expect(playCard(page)).toBeAttached();
  await mapsCard(page).tap();
  await expect(page.getByRole('heading', { name: 'My maps' })).toBeVisible();
  await context.close();
});

test('dots, arrows and a tap on the edge of the next card work with a mouse', async ({ page }) => {
  await open(page);
  await dot(page, 'Replays').click();
  await expectInMiddle(page, 'replays');
  await page.getByRole('button', { name: 'Previous card' }).click();
  await expectInMiddle(page, 'maps');
  await page.getByRole('button', { name: 'Next card' }).click();
  await expectInMiddle(page, 'replays');
  await expect(page.getByRole('button', { name: 'Next card' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  // The edge of the card before peeps in at the left.
  await page.mouse.click(8, 400);
  await expectInMiddle(page, 'maps');
  await expect(playCard(page)).toBeAttached();
});

test('works with the keyboard alone', async ({ page }) => {
  await open(page);
  await playCard(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(mapsCard(page)).toBeFocused();
  await expectInMiddle(page, 'maps');
  await page.keyboard.press('ArrowRight');
  await expect(replaysCard(page)).toBeFocused();
  await expectInMiddle(page, 'replays');
  await page.keyboard.press('ArrowRight');
  await expect(replaysCard(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expectInMiddle(page, 'play');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('play')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('play')).toHaveCount(0);
  await expect(playCard(page)).toBeFocused();
});

test('each card leads to its own place', async ({ page }) => {
  await open(page);
  await expect(mapsCard(page)).toContainText('Draw an island of your own');
  await mapsCard(page).click();
  await expect(page.getByRole('heading', { name: 'My maps' })).toBeVisible();
  await page.goBack();
  await replaysCard(page).click();
  await expect(page.getByTestId('no-replays')).toBeVisible();
  // Back on the card it was opened from, until the app is opened anew.
  await page.goBack();
  await expectInMiddle(page, 'replays');
  await expect(dot(page, 'Replays')).toHaveAttribute('aria-current', 'true');
  await page.reload();
  await expectInMiddle(page, 'play');
  await joinGame(page, 'Ana');
  await expect(page.getByRole('heading', { name: 'Join a game' })).toBeVisible();
});

test('a name is asked for once, where it is needed', async ({ page }) => {
  await open(page);
  await openPlay(page);
  await expect(nameField(page)).toBeFocused();
  // Playwright treats aria-disabled as not clickable; a real tap works, so force it.
  const menu = page.getByTestId('play');
  await menu.getByRole('button', { name: 'Host a game' }).click({ force: true });
  await expect(page.getByRole('alert')).toHaveText('Enter a name first.');
  await expect(nameField(page)).toBeFocused();
  await nameField(page).fill('   ');
  await expect(menu.getByRole('button', { name: 'Join a game' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await enterName(page, 'Ana');
  await page.reload();
  await expectName(page, 'Ana');
  // Now the keyboard of the phone stays away.
  await openPlay(page);
  await expect(nameField(page)).not.toBeFocused();
  await page.keyboard.press('Escape');

  await hostGame(page);
  await expect(page.getByTestId('seat-s0')).toContainText('Ana');
  // Nobody has joined, so going back closes the lobby without a question.
  await page.goBack();
  await expect(playCard(page)).toContainText('With others or against the computer');
});

test('the pictures are there without internet', async ({ page, context }) => {
  await open(page);
  await expect(page.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
  await context.setOffline(true);
  await page.reload();
  const pictures = page.locator('.home-scene img');
  await expect(pictures).toHaveCount(4);
  await expect
    .poll(() =>
      pictures.evaluateAll((all) => all.map((el) => (el as HTMLImageElement).naturalWidth)),
    )
    .toEqual([840, 840, 340, 840]);
});

test('an unfinished game has the only gold button and is one tap away', async ({ page }) => {
  await open(page);
  await enterName(page, 'Ana');
  await leaveSeat(page);
  await page.reload();
  const game = page.getByTestId('unfinished');
  await expect(game).toContainText('Your game with Benjamin');
  await openPlay(page);
  await expect(page.locator('main .btn-primary')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await game.getByRole('button', { name: 'Throw away' }).click();
  await expect(game).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await game.getByRole('button', { name: 'Rejoin your game' }).click();
  await expect(page.getByRole('heading', { name: 'Rejoin your game' })).toBeVisible();
});

test('stands still with reduced motion, and turns at once', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page);
  const moving = () =>
    page.locator('main').evaluate((el) => el.getAnimations({ subtree: true }).length);
  expect(await moving()).toBe(0);
  await dot(page, 'Replays').click();
  expect(await offCentre(page, 'replays')).toBeLessThan(3);
  expect(await moving()).toBe(0);
  await context.close();
});

test('the name of a card fills it, also where buttons start with other rules', async ({ page }) => {
  await open(page);
  // Safari before iOS 18 has this in its own style sheet (PF-30). `theme` is the first layer, so everything beats it.
  await page.evaluate(() => {
    const old = new CSSStyleSheet();
    old.replaceSync('@layer theme { button { align-items: flex-start } }');
    document.adoptedStyleSheets = [old];
  });
  for (const card of [playCard(page), mapsCard(page), replaysCard(page)]) {
    const [inner, plate] = await card.evaluate((el) => [
      el.clientWidth,
      el.querySelector<HTMLElement>('.home-plate')?.offsetWidth ?? 0,
    ]);
    expect(plate).toBe(inner);
  }
});
