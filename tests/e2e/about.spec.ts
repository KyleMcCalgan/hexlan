import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { playCard } from './support/home';

/** About and versions (D-114): release notes for players, and the numbers for support folded away. */
const SHOTS = process.env.ABOUT_SHOTS;
const SERVER = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;
const SIZES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 1280, height: 800 },
];

test.beforeEach(async ({ request }) => {
  await request.get(`${SERVER}/__switch/v1`);
});

async function openAbout(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'About and versions' }).click();
  await expect(page.getByRole('heading', { level: 2, name: "What's new" })).toBeVisible();
}

const stops = (page: Page) => page.locator('[data-testid^="release-"]');
const heads = (page: Page) => stops(page).getByRole('button');

async function problems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
    for (const el of document.querySelectorAll('main button, main summary')) {
      const box = el.getBoundingClientRect();
      if (box.height < 43.5 || box.width < 43.5) found.push(`small target: ${el.textContent}`);
    }
    for (const el of document.querySelectorAll('.about *')) {
      if (el.closest('svg, .about-logo') !== null || el.clientWidth === 0) continue;
      if (el.scrollWidth > el.clientWidth + 1)
        found.push(`too wide: ${String(el.getAttribute('class'))} ${el.textContent.slice(0, 40)}`);
    }
    return found;
  });
}

async function axe(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`);
}

for (const size of SIZES)
  test(`fits ${size.width} x ${size.height}, folded and unfolded`, async ({ page }) => {
    const name = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await openAbout(page);
    await expect(page.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready', {
      timeout: 20_000,
    });
    // The name, the version and the start of the news need no scrolling.
    await expect(page.getByTestId('about-version')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { name: "What's new" })).toBeInViewport({ ratio: 1 });
    expect(await problems(page)).toEqual([]);
    expect(await axe(page)).toEqual([]);
    if (SHOTS !== undefined) {
      await page.screenshot({ path: `${SHOTS}/first-${name}.png` });
      await page.screenshot({ path: `${SHOTS}/whole-${name}.png`, fullPage: true });
    }

    for (const head of (await heads(page).all()).slice(1)) await head.click();
    await page.getByTestId('support').getByText('For support').click();
    await expect(page.getByTestId('commit')).toBeVisible();
    expect(await problems(page)).toEqual([]);
    expect(await axe(page)).toEqual([]);
    if (SHOTS !== undefined)
      await page.screenshot({ path: `${SHOTS}/open-${name}.png`, fullPage: true });
  });

test('the newest release is open and is the version of the app; an older one unfolds', async ({
  page,
}) => {
  await openAbout(page);
  await expect(heads(page).first()).toHaveAttribute('aria-expanded', 'true');
  for (const head of (await heads(page).all()).slice(1))
    await expect(head).toHaveAttribute('aria-expanded', 'false');

  const newest = await stops(page).first().getAttribute('data-testid');
  await expect(page.getByTestId('app-version')).toHaveText(String(newest).replace('release-', ''));
  await expect(stops(page).first()).toContainText('You have this one');
  await expect(page.getByText('You have this one')).toHaveCount(1);

  // With the keyboard too, and the others stay as they are.
  const old = page.getByTestId('release-0.3.0');
  await expect(old.getByRole('button')).toContainText('24 December 2026');
  await expect(old.getByRole('button')).toContainText('Everyone has to update');
  await expect(old.getByRole('listitem')).toHaveCount(0);
  await old.getByRole('button').press('Enter');
  await expect(old.getByRole('listitem').first()).toBeVisible();
  await expect(old).toContainText('Phones with an older version cannot join');
  await expect(heads(page).first()).toHaveAttribute('aria-expanded', 'true');
  await old.getByRole('button').press('Space');
  await expect(old.getByRole('listitem')).toHaveCount(0);

  const levels = await page
    .locator('main :is(h1, h2, h3, h4)')
    .evaluateAll((all) => all.map((el) => Number(el.tagName.slice(1))));
  expect(levels[0]).toBe(1);
  levels.forEach((level, i) => {
    expect(level - (levels[i - 1] ?? 0)).toBeLessThanOrEqual(1);
  });

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(playCard(page)).toBeVisible();
});

test('stands still with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAbout(page);
  const moving = await page.evaluate(
    () => document.getAnimations().filter((one) => one.playState === 'running').length,
  );
  expect(moving).toBe(0);
});

test('says that an update is waiting, and leaves the button on the home screen', async ({
  page,
  request,
}) => {
  await page.goto('./');
  const badge = page.getByTestId('offline-status');
  await expect(badge).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  // Real updates happen on later launches, when the service worker is in control.
  await page.reload();
  await expect(badge).toHaveAttribute('data-state', 'ready');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'About and versions' }).click();
  await expect(page.getByTestId('about-version')).toBeVisible();
  await expect(page.getByTestId('about-update')).toHaveCount(0);

  await request.get(`${SERVER}/__switch/v2`);
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  await expect(page.getByTestId('about-update')).toContainText('Update now', { timeout: 20_000 });
  if (SHOTS !== undefined) {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.screenshot({ path: `${SHOTS}/update-360x640.png` });
  }
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByTestId('update-chip')).toBeVisible();
});
