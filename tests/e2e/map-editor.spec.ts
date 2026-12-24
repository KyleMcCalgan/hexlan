import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { StoredMap } from '../../src/persistence';
import { enterName } from './support/home';

/** Drawing the shape of a map (D-084), with the mouse, two fingers and the keyboard. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SHOTS = process.env.EDITOR_SHOTS;
const SIZES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

/** Straight to the editor, as the browser's back button would bring it back. */
async function openEditor(page: Page, size = SIZES[2]) {
  if (size !== undefined) await page.setViewportSize(size);
  await page.goto('./');
  await enterName(page, 'Ana');
  await goTo(page, 'map-editor');
  await expect(page.getByTestId('map-editor')).toBeVisible();
  // The map is drawn once the screen has been measured.
  await expect(page.locator('[data-testid="map-grid"] svg')).toBeVisible();
}
const goTo = (page: Page, screen: string) =>
  page.evaluate((name) => {
    dispatchEvent(new PopStateEvent('popstate', { state: { screen: name } }));
  }, screen);

const grid = (page: Page) => page.getByTestId('map-grid');
const count = (page: Page) => page.getByTestId('tile-count');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** Where a hex is on the screen. */
async function at(page: Page, q: number, r: number) {
  const [x = 0, y = 0, scale = 1] = ((await grid(page).getAttribute('data-view')) ?? '')
    .split(' ')
    .map(Number);
  return { x: 40 * Math.sqrt(3) * (q + r / 2) * scale + x, y: 60 * r * scale + y };
}
async function drag(page: Page, ...hexes: [number, number][]) {
  for (const [i, [q, r]] of hexes.entries()) {
    const p = await at(page, q, r);
    await page.mouse.move(p.x, p.y);
    if (i === 0) await page.mouse.down();
  }
  await page.mouse.up();
}

