import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { World, seeded } from '../../src/ui/flight/world';
import { playCard } from './support/home';

/** The hidden game (D-123) and the way into it: the dice on the name of the app, which open it with a seven. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SHOTS = process.env.FLIGHT_SHOTS;
const PHONES = [
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 390, height: 844 },
  { width: 412, height: 732 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

const dice = (page: Page) => page.locator('.logo-dice');
const game = (page: Page) => page.getByTestId('flight');
const dots = (page: Page) =>
  dice(page)
    .locator('svg')
    .evaluateAll((all) => all.map((die) => die.querySelectorAll('circle').length));

async function open(page: Page, size = { width: 390, height: 844 }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto('./');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

/** From now on chance always says this number. */
async function fixChance(page: Page, value: number): Promise<void> {
  await page.addInitScript((always) => {
    Math.random = () => always;
  }, value);
}

/**
 * One roll, and what the dice show when they lie still. Watched from within the page: after a seven the game covers
 * them soon.
 */
async function rollOnce(page: Page, by: 'finger' | 'keys' = 'finger'): Promise<number[]> {
  const shown = dice(page).evaluate(
    (el) =>
      new Promise<number[]>((done) => {
        const watcher = new MutationObserver(() => {
          if (el.getAttribute('data-rolling') === 'true') return;
          watcher.disconnect();
          done([...el.querySelectorAll('svg')].map((d) => d.querySelectorAll('circle').length));
        });
        watcher.observe(el, { attributeFilter: ['data-rolling'] });
      }),
  );
  if (by === 'finger') await dice(page).click();
  else await dice(page).press('Enter');
  return shown;
}

/** Rolls until the game is there. The sixth roll in a row is a seven at the latest. */
async function openGame(page: Page, by: 'finger' | 'keys' = 'finger'): Promise<void> {
  for (let n = 1; n <= 6; n += 1) {
    const [a = 0, b = 0] = await rollOnce(page, by);
    if (a + b === 7) break;
  }
  await expect(game(page)).toBeVisible();
  await expect(game(page)).toHaveAttribute('data-phase', 'ready');
  // It slides in, and a tap in the meantime can miss it.
  await game(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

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

async function diceFitEverywhere(page: Page, name: string): Promise<void> {
  for (const size of PHONES) {
    const where = `${name} ${JSON.stringify(size)}`;
    await page.setViewportSize(size);
    await page.waitForTimeout(150);
    await expect(dice(page), where).toBeVisible();
    const wrong = await dice(page).evaluate((el) => {
      const found: string[] = [];
      const box = el.getBoundingClientRect();
      if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight)
        found.push('cut off');
      if (box.width < 43.5 || box.height < 43.5) found.push('small');
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (top === null || !el.contains(top)) found.push('covered');
      for (const other of document.querySelectorAll('button, .home-now, .home-row')) {
        const b = other.getBoundingClientRect();
        if (other === el || b.width === 0) continue;
        if (b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top)
          found.push(`over ${other.className}`);
      }
      const root = document.documentElement;
      if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) found.push('scrolls');
      // Nothing about them says that they are a button.
      const style = getComputedStyle(el);
      if (style.cursor !== 'default' || el.hasAttribute('title')) found.push('gives itself away');
      return found;
    });
    expect(wrong, where).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => v.id),
      where,
    ).toEqual([]);
    if (SHOTS !== undefined)
      await page.screenshot({
        path: `${SHOTS}/${name}-${String(size.width)}x${String(size.height)}.png`,
      });
  }
}

test('the dice are on the name at every size, clear of everything else', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page);
  expect(await dots(page)).toEqual([5, 3]);
  await diceFitEverywhere(page, 'new');
  await leaveSeat(page);
  await page.reload();
  await expect(page.getByTestId('unfinished')).toBeVisible();
  await diceFitEverywhere(page, 'unfinished');
});

test('a seven opens the game within six rolls, and every way back leads home', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await open(page);
  await openGame(page);
  await expect(game(page).getByRole('heading', { name: 'When Sheep Fly' })).toBeVisible();
  await expect(game(page).getByText('Tap to fly')).toBeVisible();
  await expect(game(page).getByRole('radio', { name: 'The sheep' })).toBeChecked();
  await game(page).getByRole('button', { name: 'Back' }).click();
  await expect(game(page)).toHaveCount(0);
  expect(await dots(page)).toEqual([5, 3]);
  // A ring around the dice would give them away.
  await expect(dice(page)).not.toBeFocused();

  // The phone's own back button.
  await openGame(page);
  await page.goBack();
  await expect(game(page)).toHaveCount(0);
  await expect(playCard(page)).toBeVisible();
  await expect(dice(page)).not.toBeFocused();

  // With the keyboard the focus comes back.
  await openGame(page, 'keys');
  await page.keyboard.press('Escape');
  await expect(game(page)).toHaveCount(0);
  await expect(dice(page)).toBeFocused();
  expect(problems).toEqual([]);
});

