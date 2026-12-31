import { existsSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { prefer3D } from './support/board';
import { SIZES, UPRIGHT } from './support/computer';
import { hostGame, nameField, openPlay } from './support/home';
import { placeNext } from './support/two-players';

/**
 * Online play (ADR-014) with the real relay on this machine. It proves nothing about phones or mobile networks
 * (AGENTS.md rule 2).
 */
test.describe.configure({ mode: 'serial' });
test.skip(!existsSync('relay/node_modules/wrangler'), 'needs `npm ci --prefix relay`');

const SHOTS = process.env.DAILY_SHOTS;
const server = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;
test.beforeEach(async ({ request }) => {
  await request.get(`${server}/__switch/v4`);
});
test.afterEach(async ({ request }) => {
  await request.get(`${server}/__switch/v1`);
});

async function phone(browser: Browser, width = 360, height = 640): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height } });
  // Only the 3D board says how many pieces stand on it.
  await prefer3D(context);
  return context.newPage();
}

async function online(page: Page, name: string): Promise<void> {
  await openPlay(page);
  await nameField(page).fill(name);
  await page.getByTestId('play').getByRole('button', { name: 'Play online' }).click();
}

async function openRoom(page: Page): Promise<string> {
  await page.goto('./');
  await online(page, 'Ana');
  await page.getByTestId('play').getByRole('button', { name: 'Host a game' }).click();
  const code = page.getByTestId('room-code');
  await expect(code).toHaveText(/^[A-Z2-9]{6}$/, { timeout: 15_000 });
  return code.innerText();
}

/** The 3D board has loaded and can be tapped. */
const ready = async (...pages: Page[]) => {
  for (const page of pages)
    await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
      timeout: 30_000,
    });
};

const playing = (page: Page) =>
  expect(page.getByTestId('pause')).toHaveCount(0, { timeout: 40_000 });

test('a room, a link, a game, a break in the connection and the way back', async ({ browser }) => {
  test.setTimeout(150_000);
  const [host, guest] = [await phone(browser), await phone(browser, 844, 390)];
  const problems: string[] = [];
  // WebKit reports it when a new size is handled one frame later, as the standard says. Nothing is lost by it.
  const late = 'ResizeObserver loop completed with undelivered notifications.';
  for (const page of [host, guest])
    page.on('pageerror', (e) => {
      if (e.message !== late) problems.push(e.message);
    });

  const code = await openRoom(host);
  expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);

  // The link opens the app with the code in place.
  await guest.goto(`./#join=${code}`);
  await expect(guest.getByTestId('play')).toBeVisible();
  expect(guest.url()).not.toContain('join');
  await nameField(guest).fill('Ben');
  await guest.getByRole('button', { name: `Join a game Room code ${code}` }).click();
  await expect(guest.getByTestId('room-input')).toHaveValue(code);
  expect((await new AxeBuilder({ page: guest }).analyze()).violations).toEqual([]);
  await guest.getByTestId('play').getByRole('button', { name: 'Join a game' }).click();
  await expect(guest.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 15_000 });
  await expect(host.getByTestId('seat-s1')).toContainText('Ben');

  await host.getByRole('checkbox', { name: 'Ready' }).click();
  await guest.getByRole('checkbox', { name: 'Ready' }).click();
  if (process.env.PICTURES !== undefined)
    await host.screenshot({ path: `${process.env.PICTURES}/lobby-online.png` });
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  await ready(host, guest);
  await placeNext([host, guest], 0);
  await placeNext([host, guest], 1);

  // The player closes the app and opens it again: one tap, no code.
  await guest.reload();
  await expect(host.getByTestId('pause')).toBeVisible({ timeout: 25_000 });
  await expect(host.getByTestId('pause')).toContainText('come back by themselves');
  if (process.env.PICTURES !== undefined)
    await host.screenshot({ path: `${process.env.PICTURES}/paused-host.png` });
  await guest.getByRole('button', { name: 'Rejoin your game' }).click();
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  await playing(host);
  await ready(host, guest);
  await placeNext([host, guest], 2);

  // The host closes the app: the player waits, and is back as soon as the host has resumed the game.
  // The last moves may take 2 s to be saved, and a reload does not wait for them (game-recovery.md).
  await host.waitForTimeout(2_500);
  await host.reload();
  await expect(guest.getByTestId('pause')).toBeVisible({ timeout: 25_000 });
  await expect(guest.getByTestId('pause')).toContainText('Trying to connect again');
  await host.getByRole('button', { name: 'Resume' }).click();
  await expect(host.getByTestId('game')).toBeVisible();
  await playing(host);
  await playing(guest);
  await ready(host, guest);
  await placeNext([host, guest], 3);
  expect(problems).toEqual([]);
});

test('typing a wrong code, and a code nobody hosts', async ({ browser }) => {
  const page = await phone(browser);
  await page.goto('./');
  await online(page, 'Ben');
  if (process.env.PICTURES !== undefined)
    await page.screenshot({ path: `${process.env.PICTURES}/play-online.png` });
  await page.getByTestId('room-input').fill('abc');
  await page.getByTestId('play').getByRole('button', { name: 'Join a game' }).click();
  await expect(page.getByRole('alert')).toContainText('6 letters and numbers');
  await page.getByTestId('room-input').fill('zzz-zz9');
  await page.getByTestId('play').getByRole('button', { name: 'Join a game' }).click();
  await expect(page.getByRole('alert')).toContainText('no room with this code', {
    timeout: 15_000,
  });
});

test('without the relay the app says so, and an app built without one shows nothing of it', async ({
  browser,
  request,
}) => {
  const page = await phone(browser);
  await page.routeWebSocket(/\/v1\//, (ws) => ws.close({ code: 4429 }));
  await page.goto('./');
  await online(page, 'Ana');
  await page.getByTestId('play').getByRole('button', { name: 'Host a game' }).click();
  await expect(page.getByTestId('room-problem')).toContainText(
    'free time for online play is used up',
  );

  if (process.env.PICTURES !== undefined)
    await page.screenshot({ path: `${process.env.PICTURES}/used-up.png` });

  await request.get(`${server}/__switch/v1`);
  const plain = await phone(browser);
  await plain.goto('./');
  await openPlay(plain);
  await expect(plain.getByRole('button', { name: 'Play online' })).toHaveCount(0);
  await nameField(plain).fill('Ana');
  await hostGame(plain);
  await expect(plain.getByRole('button', { name: 'Add a player' })).toBeVisible();
});

test('the Play window has room for it on every phone, also with an invitation', async ({
  browser,
}) => {
  test.setTimeout(90_000);
  for (const at of ['./', './#join=ABCDEF']) {
    const context = await browser.newContext({ viewport: UPRIGHT });
    const page = await context.newPage();
    await page.goto(at);
    const window = page.getByTestId('play');
    const fits = async (what: string) => {
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await page.waitForTimeout(300);
        const where = `${at === './' ? 'online' : 'invited'}-${what}-${String(size.width)}x${String(size.height)}`;
        if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/9-${where}.png` });
        const over = await window
          .locator('.dialog-body')
          .evaluate((el) => el.scrollHeight - el.clientHeight);
        expect.soft(over, where).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize(UPRIGHT);
      await expect(window.locator('.btn-primary')).toHaveCount(1);
    };
    if (at === './') await openPlay(page);
    await expect(window).toBeVisible();
    await fits('new');
    await nameField(page).fill('Wilhelmina Longname');
    await page.keyboard.press('Escape');
    await openPlay(page);
    await expect(page.getByTestId('name-label')).toBeVisible();
    await fits('named');
    await context.close();
  }
});
