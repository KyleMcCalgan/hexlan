import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

/**
 * The landscape game screen with the 3D board: two browser contexts pair by pasted text in portrait, turn
 * sideways, start a 2-player game and play the opening and the first turns by clicking on the board. Real
 * RTCPeerConnection, one machine: nothing here says anything about phones (AGENTS.md rule 2). Chromium only,
 * like the lobby spec. WebGL runs in software here, so this says nothing about speed either.
 */
test.beforeEach(async ({ request }) => {
  await request.get('http://localhost:4173/__switch/v1');
});

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const SMALL = { width: 640, height: 360 };

interface Options {
  size?: { width: number; height: number };
  /** Makes the guest's browser refuse WebGL, as an old or broken graphics driver would. */
  guestWithoutWebGl?: boolean;
}

async function startGame(browser: Browser, options: Options = {}) {
  // Two separate contexts only pair in Chromium here (see lobby.spec.ts and R-02).
  test.skip(test.info().project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const hostCtx = await browser.newContext({ viewport: PORTRAIT });
  const guestCtx = await browser.newContext({ viewport: PORTRAIT });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  if (options.guestWithoutWebGl === true) {
    await guest.addInitScript(() => {
      const prototype = HTMLCanvasElement.prototype;
      const original = Reflect.get(prototype, 'getContext') as (...args: unknown[]) => unknown;
      Reflect.set(prototype, 'getContext', function (this: unknown, ...args: unknown[]) {
        return String(args[0]).startsWith('webgl') ? null : original.apply(this, args);
      });
    });
  }
  await host.goto('about:blank');
  const webrtc = await host.evaluate(() => typeof RTCPeerConnection !== 'undefined');
  test.skip(!webrtc, 'no RTCPeerConnection here');

  await host.goto('./');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await host.getByLabel('Players', { exact: true }).selectOption('2');
  await host.getByRole('button', { name: 'Back' }).click();
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.goto('./');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await guest.getByTestId('offer-input').fill(offer);
  await guest.getByRole('button', { name: 'Use this text' }).click();
  const answer = await guest.getByTestId('code-text').inputValue();
  await host.getByTestId('answer-input').fill(answer);
  await host.getByRole('button', { name: 'Use this text' }).click();
  await expect(host.getByText('Joined.')).toBeVisible({ timeout: 30_000 });
  await host.getByRole('button', { name: 'Back' }).click();
  await host.getByRole('button', { name: 'I am ready' }).click();
  await guest.getByRole('button', { name: 'I am ready' }).click();
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(host.getByTestId('game')).toBeVisible();
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  // Held upright, the game asks for the phone to be turned and shows nothing else.
  for (const p of [host, guest]) {
    await expect(p.getByText('Turn your phone sideways')).toBeVisible();
    await expect(p.getByTestId('board')).toBeHidden();
    await p.setViewportSize(options.size ?? LANDSCAPE);
    await expect(p.getByText('Turn your phone sideways')).toBeHidden();
    await expect(p.getByTestId('board')).toBeVisible();
  }
  await expect(host.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  return {
    host,
    guest,
    close: async () => {
      await hostCtx.close();
      await guestCtx.close();
    },
  };
}

/** Roads and buildings on the board, 3D or flat. */
async function pieceCount(page: Page): Promise<number> {
  return page.getByTestId('board').evaluate((el) => {
    if (el.dataset.renderer === 'flat') {
      const drawn = '[data-testid="road"], [data-testid="settlement"], [data-testid="city"]';
      return document.querySelectorAll(drawn).length;
    }
    return Number(el.dataset.roads) + Number(el.dataset.settlements) + Number(el.dataset.cities);
  });
}

/** Clicks a highlighted spot on whichever page has one; returns false when none is offered. */
async function placeOne(pages: Page[], k: number): Promise<boolean> {
  for (const page of pages) {
    for (const kind of ['target-vertex', 'target-edge'] as const) {
      const spots = page.getByTestId(kind);
      const n = await spots.count();
      if (n > 0) {
        await spots.nth((k * 7) % n).click({ force: true, timeout: 5_000 });
        return true;
      }
    }
  }
  return false;
}

const turnIsMine = (page: Page) => page.getByRole('button', { name: 'Roll dice' });

test('two players play the opening on the 3D board, roll and end turns', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser);
  const problems: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => problems.push(e.message));

  for (const p of [host, guest]) {
    await expect(p.getByTestId('board')).toHaveAttribute('data-renderer', '3d');
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(p.getByTestId('opponents').locator('li')).toHaveCount(1);
    await p.getByTestId('my-points').click();
    await expect(p.getByTestId('players').locator('li')).toHaveCount(2);
    await p.getByRole('button', { name: 'Close', exact: true }).click();
  }

  // The opening: 4 settlements and 4 roads, clicked on the highlighted spots.
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne([host, guest], i), { timeout: 15_000 }).toBe(true);
    // Both screens: the next click must not use spots from a screen that has not caught up.
    for (const p of [host, guest])
      await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  for (const p of [host, guest]) {
    await expect(p.getByTestId('board')).toHaveAttribute('data-settlements', '4');
    await expect(p.getByTestId('board')).toHaveAttribute('data-roads', '4');
  }

  // The first seat rolls; everybody sees the roll.
  await expect(turnIsMine(host).or(host.getByText('Waiting for Ben'))).toBeVisible();
  const roller = (await turnIsMine(host).count()) > 0 ? host : guest;
  const other = roller === host ? guest : host;
  await expect(roller.getByTestId('prompt')).toHaveText('Your turn');
  await expect(other.getByTestId('prompt')).toHaveText(/'s turn$/);
  await turnIsMine(roller).click();
  await expect(host.getByTestId('last-roll')).toBeAttached();
  await expect(guest.getByTestId('last-roll')).toHaveText(
    (await host.getByTestId('last-roll').textContent()) ?? 'missing',
  );

  // A 7 sends the roller to the robber; handle it, then end the turn.
  for (let i = 0; i < 3; i += 1) {
    if (await roller.getByTestId('target-hex').count()) {
      await roller.getByTestId('target-hex').first().click({ force: true });
      await expect(roller.getByTestId('target-hex')).toHaveCount(0);
    }
    if (await roller.getByTestId('steal').count()) {
      await roller.getByTestId('steal').getByRole('button').first().click();
      await expect(roller.getByTestId('steal')).toHaveCount(0);
    }
  }

  // Building opens from the bar, with a reason on whatever cannot be built.
  await roller.getByRole('button', { name: 'Build', exact: true }).click();
  await expect(roller.getByTestId('build').getByRole('button')).toHaveCount(4);
  await roller.getByRole('button', { name: 'Close', exact: true }).click();

  await roller.getByRole('button', { name: 'End turn' }).click();
  await expect(other.getByTestId('prompt')).toHaveText('Your turn');
  await expect(roller.getByTestId('prompt')).toHaveText(/'s turn$/);

  // Out of turn buttons say why (aria-disabled buttons stay clickable on purpose).
  await roller.getByRole('button', { name: 'End turn' }).click({ force: true });
  await expect(roller.getByTestId('message')).toHaveText('Not your turn.');

  // The log carries the story on both devices, and the board is there as text.
  for (const p of [host, guest]) {
    await p.getByRole('button', { name: 'Menu' }).click();
    await p.getByRole('button', { name: 'Log' }).click();
    await expect(p.getByTestId('log')).toContainText('rolled');
    await p.getByRole('button', { name: 'Close', exact: true }).click();
  }
  expect(problems).toEqual([]);
  await close();
});

