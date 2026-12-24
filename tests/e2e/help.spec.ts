import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PORTRAIT, pieceCount, placeOne, startGame, turnIsMine } from './support/game';

/** The rulebook (D-099): every chapter on every size of screen, and the way in from a running game. */
const SHOTS = process.env.HELP_SHOTS;
/** Upright, a second tap within this time does nothing. */
const DOUBLE_TAP_MS = 450;
const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];
const CHAPTERS = [
  'quick',
  'goal',
  'island',
  'setup',
  'turn',
  'production',
  'building',
  'road',
  'trade',
  'robber',
  'cards',
  'army',
  'winning',
  'two',
  'options',
  'connect',
  'trouble',
  'hosting',
  'install',
];

test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

/**
 * Opens the page the way the browser's forward button does: the app takes the screen from the history. It does not
 * depend on where the home screen puts its button.
 */
async function openHelp(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByLabel('Your name')).toBeVisible();
  await page.evaluate(() => {
    dispatchEvent(new PopStateEvent('popstate', { state: { screen: 'help' } }));
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Rulebook' })).toBeVisible();
  await expect(page.getByTestId('help-to-quick')).toBeVisible();
}

async function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
    for (const el of document.querySelectorAll('.help button')) {
      const box = el.getBoundingClientRect();
      if (box.height > 0 && (box.height < 43.5 || box.width < 43.5))
        found.push(`small target: ${el.textContent}`);
    }
    for (const el of document.querySelectorAll('.help *')) {
      if (el.closest('.sr-only, svg') !== null || el.clientWidth === 0) continue;
      if (el.scrollWidth > el.clientWidth + 1)
        found.push(`too wide: ${String(el.getAttribute('class'))} ${el.textContent.slice(0, 40)}`);
    }
    // Every picture has loaded.
    for (const img of document.querySelectorAll<HTMLImageElement>('.help img'))
      if (img.complete && img.naturalWidth === 0) found.push(`no picture: ${img.src}`);
    return found;
  });
}

async function axe(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`);
}

for (const size of SIZES)
  test(`every chapter fits ${size.width} x ${size.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(size);
    await openHelp(page);
    const wide = size.width >= 760;
    const toContents = page.getByRole('button', { name: 'Contents', exact: true });
    await expect(toContents).toBeHidden();
    expect(await problems(page)).toEqual([]);
    expect(await axe(page)).toEqual([]);
    if (SHOTS !== undefined)
      await page.screenshot({ path: `${SHOTS}/contents-${size.width}x${size.height}.png` });
    for (const id of CHAPTERS) {
      await page.getByTestId(`help-to-${id}`).click();
      await expect(page.getByTestId('help-chapter')).toHaveAttribute('data-chapter', id);
      await expect(page.getByTestId('help-chapter').locator('h2')).toBeFocused();
      await expect(page.getByTestId('help-chapter').locator('h2')).toBeInViewport({ ratio: 1 });
      expect(await problems(page), id).toEqual([]);
      expect(await axe(page), id).toEqual([]);
      if (SHOTS !== undefined)
        await page.screenshot({
          path: `${SHOTS}/${id}-${size.width}x${size.height}.png`,
          fullPage: true,
        });
      if (wide) await expect(toContents).toBeHidden();
      else await toContents.click();
    }
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByLabel('Your name')).toBeVisible();
  });

test('the rulebook can be read from chapter to chapter with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openHelp(page);
  await page.getByTestId('help-to-quick').focus();
  await page.keyboard.press('Enter');
  const chapter = page.getByTestId('help-chapter');
  await expect(chapter.locator('h2')).toHaveText('Quick rules');
  await page.getByRole('button', { name: 'Next: The goal of the game' }).press('Enter');
  await expect(chapter.locator('h2')).toHaveText('1. The goal of the game');
  await expect(chapter.locator('h2')).toBeFocused();
  await expect(page.getByTestId('help-yours')).toHaveCount(0);
  await page.getByRole('button', { name: 'Contents', exact: true }).press('Enter');
  await expect(page.getByTestId('help-to-quick')).toBeFocused();
});

