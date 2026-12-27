import { expect, test, type Page } from '@playwright/test';
import { layoutProblems, pieceCount, placeOne, SMALL, startGame } from './support/game';

const played = (page: Page) => page.evaluate(() => Number(Reflect.get(window, 'soundsPlayed')));

async function countSounds(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const prototype = AudioBufferSourceNode.prototype;
    const original = Reflect.get(prototype, 'start') as (...args: unknown[]) => void;
    Reflect.set(window, 'soundsPlayed', 0);
    Reflect.set(prototype, 'start', function (this: AudioBufferSourceNode, ...args: unknown[]) {
      Reflect.set(window, 'soundsPlayed', Number(Reflect.get(window, 'soundsPlayed')) + 1);
      original.apply(this, args);
    });
  });
}

test('the volume slider in the home menu is remembered, and silent at 0', async ({
  page,
  browserName,
}) => {
  // Playwright's WebKit has no Web Audio on Windows, so there only the slider is tested.
  const audible = browserName === 'chromium';
  if (audible) await countSounds(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Menu' }).click();
  const volume = page.getByRole('slider', { name: 'Volume' });
  await expect(volume).toHaveValue('100');
  await expect(volume).toHaveAttribute('aria-valuetext', '100 percent');
  const box = await volume.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);

  // By hand: a tap in the middle of the track, and one sound to judge by.
  const before = await played(page);
  await volume.click();
  await expect(volume).toHaveValue('50');
  if (audible) await expect.poll(() => played(page)).toBeGreaterThan(before);

  await page.reload();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(volume).toHaveValue('50');

  // By keyboard, all the way down.
  await volume.press('Home');
  await expect(volume).toHaveValue('0');
  await expect(volume).toHaveAttribute('aria-valuetext', 'Off');
  await page.reload();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(volume).toHaveValue('0');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.waitForTimeout(400);
  if (audible) expect(await played(page)).toBe(0);
});

test('both phones play the start of a game once', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser, { size: SMALL, flatBoard: true });
  const starts = (page: Page) =>
    page.evaluate(
      () =>
        (Reflect.get(window, 'soundNames') as string[]).filter((name) => name === 'start').length,
    );
  for (const p of [host, guest]) await expect.poll(() => starts(p)).toBe(1);
  await expect.poll(() => placeOne([host, guest], 0), { timeout: 15_000 }).toBe(true);
  for (const p of [host, guest]) {
    await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(1);
    await p.getByRole('button', { name: 'Menu' }).click();
    await p.getByRole('button', { name: 'Resume' }).click();
    expect(await starts(p)).toBe(1);
  }
  await close();
});

test('a phone that had sound switched off starts the slider at 0', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('hexlan.sound', 'off');
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('0');
});

test('the volume slider in the game menu fits, and silences the game at 0', async ({ browser }) => {
  const { host, close } = await startGame(browser, { size: SMALL });
  await host.getByRole('button', { name: 'Menu' }).click();
  const menu = host.getByRole('dialog');
  const volume = menu.getByRole('slider', { name: 'Volume' });
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(volume).toBeInViewport({ ratio: 1 });
  expect(
    await menu.locator('.dialog-body').evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBe(0);
  await volume.press('Home');
  const quiet = await played(host);
  await menu.getByRole('button', { name: 'Resume' }).click();
  await host.getByRole('button', { name: 'Menu' }).click();
  await expect(volume).toHaveValue('0');
  await host.waitForTimeout(400);
  expect(await played(host)).toBe(quiet);

  // Dragging to the end keeps the menu open.
  const box = await volume.boundingBox();
  if (box === null) throw new Error('no slider');
  await host.mouse.move(box.x + 8, box.y + box.height / 2);
  await host.mouse.down();
  await host.mouse.move(host.viewportSize()?.width ?? 0, box.y + box.height / 2, { steps: 8 });
  await host.mouse.up();
  await expect(volume).toHaveValue('100');
  await expect(menu).toBeVisible();
  await expect.poll(() => played(host)).toBeGreaterThan(quiet);
  await menu.getByRole('button', { name: 'Resume' }).click();
  expect(await layoutProblems(host)).toEqual([]);
  await close();
});

const ticks = (page: Page) =>
  page.evaluate(
    () => (Reflect.get(window, 'soundNames') as string[]).filter((name) => name === 'tick').length,
  );

test('only the phone the game is waiting for ticks in its last seconds', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser, { size: SMALL, timer: true });
  const pages = [host, guest];
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  const roll = (p: Page) => p.getByRole('button', { name: 'Roll dice' });
  await expect.poll(async () => (await roll(host).count()) + (await roll(guest).count())).toBe(1);
  const [waited, other] = (await roll(host).count()) === 1 ? [host, guest] : [guest, host];
  // Placing took no five seconds of anybody's time.
  for (const p of pages) expect(await ticks(p)).toBe(0);
  // Nobody touches anything: before the roll the last three seconds tick, then the dice roll by themselves.
  for (const p of pages) await expect(p.getByTestId('last-roll')).toBeAttached({ timeout: 12_000 });
  expect(await ticks(waited)).toBe(3);
  expect(await ticks(other)).toBe(0);
  await close();
});