const offersSpots = async (page: Page) => (await page.getByTestId('target-vertex').count()) > 0;

test('dragging the board moves it without placing anything, and it can be put back', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser);
  await expect.poll(async () => (await offersSpots(host)) || (await offersSpots(guest))).toBe(true);
  const page = (await offersSpots(host)) ? host : guest;
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  const spot = page.getByTestId('target-vertex').first();
  const box = await spot.boundingBox();
  if (box === null) throw new Error('no spot');
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 25, { steps: 6 });
  await page.mouse.up();
  const reset = page.getByRole('button', { name: 'Reset the view' });
  await expect(reset).toBeVisible();
  expect(await pieceCount(page)).toBe(0);
  await expect
    .poll(async () => Math.abs(((await spot.boundingBox())?.x ?? box.x) - box.x))
    .toBeGreaterThan(5);
  await reset.click();
  await expect(reset).toBeHidden();
  // The keyboard reaches the same spots.
  await spot.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => pieceCount(page), { timeout: 15_000 }).toBe(1);
  await close();
});

test('the host sees a paused game with a Reconnect button when a player leaves', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser);
  await guest.getByRole('button', { name: 'Menu' }).click();
  await guest.getByRole('button', { name: 'Leave the game' }).click();
  await expect(host.getByTestId('pause')).toBeVisible({ timeout: 15_000 });
  await expect(host.getByTestId('pause')).toContainText('Ben');
  await host.getByRole('button', { name: 'Reconnect Ben' }).click();
  await expect(host.getByTestId('pairing-sheet')).toBeVisible();
  await close();
});

/** Controls that leave the screen or cover each other. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
    const boxes = [...document.querySelectorAll('[data-board-avoid]')]
      .filter((el) => getComputedStyle(el).visibility === 'visible')
      .map((el) => ({
        name: el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? el.className,
        box: el.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0);
    for (const [i, a] of boxes.entries()) {
      if (a.box.left < 0 || a.box.top < 0 || a.box.right > innerWidth || a.box.bottom > innerHeight)
        out.push(`${a.name} is off the screen`);
      for (const b of boxes.slice(i + 1)) {
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (x > 1 && y > 1) out.push(`${a.name} covers ${b.name}`);
      }
    }
    return out;
  });
}

async function axeProblems(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`);
}

test('fits a 640 x 360 phone, is accessible, and falls back to the flat board without WebGL', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser, {
    size: SMALL,
    guestWithoutWebGl: true,
  });
  await expect(guest.getByTestId('board')).toHaveAttribute('data-renderer', 'flat', {
    timeout: 30_000,
  });
  await expect(guest.getByTestId('robber')).toHaveCount(1);
  await expect(guest.getByTestId('harbour')).toHaveCount(9);
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne([host, guest], i), { timeout: 15_000 }).toBe(true);
    // Both screens: the next click must not use spots from a screen that has not caught up.
    for (const p of [host, guest])
      await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  await expect(guest.getByTestId('road')).toHaveCount(4);
  await expect(guest.getByTestId('settlement')).toHaveCount(4);

  for (const p of [host, guest]) {
    await expect(p.getByTestId('actions')).toBeVisible();
    expect(await layoutProblems(p)).toEqual([]);
    expect(await axeProblems(p)).toEqual([]);
    await p.getByRole('button', { name: 'Menu' }).click();
    const menu = p.getByRole('dialog');
    await expect(menu).toBeInViewport({ ratio: 1 });
    expect(await axeProblems(p)).toEqual([]);
    await p.getByRole('button', { name: 'Resume' }).click();
    await expect(menu).toHaveCount(0);
  }
  // The player can choose the flat board too, and come back.
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: 'Flat board' }).click();
  await expect(host.getByTestId('board')).toHaveAttribute('data-renderer', 'flat');
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: '3D board' }).click();
  await expect(host.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  await close();
});
