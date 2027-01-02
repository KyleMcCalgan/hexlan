import { expect, test, type Page } from '@playwright/test';
import {
  LANDSCAPE,
  PORTRAIT,
  SMALL,
  TICK,
  axeProblems,
  layoutProblems,
  pieceCount,
  placeOne,
  startGame,
  turnIsMine,
} from './support/game';
import { enterName, hostGame, mapsCard } from './support/home';

/** Land in fog (D-129) and the robber in somebody's hand (D-130). */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SHOTS = process.env.FOG_SHOTS;
async function shot(page: Page, name: string, sizes = [PORTRAIT, LANDSCAPE]): Promise<void> {
  if (SHOTS === undefined) return;
  const before = page.viewportSize();
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SHOTS}/${name}-${size.width}x${size.height}.png` });
  }
  if (before !== null) await page.setViewportSize(before);
}
/** The middle of a tile on the screen of the map editor. */
async function tileAt(page: Page, q: number, r: number) {
  const view = (await page.getByTestId('map-grid').getAttribute('data-view')) ?? '';
  const [x = 0, y = 0, scale = 1] = view.split(' ').map(Number);
  return { x: 40 * Math.sqrt(3) * (q + r / 2) * scale + x, y: 60 * r * scale + y };
}
const PHONES = [{ width: 360, height: 640 }, SMALL, LANDSCAPE, { width: 1280, height: 800 }];

test('fog is drawn on single tiles, looked under, stored and played; the rules can hide the rest', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await enterName(page, 'Ana');
  await mapsCard(page).click();
  await page.getByRole('button', { name: 'Draw a map' }).click();
  await expect(page.locator('[data-testid="map-grid"] svg')).toBeVisible();
  for (const size of PHONES) {
    await page.setViewportSize(size);
    await expect(page.getByRole('button', { name: 'Fog', exact: true })).toBeInViewport({
      ratio: 1,
    });
    expect(await axeProblems(page)).toEqual([]);
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Standard', exact: true }).click();
  await page.getByRole('button', { name: 'Fog', exact: true }).click();
  const fogged = page.getByTestId('fogged-land');
  await expect(fogged).toHaveAttribute('data-count', '0');
  await page.waitForTimeout(300); // the bar below has changed, and the map makes room for it
  const from = await tileAt(page, -2, 0);
  const to = await tileAt(page, 2, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  await expect(fogged).toHaveAttribute('data-count', '5');
  // A tap on fog clears it, and undo brings it back.
  await page.mouse.click(to.x, to.y);
  await expect(fogged).toHaveAttribute('data-count', '4');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(fogged).toHaveAttribute('data-count', '5');
  const hides = page.getByRole('group', { name: 'Hidden:' });
  await shot(page, 'editor-tiles-only', PHONES.slice(0, 1));
  await hides.getByRole('button', { name: 'Numbers' }).click();
  for (const name of ['Tiles', 'Numbers'])
    await expect(hides.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  for (const size of PHONES) {
    await page.setViewportSize(size);
    expect(await axeProblems(page)).toEqual([]);
    expect(await layoutProblems(page)).toEqual([]);
    const tooLong = await page
      .locator('.ed-tool')
      .evaluateAll((all) =>
        all.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent),
      );
    expect(tooLong).toEqual([]);
  }
  await shot(page, 'editor', PHONES);
  await page.setViewportSize({ width: 360, height: 640 });

  await page.getByRole('button', { name: 'Preview' }).click();
  const preview = page.getByTestId('preview-dialog');
  await expect(preview.getByTestId('map-preview')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  await shot(page, 'editor-preview', PHONES);
  await preview.getByRole('button', { name: 'Look below' }).click();
  await shot(page, 'editor-preview-below', PHONES.slice(0, 1));
  await expect(preview.getByRole('button', { name: 'Under fog' })).toBeVisible();
  await preview.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const save = page.getByTestId('save-dialog');
  await save.getByLabel('Name').fill('Misty');
  await save.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('map-list')).toContainText('Misty');
  await page.getByRole('button', { name: 'Back' }).click();

  await hostGame(page);
  await page.getByRole('button', { name: 'Rules and options' }).click();
  await page.getByTestId('rules-board').click();
  await page.getByRole('radio', { name: 'My map' }).click();
  await page.getByTestId('map-picker').getByRole('button', { name: 'Misty' }).first().click();
  const dialog = page.getByTestId('rules-dialog');
  await expect(dialog.getByTestId('map-fog')).toContainText('5 tiles in fog');
  const all = dialog.getByRole('switch', { name: 'Hidden tiles' });
  await expect(all).not.toBeChecked();
  await expect(dialog.getByRole('switch', { name: 'Hidden numbers' })).not.toBeChecked();
  await shot(page, 'rules', PHONES);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByTestId('rules-board')).toContainText('Misty, 5 tiles in fog');
  await page.getByTestId('rules-board').click();
  await all.check();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByTestId('rules-board')).toContainText('Misty, hidden tiles');
});

const robberOn = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-robber]');
    return { held: el?.dataset.held ?? '', hex: el?.dataset.robber ?? '' };
  });

for (const flat of [true, false])
  test(`${flat ? 'flat' : '3D'}: tiles come out of the fog for both, and a robber in the hand is seen by both`, async ({
    browser,
  }) => {
    test.slow(); // plays turns until somebody rolls a seven
    const { host, guest, close } = await startGame(browser, {
      size: SMALL,
      fog: true,
      flatBoard: flat,
      fixedHand: 12,
      robberAnywhere: true,
    });
    const pages = [host, guest];
    const name = flat ? 'flat' : '3d';
    const hidden = (page: Page) =>
      flat
        ? page.locator('image[href*="fog-"]:not(.fog-lift image)').count()
        : page.getByTestId('board').evaluate((el) => Number(el.dataset.fog));
    for (const p of pages) await expect.poll(() => hidden(p)).toBe(18);
    await shot(guest, `${name}-1-start`);
    for (let i = 0; i < 8; i += 1) {
      if (i === 0 && SHOTS !== undefined)
        void (async () => {
          for (let k = 0; k < 14; k += 1)
            await guest.screenshot({ path: `${SHOTS}/${name}-2-lifting-${String(k)}.png` });
        })();
      await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
      for (const p of pages)
        await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
    }
    await expect.poll(() => hidden(host)).toBeLessThan(15);
    await expect.poll(() => hidden(guest)).toBe(await hidden(host));
    await shot(guest, `${name}-3-opened`);

    let me = host;
    for (let turn = 0; turn < 60; turn += 1) {
      await expect
        .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()))
        .toBe(1);
      me = (await turnIsMine(host).count()) > 0 ? host : guest;
      await turnIsMine(me).click();
      const roll = me.getByTestId('last-roll');
      await expect(roll).toBeAttached();
      if ((await roll.textContent())?.endsWith('= 7') === true) break;
      await me.getByRole('button', { name: 'End turn' }).click();
    }
    const other = me === host ? guest : host;
    for (const p of pages) {
      const panel = p.getByTestId('discard');
      await p.waitForTimeout(1500);
      while ((await panel.count()) > 0) {
        const more = panel.locator('.pick-tile:not([aria-disabled])');
        if ((await more.count()) > 0) await more.first().click();
        else {
          await panel.getByRole('button', { name: 'Confirm' }).click();
          await expect(panel).toHaveCount(0);
        }
      }
    }
    const tiles = me.getByTestId('target-hex');
    await expect(tiles).toHaveCount(18, { timeout: 15_000 });
    const before = (await robberOn(other)).hex;
    // Only the 3D board names the tile of a target; the flat one draws the robber on it.
    const chosen = async (nth: number) =>
      flat ? (await robberOn(me)).hex : ((await tiles.nth(nth).getAttribute('data-id')) ?? '');
    let id = '';
    for (const nth of [2, 9]) {
      await tiles.nth(nth).click({ force: true });
      await expect(tiles.nth(nth)).toHaveAttribute('data-chosen', 'true');
      id = await chosen(nth);
      expect(id).not.toBe('');
      if (flat) await expect.poll(() => robberOn(other)).toEqual({ held: 'true', hex: id });
      else await expect.poll(async () => (await robberOn(other)).held).toBe(id);
      await shot(other, `${name}-4-held-${String(nth)}`);
      expect(await layoutProblems(other)).toEqual([]);
    }
    await me.getByTestId('callout').getByRole('button', { name: TICK }).click();
    await expect.poll(async () => (await robberOn(other)).hex, { timeout: 10_000 }).toBe(id);
    expect(id).not.toBe(before);
    if (flat) await expect.poll(async () => (await robberOn(other)).held).toBe('false');
    for (const p of pages)
      await expect
        .poll(() => p.evaluate(() => Reflect.get(window, 'soundNames') as string[]))
        .toContain('thud');
    await close();
  });
