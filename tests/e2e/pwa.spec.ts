import { expect, test, type Page } from '@playwright/test';
import { RULES_VERSION } from '../../src/engine';
import { PROTOCOL_VERSION } from '../../src/protocol';
import { SAVE_FORMAT_VERSION } from '../../src/session/saved-game';

test.describe.configure({ mode: 'serial' });

const SERVER = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;

test.beforeEach(async ({ request }) => {
  await request.get(`${SERVER}/__switch/v1`);
});

async function waitUntilOfflineReady(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
}

/** The numbers of the build are folded away at the end of About and versions. */
async function openNumbers(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'About and versions' }).click();
  await page.getByTestId('support').getByText('For support').click();
}

test('serves the app under the sub-path and shows the home screen', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Hexlan', level: 1 })).toBeVisible();
  // Root-absolute URLs would 404 here because the server only answers under /hexlan/.
  await expect(page.getByTestId('offline-status')).toBeVisible();
});

test('makes no request outside its own origin and raises no console errors', async ({ page }) => {
  const foreign: string[] = [];
  const problems: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.origin !== SERVER && u.protocol !== 'data:' && u.protocol !== 'blob:')
      foreign.push(r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  await waitUntilOfflineReady(page);
  await openNumbers(page);
  await expect(page.getByTestId('commit')).toBeVisible();
  expect(foreign).toEqual([]);
  expect(problems, 'console errors and CSP violations').toEqual([]);
});

test('has a valid manifest with reachable icons', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).not.toBeNull();
  const manifestUrl = new URL(href ?? '', page.url()).toString();
  const manifest = (await (await request.get(manifestUrl)).json()) as {
    id: string;
    name: string;
    display: string;
    start_url: string;
    scope: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  expect(manifest.name).toBe('Hexlan');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('./');
  expect(manifest.scope).toBe('./');
  expect(manifest.id).toBe('hexlan');
  expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true);
  expect(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, manifestUrl).toString());
    expect(response.status(), icon.src).toBe(200);
  }
});

test('Chrome reports no installability errors', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP is Chromium-only');
  await waitUntilOfflineReady(page);
  const client = await page.context().newCDPSession(page);
  const result = (await client.send('Page.getInstallabilityErrors')) as {
    installabilityErrors: { errorId: string }[];
  };
  expect(result.installabilityErrors).toEqual([]);
});

test('cold-starts offline after one online visit', async ({ page, context }) => {
  await waitUntilOfflineReady(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hexlan', level: 1 })).toBeVisible();
  // A completely new page (a cold launch) is also served from the cache.
  const fresh = await context.newPage();
  await fresh.goto('./');
  await expect(fresh.getByRole('heading', { name: 'Hexlan', level: 1 })).toBeVisible();
  await expect(fresh.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
});

test('shows commit, protocol, rules and save-format versions', async ({ page }) => {
  await page.goto('./');
  await openNumbers(page);
  await expect(page.getByTestId('commit')).toBeVisible();
  await expect(page.getByTestId('commit')).toHaveText('e2e-v1');
  await expect(page.getByTestId('app-version')).toHaveText(/^\d+\.\d+\.\d+$/);
  await expect(page.getByTestId('protocol-version')).toHaveText(String(PROTOCOL_VERSION));
  await expect(page.getByTestId('rules-version')).toHaveText(String(RULES_VERSION));
  await expect(page.getByTestId('save-format-version')).toHaveText(String(SAVE_FORMAT_VERSION));
  await expect(page.getByTestId('build-target')).toHaveText('web');
  await expect(page.getByTestId('storage')).not.toBeEmpty();
});

test('the browser back button moves between screens without changing the URL', async ({ page }) => {
  await page.goto('./');
  const start = page.url();
  await openNumbers(page);
  await expect(page.getByTestId('commit')).toBeVisible();
  expect(page.url()).toBe(start);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Hexlan', level: 1 })).toBeVisible();
  // Nothing is left behind: the next press leaves the app instead of opening the page again.
  await expect.poll(() => page.evaluate(() => history.state as unknown)).toBeNull();
});

test('fits a 360 x 640 phone without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test.describe('iPhone Safari that is not installed', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1',
    hasTouch: true,
  });
  test('shows the Add to Home Screen guide', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Install the app' }).click();
    await expect(page.getByTestId('install-guide')).toBeVisible();
  });
});

test('offers an update from a second build, never reloads by itself, applies it on request', async ({
  page,
  request,
}) => {
  await waitUntilOfflineReady(page);
  // A first visit is not yet controlled by the service worker; real updates happen on later launches.
  await page.reload();
  await expect(page.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready');
  await page.evaluate(() => {
    (window as unknown as { __sentinel: string }).__sentinel = 'still-running';
  });
  await expect(page.getByTestId('update-chip')).toHaveCount(0);

  // "Publish" build v2, then let the page check for it.
  await request.get(`${SERVER}/__switch/v2`);
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  await expect(page.getByTestId('update-chip')).toBeVisible({ timeout: 20_000 });

  // No automatic reload: the page is the same instance and still runs v1.
  expect(await page.evaluate(() => (window as unknown as { __sentinel?: string }).__sentinel)).toBe(
    'still-running',
  );
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByRole('heading', { name: 'Hexlan', level: 1 })).toBeVisible();
  // The page reloads itself into v2; polling may be interrupted by that navigation, so retry.
  await expect
    .poll(async () => {
      try {
        return await page.evaluate(
          () => (window as unknown as { __sentinel?: string }).__sentinel ?? 'reloaded',
        );
      } catch {
        return 'navigating';
      }
    })
    .toBe('reloaded');
  await openNumbers(page);
  await expect(page.getByTestId('commit')).toHaveText('e2e-v2');
});