test('any other number does nothing, and the sixth roll is a seven', async ({
  page,
  browserName,
}) => {
  await fixChance(page, 0);
  // Playwright's WebKit has no Web Audio on Windows.
  const audible = browserName === 'chromium';
  if (audible)
    await page.addInitScript(() => {
      const prototype = AudioBufferSourceNode.prototype;
      const start = Reflect.get(prototype, 'start') as (...args: unknown[]) => void;
      Reflect.set(window, 'soundsPlayed', 0);
      Reflect.set(prototype, 'start', function (this: AudioBufferSourceNode, ...args: unknown[]) {
        Reflect.set(window, 'soundsPlayed', Number(Reflect.get(window, 'soundsPlayed')) + 1);
        start.apply(this, args);
      });
    });
  const played = () => page.evaluate(() => Number(Reflect.get(window, 'soundsPlayed')));
  await open(page);
  const text = await page.locator('.home-side').innerText();
  for (let n = 1; n <= 5; n += 1) {
    expect(await rollOnce(page)).toEqual([1, 1]);
  }
  await page.waitForTimeout(900);
  await expect(game(page)).toHaveCount(0);
  expect(await page.locator('.home-side').innerText()).toBe(text);
  // One sound for each roll, without the tap that other buttons make.
  if (audible) expect(await played()).toBe(5);
  expect(await rollOnce(page)).toEqual([1, 6]);
  await expect(game(page)).toBeVisible();
});

test('it never opens over something else', async ({ page }) => {
  await fixChance(page, 0);
  await open(page);
  for (let n = 1; n <= 5; n += 1) await rollOnce(page);
  // Clicked from within the page the moment the dice show the seven, so that a slow machine is not too late.
  await playCard(page).evaluate((card: HTMLElement) => {
    const el = document.querySelector('.logo-dice');
    if (el === null) throw new Error('no dice');
    const watcher = new MutationObserver(() => {
      if (el.getAttribute('data-rolling') === 'true') return;
      watcher.disconnect();
      card.click();
    });
    watcher.observe(el, { attributeFilter: ['data-rolling'] });
  });
  await dice(page).click();
  await expect(page.getByTestId('play')).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(game(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('play')).toHaveCount(0);
  // Another screen, while the dice still roll.
  await dice(page).click();
  await page.getByRole('button', { name: 'Rulebook' }).click();
  await expect(dice(page)).toHaveCount(0);
  await page.goBack();
  await expect(playCard(page)).toBeVisible();
  expect(await dots(page)).toEqual([5, 3]);
});

test('without the game the dice stay dice', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('pageerror', (e) => {
    // Vite's own loader reports a missing style here as well, whoever catches it.
    if (!e.message.includes('Unable to preload CSS')) problems.push(e.message);
  });
  let asked = 0;
  await page.route(/FlightGame/, (route) => {
    asked += 1;
    return route.abort();
  });
  await fixChance(page, 0);
  await open(page);
  for (let n = 1; n <= 6; n += 1) await rollOnce(page);
  await page.waitForTimeout(1000);
  expect(asked).toBeGreaterThan(0);
  await expect(game(page)).toHaveCount(0);
  await rollOnce(page);
  await expect(playCard(page)).toBeVisible();
  expect(problems).toEqual([]);
  await context.close();
});

/** Flapping this often keeps the flier at one height. */
const LEVEL_MS = 570;

/** A run whose first gate is where the flier stays when it flaps evenly. */
function levelRun(): number {
  for (let seed = 1; seed < 10_000; seed += 1) {
    const world = new World(640, seeded(seed));
    world.tap();
    world.step();
    const gate = world.gates[0];
    if (
      gate !== undefined &&
      Math.abs((gate.top + gate.bottom) / 2 - (world.height * 0.42 - 29)) < 5
    )
      return seed;
  }
  throw new Error('no such run');
}

test('a run ends in the sea, goes again, and the best one is remembered', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await fixChance(page, (levelRun() + 0.5) / 2 ** 32);
  await open(page);
  await openGame(page);
  await page.mouse.click(195, 300);
  await expect(game(page)).toHaveAttribute('data-phase', 'flying');
  // Nobody taps again.
  const end = page.getByTestId('flight-end');
  // Slow pictures make the run last longer, and WebKit draws them slowly here.
  await expect(end.getByRole('heading', { name: 'Splash!' })).toBeVisible({ timeout: 20_000 });
  await expect(end.getByTestId('flight-score')).toHaveText('0');

  // Through the first gate. The clock only moves when it is told to, so a slow machine flies the same run.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10_000);
  await end.getByRole('button', { name: 'Again' }).click();
  await expect(end).toHaveCount(0);
  await expect(game(page)).toHaveAttribute('data-phase', 'flying');
  for (let taps = 0; taps < 4; taps += 1) {
    await page.clock.runFor(LEVEL_MS);
    await page.mouse.click(195, 300);
  }
  await page.clock.runFor(6000);
  await expect(end).toBeVisible();
  const score = await end.getByTestId('flight-score').innerText();
  expect(Number(score)).toBeGreaterThan(0);
  await expect(end).toContainText('New best');
  await end.getByRole('button', { name: 'Home' }).click();
  await expect(game(page)).toHaveCount(0);

  await page.clock.resume();
  // The app takes its spare entries out of the history first, and that would stop the reload.
  await expect.poll(() => page.evaluate(() => window.history.state as unknown)).toBeNull();
  await page.reload();
  await expect(playCard(page)).toBeVisible();
  await openGame(page);
  await expect(game(page).getByText(`Best ${score}`)).toBeVisible();
});