async function problems(page: Page): Promise<string[]> {
  const out = (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`,
  );
  const more = await page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
    const boxes = [...document.querySelectorAll('main button, main label.tile, .ed-count')]
      .filter((el) => document.querySelector('dialog[open]')?.contains(el) ?? true)
      .map((el) => ({ el, box: el.getBoundingClientRect() }));
    for (const { el, box } of boxes) {
      const name = el.getAttribute('aria-label') ?? el.textContent;
      if (!el.matches('.ed-count') && (box.height < 43.9 || box.width < 43.9))
        found.push(`small target: ${name}`);
      if (box.left < 0 || box.right > innerWidth) found.push(`off the screen: ${name}`);
      for (const other of boxes) {
        if (other.el === el || document.querySelector('dialog[open]') !== null) continue;
        const o = other.box;
        if (box.left < o.right && o.left < box.right && box.top < o.bottom && o.top < box.bottom)
          found.push(`overlap: ${name} and ${other.el.textContent}`);
      }
    }
    return found;
  });
  return [...out, ...more];
}

const storedMaps = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<StoredMap[]>((done) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const ask = open.result.transaction('maps').objectStore('maps').getAll();
          ask.onsuccess = () => {
            open.result.close();
            done(ask.result as StoredMap[]);
          };
        };
      }),
  );

test('draws, undoes, adds harbours and stores the map', async ({ page }) => {
  await openEditor(page);
  await expect(count(page)).toContainText('0/60');
  // An unavailable button says why.
  await page.getByRole('button', { name: 'Save' }).click({ force: true });
  await expect(page.getByTestId('editor-message')).toContainText('at least 10 tiles');

  await drag(page, [-3, 0], [3, 0]);
  await expect(count(page)).toContainText('7/60');
  await drag(page, [-2, -1], [3, -1]);
  await expect(count(page)).toContainText('13/60');
  // From land it takes away.
  await drag(page, [3, -1], [3, -1]);
  await expect(count(page)).toContainText('12/60');
  await press(page, 'Undo');
  await expect(count(page)).toContainText('13/60');
  await press(page, 'Redo');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+y');
  await expect(count(page)).toContainText('12/60');

  await press(page, 'Harbours');
  await expect(page.locator('[data-place]').first()).toBeAttached();
  const p = await at(page, 3, 0);
  await page.mouse.click(p.x + 40, p.y);
  await expect(page.locator('[data-port]')).toHaveCount(1);
  await press(page, 'Add some for me');
  expect(await page.locator('[data-port]').count()).toBeGreaterThan(4);

  await press(page, 'Save');
  const dialog = page.getByTestId('save-dialog');
  await expect(dialog.getByLabel('Name')).toHaveValue('My map 1');
  await dialog.getByRole('checkbox', { name: 'big' }).check();
  await dialog.getByLabel('Your own tag').fill('Sunday');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Sunday' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'My maps' })).toBeVisible();
  await expect.poll(async () => (await storedMaps(page)).length).toBe(1);
  const [stored] = await storedMaps(page);
  expect(stored?.map).toMatchObject({ name: 'My map 1', author: 'Ana', tags: ['big', 'Sunday'] });
  expect(stored?.map.tiles).toHaveLength(12);

  // The next one starts empty.
  await goTo(page, 'map-editor');
  await expect(count(page)).toContainText('0/60');
});

test('keeps a drawing that was left without saving', async ({ page }) => {
  await openEditor(page);
  await press(page, 'Shapes');
  await page.getByRole('button', { name: 'Two islands' }).click();
  await expect(count(page)).toContainText('28/60');
  await press(page, 'Back to the maps');
  await expect(page.getByTestId('map-editor')).toHaveCount(0);
  await goTo(page, 'map-editor');
  await expect(count(page)).toContainText('28/60');
  await expect(page.getByTestId('editor-message')).toContainText('still here');
  await press(page, 'Start over');
  await expect(count(page)).toContainText('0/60');
  await press(page, 'Undo');
  await expect(count(page)).toContainText('28/60');
});

test('two fingers move and zoom, and draw nothing', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'real touches come through the DevTools protocol');
  const context = await browser.newContext({ hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await openEditor(page);
  const cdp = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });
  const before = await grid(page).getAttribute('data-view');
  await touch('touchStart', [350, 180]);
  await touch('touchMove', [365, 180]);
  await expect(count(page)).not.toContainText('0/60');
  await touch('touchStart', [365, 180], [450, 180]);
  await touch('touchMove', [330, 200], [500, 200]);
  await touch('touchEnd');
  await expect(count(page)).toContainText('0/60');
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveAttribute('aria-disabled', 'true');
  expect(await grid(page).getAttribute('data-view')).not.toBe(before);

  await touch('touchStart', [300, 180]);
  await touch('touchMove', [450, 180]);
  await touch('touchEnd');
  await expect(count(page)).not.toContainText('0/60');
  const drawn = await count(page).textContent();
  await press(page, 'Move');
  await touch('touchStart', [300, 180]);
  await touch('touchMove', [360, 160]);
  await touch('touchEnd');
  expect(await count(page).textContent()).toBe(drawn);
  await context.close();
});

test('draws with the keyboard alone', async ({ page }) => {
  await openEditor(page);
  await grid(page).focus();
  for (const key of ['Enter', 'ArrowRight', 'Enter', 'ArrowDown', ' '])
    await page.keyboard.press(key);
  await expect(count(page)).toContainText('3/60');
  await expect(page.getByTestId('grid-spoken')).toHaveText(/land$/);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('grid-spoken')).toHaveText(/water$/);
  await press(page, 'Harbours');
  await grid(page).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-port]')).toHaveCount(1);
  await expect(page.getByTestId('grid-spoken')).toHaveText('Harbour');
});

test('fits every screen, with nothing on top of each other', async ({ page }) => {
  test.setTimeout(120_000);
  await openEditor(page, SIZES[0]);
  const look = async (name: string) => {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const label = `${name} ${size.width}x${size.height}`;
      // Buttons and tiles change their colours over a moment.
      await page.waitForTimeout(250);
      if (SHOTS !== undefined)
        await page.screenshot({ path: `${SHOTS}/${name}-${size.width}x${size.height}.png` });
      expect(await problems(page), label).toEqual([]);
    }
  };
  await look('empty');
  await press(page, 'Shapes');
  await look('shapes');
  await page.getByRole('button', { name: 'Lake' }).click();
  await drag(page, [4, -1], [5, -1], [6, -2], [6, -3]);
  await drag(page, [-3, 3], [-3, 3]);
  await drag(page, [-6, 1], [-6, 3]);
  await press(page, 'Show all');
  await look('drawn');
  await press(page, 'Harbours');
  await look('ports');
  await press(page, 'Add some for me');
  await press(page, 'Move');
  await look('move');
  await press(page, 'Preview');
  await expect(page.getByTestId('map-preview')).toHaveAttribute('data-tiles', /\d+/);
  await look('preview');
  const seed = await page.getByTestId('map-preview').getAttribute('data-seed');
  await press(page, 'Shuffle');
  await expect(page.getByTestId('map-preview')).not.toHaveAttribute('data-seed', seed ?? '');
  await press(page, 'Close');
  await press(page, 'Save');
  await look('save');
});
