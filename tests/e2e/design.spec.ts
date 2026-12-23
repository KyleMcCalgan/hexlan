import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

async function openDesign(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Design preview' }).click();
  await expect(page.getByRole('heading', { name: 'Design preview', level: 1 })).toBeVisible();
}

test('draws the sample island: 19 tiles, 18 number tokens, terrain patterns that exist', async ({
  page,
}) => {
  await openDesign(page);
  const board = page.getByTestId('board-preview');
  await expect(board.locator('polygon')).toHaveCount(19);
  await expect(board.locator('[data-testid^="token-"]')).toHaveCount(18);
  const fills = await board
    .locator('polygon')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('fill') ?? ''));
  for (const fill of new Set(fills)) {
    const id = /url\(#(.+)\)/.exec(fill)?.[1] ?? '';
    expect(await page.locator(`#${id}`).count(), fill).toBe(1);
  }
});

test('offers the board as a text list (accessibility)', async ({ page }) => {
  await openDesign(page);
  await page.getByText('Show the board as a list').click();
  await expect(page.getByTestId('board-list').locator('li')).toHaveCount(5);
});

test('loads the bundled fonts without any network request outside the origin', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (
      new URL(r.url()).origin !== `http://localhost:${process.env.E2E_PORT ?? '4173'}` &&
      !r.url().startsWith('data:')
    )
      foreign.push(r.url());
  });
  await openDesign(page);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      display: document.fonts.check('16px "Bagel Fat One"'),
      body: document.fonts.check('16px Nunito'),
    };
  });
  expect(loaded).toEqual({ display: true, body: true });
  expect(foreign).toEqual([]);
});

for (const [name, open] of [
  ['home', async (page: Page) => page.goto('./')],
  [
    'version screen',
    async (page: Page) => {
      await page.goto('./');
      await page.getByRole('button', { name: 'Menu' }).click();
      await page.getByRole('button', { name: 'About and versions' }).click();
    },
  ],
  ['design preview', openDesign],
] as const) {
  test(`has no accessibility violations on the ${name}`, async ({ page }) => {
    await open(page);
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.help} (${String(v.nodes.length)} nodes)`),
    ).toEqual([]);
  });
}

test('every button is at least 44 x 44 px (REQ-UI-03)', async ({ page }) => {
  await openDesign(page);
  const small = await page.locator('button, summary').evaluateAll((nodes) =>
    nodes
      .map((n) => ({ text: n.textContent.trim(), box: n.getBoundingClientRect() }))
      .filter((b) => b.box.width < 43.5 || b.box.height < 43.5)
      .map(
        (b) => `${b.text}: ${String(Math.round(b.box.width))}x${String(Math.round(b.box.height))}`,
      ),
  );
  expect(small).toEqual([]);
});

test('fits a 360 x 640 phone without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openDesign(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a disabled button explains why when tapped', async ({ page }) => {
  await openDesign(page);
  // Playwright treats aria-disabled as not clickable; a real tap works, so force it.
  await page.getByRole('button', { name: 'Unavailable' }).click({ force: true });
  await expect(page.getByText('Roll the dice first.')).toBeVisible();
});

test('the stepper steps once per tap and repeats while held', async ({ page }) => {
  await openDesign(page);
  const group = page.getByRole('group', { name: 'Lumber to trade' });
  const value = group.locator('output');
  await expect(value).toHaveText('2');
  await group.getByRole('button', { name: 'Increase' }).click();
  await expect(value).toHaveText('3');
  const plus = group.getByRole('button', { name: 'Increase' });
  const box = await plus.boundingBox();
  if (box === null) throw new Error('no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  const held = Number(await value.textContent());
  expect(held).toBeGreaterThan(4);
  expect(held).toBeLessThanOrEqual(9);
});
