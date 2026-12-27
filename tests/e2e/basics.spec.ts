import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** What every page has to do, checked on the first screens a player sees. */
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

async function openHome(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

async function openVersion(page: Page): Promise<void> {
  await openHome(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'About and versions' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

const SCREENS = [
  ['home', openHome],
  ['version screen', openVersion],
] as const;

test('loads the bundled fonts without any network request outside the origin', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (
      new URL(r.url()).origin !== `http://localhost:${process.env.E2E_PORT ?? '4173'}` &&
      !r.url().startsWith('data:')
    )
      foreign.push(r.url());
  });
  await openVersion(page);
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

for (const [name, open] of SCREENS) {
  test(`has no accessibility violations on the ${name}`, async ({ page }) => {
    await open(page);
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.help} (${String(v.nodes.length)} nodes)`),
    ).toEqual([]);
  });

  test(`every button on the ${name} is at least 44 x 44 px (REQ-UI-03)`, async ({ page }) => {
    await open(page);
    const small = await page.locator('button:visible, summary:visible').evaluateAll((nodes) =>
      nodes
        .map((n) => ({ text: n.textContent.trim(), box: n.getBoundingClientRect() }))
        .filter((b) => b.box.width < 43.5 || b.box.height < 43.5)
        .map(
          (b) =>
            `${b.text}: ${String(Math.round(b.box.width))}x${String(Math.round(b.box.height))}`,
        ),
    );
    expect(small).toEqual([]);
  });

  test(`the ${name} fits a 360 x 640 phone without horizontal scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