test('a player looks up a rule in a running game and finds the game as it was', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, guest, close } = await startGame(browser);
  const errors: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => errors.push(e.message));
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne([host, guest], i), { timeout: 15_000 }).toBe(true);
    for (const p of [host, guest])
      await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }

  const roll = (p: Page) => p.getByRole('button', { name: 'Roll dice' });
  await expect.poll(async () => (await roll(host).count()) + (await roll(guest).count())).toBe(1);
  const reader = (await roll(host).count()) > 0 ? host : guest;
  const other = reader === host ? guest : host;
  // The flat board is a choice of this screen alone: it is still there afterwards only if the game was not rebuilt.
  await reader.getByRole('button', { name: 'Menu' }).click();
  if (SHOTS !== undefined) await reader.screenshot({ path: `${SHOTS}/menu-844x390.png` });
  await reader.getByRole('button', { name: 'Flat board' }).click();
  await reader.getByRole('button', { name: 'Menu' }).click();
  await reader.getByRole('button', { name: 'Rulebook' }).click();
  await expect(reader.getByRole('heading', { level: 1, name: 'Rulebook' })).toBeVisible();
  await expect(reader.getByTestId('game')).toBeHidden();
  await expect(reader.getByTestId('help-move')).toHaveText('The game is waiting for you.');
  await reader.getByTestId('help-to-robber').click();
  await expect(reader.getByTestId('help-yours')).toContainText('9 cards are safe on a 7');
  expect(await axe(reader)).toEqual([]);
  if (SHOTS !== undefined) await reader.screenshot({ path: `${SHOTS}/in-game-844x390.png` });

  // The other player is not disturbed: nothing is paused.
  await expect(other.getByTestId('pause')).toHaveCount(0);
  await reader.getByRole('button', { name: 'Back to the game' }).click();
  await expect(reader.getByTestId('game')).toBeVisible();
  await expect(reader.getByTestId('board')).toHaveAttribute('data-renderer', 'flat');
  await expect(reader.getByTestId('menu')).toHaveCount(0);
  await roll(reader).click();
  await expect(other.getByTestId('last-roll')).toBeAttached();

  // Upright: the button is in the same menu, the last chapter opens again, and the browser's back button works too.
  await reader.setViewportSize({ width: 390, height: 844 });
  await other.setViewportSize({ width: 360, height: 640 });
  await other.getByRole('button', { name: 'Menu' }).click();
  if (SHOTS !== undefined) await other.screenshot({ path: `${SHOTS}/menu-360x640.png` });
  await expect(
    other
      .getByRole('button', { name: 'Leave the game' })
      .or(other.getByRole('button', { name: 'Close the game' })),
  ).toBeInViewport({ ratio: 1 });
  await other.getByRole('button', { name: 'Rulebook' }).click();
  await other.getByTestId('help-to-trade').click();
  await other.goBack();
  await expect(other.getByTestId('game')).toBeVisible();

  // Somebody drops out while the other reads: no window opens over the page, but it is there afterwards.
  await other.getByRole('button', { name: 'Menu' }).click();
  await other.getByRole('button', { name: 'Rulebook' }).click();
  await expect(other.getByTestId('help-chapter')).toHaveAttribute('data-chapter', 'trade');
  await reader.close();
  await other.waitForTimeout(1_000);
  await expect(other.locator('dialog')).toHaveCount(0);
  await other.getByRole('button', { name: 'Back to the game' }).click();
  await expect(other.getByRole('dialog')).toBeVisible({ timeout: 40_000 });
  expect(errors).toEqual([]);
  await close();
});

test('a half-made trade, a chosen discard and an open code survive the rulebook', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const { host, guest, close } = await startGame(browser, { size: PORTRAIT, fixedHand: 7 });
  const pages = [host, guest];
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  const read = async (p: Page) => {
    await p.getByRole('button', { name: 'Menu' }).click();
    await p.getByRole('button', { name: 'Rulebook' }).click();
    await expect(p.getByTestId('help-to-quick')).toBeVisible();
    await p.getByRole('button', { name: 'Back to the game' }).click();
    await expect(p.getByTestId('game')).toBeVisible();
  };

  let traded = false;
  let discarded = false;
  for (let turn = 0; turn < 80; turn += 1) {
    await expect
      .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()), {
        timeout: 15_000,
      })
      .toBe(1);
    const me = (await turnIsMine(host).count()) > 0 ? host : guest;
    await me.waitForTimeout(DOUBLE_TAP_MS);
    await turnIsMine(me).click();
    // On a seven the sheet for discarding takes the place of the small dice.
    const panel = me.getByTestId('discard');
    await expect(me.getByTestId('last-roll').or(panel).first()).toBeAttached();
    await expect(me.getByTestId('game')).toHaveAttribute('data-show', 'none', { timeout: 10_000 });
    if ((await panel.count()) > 0) {
      await panel.locator('[data-hand]:not([aria-disabled])').first().click();
      await expect(panel).toContainText('1 of ');
      await read(me);
      await expect(panel).toContainText('1 of ');
      discarded = true;
      break;
    }
    if (!traded) {
      await me.getByRole('button', { name: /^Lumber: \d+\. Trade$/ }).click();
      // A second tap right after the first is taken for a slip.
      await me.waitForTimeout(DOUBLE_TAP_MS);
      await me.getByTestId('get-ore').click();
      await expect(me.getByTestId('get-ore')).toContainText('(now 1)');
      await expect(me.getByTestId('hand-lumber')).toContainText('−1');
      await read(me);
      await expect(me.getByTestId('hand-lumber')).toContainText('−1');
      await expect(me.getByTestId('get-ore')).toContainText('(now 1)');
      await me.getByRole('button', { name: 'Close', exact: true }).click();
      traded = true;
    }
    await me.waitForTimeout(DOUBLE_TAP_MS);
    await me.getByRole('button', { name: 'End turn' }).click();
  }
  expect(discarded).toBe(true);

  // The code that calls a player back covers the menu, but the browser's forward button can still open the rulebook.
  await guest.close();
  await host.getByRole('button', { name: 'Reconnect Ben' }).click({ timeout: 40_000 });
  const sheet = host.getByTestId('pairing-sheet');
  await expect(sheet).toBeVisible();
  const code = await sheet.locator('svg').first().innerHTML();
  await host.evaluate(() => {
    dispatchEvent(new PopStateEvent('popstate', { state: { screen: 'help' } }));
  });
  await expect(sheet).toBeHidden();
  await expect(host.getByRole('heading', { level: 1, name: 'Rulebook' })).toBeInViewport();
  await host.getByRole('button', { name: 'Back to the game' }).click();
  await expect(sheet).toBeVisible();
  expect(await sheet.locator('svg').first().innerHTML()).toBe(code);
  await close();
});
