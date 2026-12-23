import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { topology } from '../../src/engine/board/topology';
import { inRules, timerOff } from './support/rules';

test.describe.configure({ mode: 'serial' });

/**
 * The landscape game screen with the 3D board: two browser contexts pair by pasted text in portrait, turn
 * sideways, start a 2-player game and play the opening and the first turns by clicking on the board. Real
 * RTCPeerConnection, one machine: nothing here says anything about phones (AGENTS.md rule 2). Chromium only,
 * like the lobby spec. WebGL runs in software here, so this says nothing about speed either.
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const SMALL = { width: 640, height: 360 };

interface Options {
  /** Everybody starts with 8 cards; the number is the discard limit. */
  fixedHand?: number;
  /** Points to win, when the usual number would take too long. */
  target?: number;
  size?: { width: number; height: number };
  /** Makes the guest's browser refuse WebGL, as an old or broken graphics driver would. */
  guestWithoutWebGl?: boolean;
  touch?: boolean;
  /** Keeps the turn timer on; elsewhere it would play while a test is still looking. */
  timer?: boolean;
}

/** Pastes a code. The text box is folded away where there is a camera to scan with. */
async function pasteCode(page: Page, testId: string, text: string): Promise<void> {
  const box = page.getByTestId(testId);
  if (!(await box.isVisible())) await page.getByText('Use text instead').click();
  await box.fill(text);
}

async function startGame(browser: Browser, options: Options = {}) {
  // Two separate contexts only pair in Chromium here (see lobby.spec.ts and R-02).
  test.skip(test.info().project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const hostCtx = await browser.newContext({
    viewport: PORTRAIT,
    hasTouch: options.touch === true,
  });
  const guestCtx = await browser.newContext({
    viewport: PORTRAIT,
    hasTouch: options.touch === true,
  });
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
  for (const p of [host, guest])
    await p.addInitScript(() => {
      // Counts the sounds that really start, for the test of the sound effects.
      const prototype = AudioBufferSourceNode.prototype;
      const original = Reflect.get(prototype, 'start') as (...args: unknown[]) => void;
      Reflect.set(window, 'soundsPlayed', 0);
      Reflect.set(prototype, 'start', function (this: AudioBufferSourceNode, ...args: unknown[]) {
        Reflect.set(window, 'soundsPlayed', Number(Reflect.get(window, 'soundsPlayed')) + 1);
        original.apply(this, args);
      });
    });
  await host.goto('about:blank');
  const webrtc = await host.evaluate(() => typeof RTCPeerConnection !== 'undefined');
  test.skip(!webrtc, 'no RTCPeerConnection here');

  await host.goto('./');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await host.getByRole('radio', { name: '2', exact: true }).check();
  if (options.timer !== true) await timerOff(host);
  const { fixedHand } = options;
  if (fixedHand !== undefined) {
    await inRules(host, 'start', (d) => d.getByRole('radio', { name: 'Fixed hand' }).check());
    await inRules(host, 'robber', async (d) => {
      const limit = d.getByRole('group', { name: 'Discard limit on a 7' });
      const now = Number(await limit.locator('output').textContent());
      const name = fixedHand > now ? 'Increase' : 'Decrease';
      for (let i = Math.abs(fixedHand - now); i > 0; i -= 1)
        await limit.getByRole('button', { name }).click();
      await expect(limit.locator('output')).toHaveText(String(fixedHand));
    });
  }
  if (options.target !== undefined) {
    const points = host.getByRole('group', { name: 'Points to win' });
    const now = Number(await points.locator('output').textContent());
    for (let i = now; i > options.target; i -= 1)
      await points.getByRole('button', { name: 'Decrease' }).click();
    await expect(points.locator('output')).toHaveText(String(options.target));
  }
  await host.getByRole('button', { name: 'Done' }).click();
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.goto('./');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await pasteCode(guest, 'offer-input', offer);
  const answer = await guest.getByTestId('code-text').inputValue();
  await pasteCode(host, 'answer-input', answer);
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await host.getByRole('checkbox', { name: 'Ready' }).click();
  await guest.getByRole('checkbox', { name: 'Ready' }).click();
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

const TICK = /^(Place|Build|Move) (a|the) /;

interface Placed {
  page: Page;
  kind: 'target-vertex' | 'target-edge';
  id: string;
}

/** Chooses a spot and confirms it with the tick, on whichever page has spots; false when none is offered. */
async function placeOne(pages: Page[], k: number, placed: Placed[] = []): Promise<boolean> {
  for (const page of pages) {
    for (const kind of ['target-vertex', 'target-edge'] as const) {
      const spots = page.getByTestId(kind);
      const n = await spots.count();
      if (n > 0) {
        const spot = spots.nth((k * 7) % n);
        const id = (await spot.getAttribute('data-id')) ?? '';
        await spot.click({ force: true, timeout: 5_000 });
        const card = page.getByTestId('callout');
        await expect(card).toBeVisible();
        placed.push({ page, kind, id });
        await card.getByRole('button', { name: TICK }).click();
        return true;
      }
    }
  }
  return false;
}

/** Waits until the dice and the cards have stopped moving. */
async function rested(page: Page): Promise<void> {
  await expect(page.getByTestId('last-roll')).toBeAttached();
  await expect(page.getByTestId('game')).toHaveAttribute('data-show', 'none', { timeout: 10_000 });
}

/** After a roll: moves the robber and steals when a 7 asks for it. */
async function handleSeven(page: Page): Promise<void> {
  await rested(page);
  for (let i = 0; i < 3; i += 1) {
    if (await page.getByTestId('target-hex').count()) {
      await page.getByTestId('target-hex').first().click({ force: true });
      await page.getByTestId('callout').getByRole('button', { name: TICK }).click();
      await expect(page.getByTestId('target-hex')).toHaveCount(0);
    }
    if (await page.getByTestId('steal').count()) {
      await page.getByTestId('steal').getByRole('button').first().click();
      await expect(page.getByTestId('steal')).toHaveCount(0);
    }
    await rested(page);
  }
}

const turnIsMine = (page: Page) => page.getByRole('button', { name: 'Roll dice' });

test('two players play the opening on the 3D board, roll and end turns', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser);
  const problems: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => problems.push(e.message));

  for (const p of [host, guest]) {
    await expect(p.getByTestId('board')).toHaveAttribute('data-renderer', '3d');
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(p.getByTestId('opponents').locator('#opponents > li')).toHaveCount(1);
    await p.getByTestId('my-points').click();
    await expect(p.getByTestId('players').locator('tbody tr')).toHaveCount(2);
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
  await expect(host.getByTestId('prompt')).toHaveText(/^(Your turn|Ben's turn)$/);
  const roller = (await turnIsMine(host).count()) > 0 ? host : guest;
  const other = roller === host ? guest : host;
  await expect(roller.getByTestId('prompt')).toHaveText('Your turn');
  await expect(other.getByTestId('prompt')).toHaveText(/'s turn$/);
  // The dice are only there for a moment, so both screens are watched from before the tap.
  await Promise.all([
    ...[host, guest].map((p) => expect(p.getByTestId('roll-result')).toBeVisible()),
    turnIsMine(roller).click(),
  ]);
  await expect(host.getByTestId('last-roll')).toBeAttached();
  await expect(guest.getByTestId('last-roll')).toHaveText(
    (await host.getByTestId('last-roll').textContent()) ?? 'missing',
  );

  // A 7 sends the roller to the robber; handle it, then end the turn.
  await handleSeven(roller);

  // What things cost is in the menu, over a screen that is dark from edge to edge.
  await roller.getByRole('button', { name: 'Menu' }).click();
  const menu = roller.getByRole('dialog');
  const behind = await menu.evaluate((el) => getComputedStyle(el, '::backdrop').background);
  expect(behind).not.toContain('gradient');
  await roller.getByRole('button', { name: 'Costs' }).click();
  await expect(roller.getByTestId('costs').locator('li')).toHaveCount(4);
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

interface Dot {
  x: number;
  y: number;
}

/** A point on the board that is not near any spot and not under a control. */
async function seaPoint(page: Page): Promise<Dot> {
  const point = await page.evaluate(() => {
    const spots = [...document.querySelectorAll('[data-testid="target-vertex"]')].map((el) => {
      const b = el.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    });
    const board = document.querySelector('[data-testid="board"]');
    for (let y = 20; y < innerHeight; y += 10)
      for (let x = 20; x < innerWidth; x += 10)
        if (
          board?.contains(document.elementFromPoint(x, y)) === true &&
          spots.every((s) => Math.hypot(s.x - x, s.y - y) > 60)
        )
          return { x, y };
    return null;
  });
  if (point === null) throw new Error('no open sea on this screen');
  return point;
}

/** Moves fingers over the screen through the browser's own touch input. */
async function fingers(page: Page, steps: Dot[][]): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', dots: Dot[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: dots.map((d, id) => ({ ...d, id })),
    });
  for (const [i, dots] of steps.entries()) {
    await send(i === 0 ? 'touchStart' : 'touchMove', dots);
    await page.evaluate(
      () =>
        new Promise((done) => {
          requestAnimationFrame(done);
        }),
    );
  }
  await send('touchEnd', []);
  await cdp.detach();
}
/** From 0 to 1 in ten steps. */
const STEPS = Array.from({ length: 11 }, (_, i) => i / 10);

test('one finger moves the board, two zoom and turn it, and none of it places a piece', async ({
  browser,
}) => {
  test.slow(); // many waits for the board to come to rest
  const { host, guest, close } = await startGame(browser, { touch: true });
  await expect.poll(async () => (await offersSpots(host)) || (await offersSpots(guest))).toBe(true);
  const page = (await offersSpots(host)) ? host : guest;
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  const spots = page.getByTestId('target-vertex');
  /** Middles of all spots, once the board has come to rest (it glides, and slowly when drawn in software). */
  const places = async (): Promise<Dot[]> => {
    let last = '';
    await expect
      .poll(
        async () => {
          const before = last;
          last = JSON.stringify(
            await spots.evaluateAll((nodes) =>
              nodes.map((n) => {
                const b = n.getBoundingClientRect();
                return {
                  x: Math.round(b.left + b.width / 2),
                  y: Math.round(b.top + b.height / 2),
                };
              }),
            ),
          );
          return last === before;
        },
        { timeout: 20_000, intervals: [400] },
      )
      .toBe(true);
    return JSON.parse(last) as Dot[];
  };
  const reset = page.getByRole('button', { name: 'Reset the view' });
  const start = await places();
  const middle = {
    x: start.reduce((a, p) => a + p.x, 0) / start.length,
    y: start.reduce((a, p) => a + p.y, 0) / start.length,
  };
  // The spot furthest to the right shows turning and zooming best.
  const far = start.reduce((best, p, i) => (p.x > (start[best]?.x ?? 0) ? i : best), 0);
  const spot = (all: Dot[]): Dot => all[far] ?? middle;

  // A tap with a finger chooses a spot; moving the board afterwards keeps the choice and places nothing.
  const near = start.reduce(
    (best, p) =>
      Math.hypot(p.x - middle.x, p.y - middle.y) < Math.hypot(best.x - middle.x, best.y - middle.y)
        ? p
        : best,
    spot(start),
  );
  await page.touchscreen.tap(near.x, near.y);
  await expect(page.getByTestId('callout')).toBeVisible();

  // One finger: the board follows it.
  await fingers(
    page,
    STEPS.map((k) => [{ x: middle.x + 60 * k, y: middle.y + 30 * k }]),
  );
  await expect(reset).toBeVisible();
  const moved = await places();
  expect(spot(moved).x - spot(start).x).toBeGreaterThan(40);
  expect(spot(moved).y - spot(start).y).toBeGreaterThan(15);
  await reset.click();

  // Two fingers apart: larger, about the point between them.
  await places();
  const pair = (reach: number, angle: number): Dot[] =>
    [1, -1].map((side) => ({
      x: middle.x + side * reach * Math.cos(angle),
      y: middle.y + side * reach * Math.sin(angle),
    }));
  await fingers(
    page,
    STEPS.map((k) => pair(50 + 50 * k, 0)),
  );
  const zoomed = await places();
  expect((spot(zoomed).x - middle.x) / (spot(start).x - middle.x)).toBeGreaterThan(1.6);
  await reset.click();

  // Two fingers turning clockwise: the board turns with them, so its right side goes down.
  await places();
  await fingers(
    page,
    STEPS.map((k) => pair(80, k * 0.6)),
  );
  const turned = await places();
  expect(spot(turned).y - spot(start).y).toBeGreaterThan(40);
  await reset.click();

  expect(await pieceCount(page)).toBe(0);
  const back = await places();
  expect(Math.abs(spot(back).x - spot(start).x)).toBeLessThan(2);
  await expect(page.getByTestId('callout')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('callout')).toHaveCount(0);
  // The keyboard reaches the same spots.
  await spots.first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('callout').getByRole('button', { name: TICK })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => pieceCount(page), { timeout: 15_000 }).toBe(1);
  await close();
});

test('the flat board moves under one finger and grows under two, and the page does not zoom', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser, { touch: true });
  await expect.poll(async () => (await offersSpots(host)) || (await offersSpots(guest))).toBe(true);
  const page = (await offersSpots(host)) ? host : guest;
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Flat board' }).click();
  const board = page.getByTestId('board');
  await expect(board).toHaveAttribute('data-renderer', 'flat');
  const rect = async () => (await board.boundingBox()) ?? { x: 0, y: 0, width: 1, height: 1 };
  const start = await rect();
  const middle = { x: start.x + start.width / 2, y: start.y + start.height / 2 };

  await fingers(
    page,
    STEPS.map((k) => [{ x: middle.x + 60 * k, y: middle.y + 30 * k }]),
  );
  const moved = await rect();
  expect(moved.x - start.x).toBeGreaterThan(40);
  expect(moved.y - start.y).toBeGreaterThan(15);
  expect(moved.width).toBeCloseTo(start.width, 0);
  const reset = page.getByRole('button', { name: 'Reset the view' });
  await reset.click();
  await expect(reset).toHaveCount(0);

  await fingers(
    page,
    STEPS.map((k) => [
      { x: middle.x - 50 - 50 * k, y: middle.y },
      { x: middle.x + 50 + 50 * k, y: middle.y },
    ]),
  );
  expect((await rect()).width / start.width).toBeGreaterThan(1.6);
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  // None of it chose or placed anything, and a tap still does.
  await expect(page.getByTestId('callout')).toHaveCount(0);
  expect(await pieceCount(page)).toBe(0);
  await reset.click();
  await page.getByTestId('target-vertex').nth(20).tap({ force: true });
  await page.getByTestId('callout').getByRole('button', { name: TICK }).click();
  await expect.poll(() => pieceCount(page), { timeout: 15_000 }).toBe(1);
  await close();
});

test('a tap shows the piece first, and nothing is spent until the tick', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser, { size: SMALL, fixedHand: 12 });
  const pages = [host, guest];
  await expect.poll(async () => (await offersSpots(host)) || (await offersSpots(guest))).toBe(true);
  const first = (await offersSpots(host)) ? host : guest;
  await expect(first.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  const card = first.getByTestId('callout');
  const chosen = first.locator('[data-chosen="true"]');

  // Choose, move to another spot, say no.
  await first.getByTestId('target-vertex').nth(5).click({ force: true });
  await expect(card).toBeVisible();
  const one = await chosen.getAttribute('data-id');
  expect(await layoutProblems(first)).toEqual([]);
  expect(await axeProblems(first)).toEqual([]);
  expect(await pieceCount(first)).toBe(0);
  await first.getByTestId('target-vertex').nth(30).click({ force: true });
  await expect(chosen).toHaveCount(1);
  expect(await chosen.getAttribute('data-id')).not.toBe(one);
  await card.getByRole('button', { name: 'Not here' }).click();
  await expect(card).toHaveCount(0);
  await expect(chosen).toHaveCount(0);

  // A tap on the open sea, or Escape, takes the piece away again too.
  await first.getByTestId('target-vertex').nth(5).click({ force: true });
  await expect(card).toBeVisible();
  const sea = await seaPoint(first);
  await first.mouse.click(sea.x, sea.y);
  await expect(card).toHaveCount(0);
  await first.getByTestId('target-vertex').nth(5).click({ force: true });
  await expect(card).toBeVisible();
  await first.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  expect(await pieceCount(first)).toBe(0);

  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }

  // On your own turn, what you can pay for is offered on the board without opening Build.
  await expect
    .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()))
    .toBe(1);
  const me = (await turnIsMine(host).count()) > 0 ? host : guest;
  await expect(me.getByTestId('target-edge')).toHaveCount(0);
  // The second tap of a double tap lands where End turn appears, and must not end the turn.
  await turnIsMine(me).dblclick();
  await handleSeven(me);
  await expect(me.getByTestId('prompt')).toHaveText('Your move');
  const bricks = me.getByTestId('hand-brick').locator('.count');
  // Everybody starts with two of each except ore, and may have been given more by the roll.
  const before = Number(await bricks.textContent());
  expect(before).toBeGreaterThanOrEqual(2);
  await me.getByTestId('target-edge').first().click({ force: true });
  const pay = me.getByTestId('callout');
  await expect(pay).toContainText('Build a road');
  expect(await layoutProblems(me)).toEqual([]);
  await expect(bricks).toHaveText(String(before));
  await pay.getByRole('button', { name: 'Build a road' }).click();
  for (const p of pages) await expect.poll(() => pieceCount(p)).toBe(9);
  await expect(bricks).toHaveText(String(before - 1));
  await expect(pay).toHaveCount(0);

  // A card costs ore, which nobody starts with, so the plus either asks first or says what is missing.
  const buy = me.getByRole('button', { name: 'Buy a development card' }).first();
  await buy.click({ force: true });
  await expect(me.getByTestId('buy').or(me.getByTestId('message'))).toBeVisible();
  await close();
});

/** All cards in the player's hand, as the tokens show them. */
async function cardsHeld(page: Page): Promise<number> {
  const counts = await page.getByTestId('hand').locator('.count').allTextContents();
  return counts.reduce((sum, n) => sum + Number(n), 0);
}

test('a seven: both discard, the robber moves after a preview, and a card is stolen', async ({
  browser,
}) => {
  test.slow(); // plays turns until somebody rolls a seven
  const { host, guest, close } = await startGame(browser, { size: SMALL, fixedHand: 7 });
  const pages = [host, guest];
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  // The light around the island only comes with a 7.
  const light = (page: Page) => page.getByTestId('coast-light');
  let me = host;
  for (let turn = 0; turn < 60; turn += 1) {
    await expect
      .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()))
      .toBe(1);
    for (const p of pages) await expect(light(p)).toHaveCount(0);
    me = (await turnIsMine(host).count()) > 0 ? host : guest;
    await turnIsMine(me).click();
    const roll = me.getByTestId('last-roll');
    await expect(roll).toBeAttached();
    if ((await roll.textContent())?.endsWith('= 7') === true) break;
    await me.getByRole('button', { name: 'End turn' }).click();
  }
  const other = me === host ? guest : host;
  for (const p of pages) {
    await expect(light(p)).toHaveCount(1);
    await expect(p.getByTestId('seven')).toBeAttached();
  }

  // Nobody has spent anything, so both hold at least the 8 cards they started with and must discard half.
  const kept = new Map<Page, number>();
  for (const [k, p] of [me, other].entries()) {
    const panel = p.getByTestId('discard');
    await expect(panel).toBeVisible({ timeout: 10_000 });
    expect(await axeProblems(p)).toEqual([]);
    const before = await cardsHeld(p);
    // More than 7 cards: the red line around them has been warning of this.
    await expect(p.getByTestId('hand')).toHaveAttribute('data-over', 'true');
    const owed = Math.floor(before / 2);
    await expect(panel).toContainText(`Discard ${owed}`);
    const confirm = panel.getByRole('button', { name: 'Confirm' });
    for (let n = 0; n < owed; n += 1) {
      await expect(confirm).toHaveAttribute('aria-disabled', 'true');
      await panel.locator('.pick-tile:not([aria-disabled])').first().click();
    }
    await expect(panel).toContainText(`${owed} of ${owed}`);
    await expect(panel.locator('.pick-tile:not([aria-disabled])')).toHaveCount(0);
    await confirm.click();
    await expect(panel).toHaveCount(0);
    await expect.poll(() => cardsHeld(p)).toBe(before - owed);
    kept.set(p, before - owed);
    if (k === 0) {
      await expect(p.getByTestId('discard-wait')).toContainText('Done');
      await expect(p.getByTestId('discard-wait')).toContainText('Discarding...');
    }
  }

  // Tap tiles until one has somebody to steal from. The robber only moves with the tick.
  const from = await me.getByTestId('board').getAttribute('data-robber');
  const tiles = me.getByTestId('target-hex');
  await expect(tiles).toHaveCount(18);
  const card = me.getByTestId('callout');
  for (let i = 0; i < 18; i += 1) {
    await tiles.nth(i).click({ force: true });
    await expect(tiles.nth(i)).toHaveAttribute('data-chosen', 'true');
    if ((await card.textContent())?.includes('You can steal from') === true) break;
  }
  await expect(card).toContainText('You can steal from');
  expect(await layoutProblems(me)).toEqual([]);
  await expect(me.getByTestId('board')).toHaveAttribute('data-robber', from ?? '');
  await Promise.all([
    ...pages.map((p) => expect(p.getByTestId('stolen')).toContainText('1 ')),
    card.getByRole('button', { name: TICK }).click(),
  ]);
  for (const p of pages) {
    await rested(p);
    await expect(p.getByTestId('board')).not.toHaveAttribute('data-robber', from ?? '');
    await expect(light(p)).toHaveCount(0);
  }
  expect(await cardsHeld(me)).toBe((kept.get(me) ?? 0) + 1);
  expect(await cardsHeld(other)).toBe((kept.get(other) ?? 0) - 1);
  await close();
});

test('two players trade: refused, changed, accepted and closed, then one trades with the bank', async ({
  browser,
}) => {
  test.slow();
  // A high limit: a seven must not take cards away from this story.
  const { host, guest, close } = await startGame(browser, { size: SMALL, fixedHand: 12 });
  const pages = [host, guest];
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  await expect
    .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()))
    .toBe(1);
  const me = (await turnIsMine(host).count()) > 0 ? host : guest;
  const other = me === host ? guest : host;
  await turnIsMine(me).click();
  await handleSeven(me);
  await rested(other);
  const held = async (p: Page, r: string) =>
    Number(await p.getByTestId(`hand-${r}`).locator('.count').textContent());

  // Tapping a resource starts a trade with it; out of turn it says why not.
  const dialog = me.getByRole('dialog');
  const message = me.getByTestId('trade-message');
  await other.getByRole('button', { name: /^Lumber: \d+\. Trade$/ }).click({ force: true });
  await expect(other.getByTestId('message')).toBeVisible();
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await me.getByRole('button', { name: /^Lumber: \d+\. Trade$/ }).click();
  await expect(me.getByTestId('give-lumber')).toContainText('−1');
  await expect(message).toHaveText('Choose what you get.');
  await me.getByRole('button', { name: 'Close', exact: true }).click();

  // An offer nobody can pay. The dialog says all along what is still missing.
  await me.getByRole('button', { name: 'Trade', exact: true }).click();
  await expect(message).toHaveText('Choose what you give.');
  await me.getByTestId('give-lumber').click();
  await expect(message).toHaveText('Choose what you get.');
  await me.getByTestId('get-lumber').click({ force: true });
  await expect(message).toContainText('give and get lumber');
  for (let i = 0; i < 12; i += 1) await me.getByTestId('get-ore').click();
  await expect(dialog).toBeInViewport({ ratio: 1 });
  // Nothing may need scrolling on the smallest phone.
  expect(
    await dialog.locator('.dialog-body').evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThanOrEqual(0);
  expect(await axeProblems(me)).toEqual([]);
  await me.getByRole('button', { name: 'Propose' }).click();
  await expect(message).toHaveText('Waiting for answers');
  expect(await axeProblems(me)).toEqual([]);

  // The other player gets a card beside the board, and cannot accept.
  const card = other.getByTestId('incoming-offer');
  await expect(card).toContainText("You don't have 12 ore");
  await expect(card).toBeInViewport({ ratio: 1 });
  expect(await layoutProblems(other)).toEqual([]);
  expect(await axeProblems(other)).toEqual([]);
  await card.getByRole('button', { name: 'Accept' }).click({ force: true });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Decline' }).click();
  await expect(card).toHaveCount(0);
  await expect(message).toHaveText('Nobody accepted. Adjust your offer.');

  // The refused offer comes back to be changed: all their brick for one lumber.
  await me.getByRole('button', { name: 'Change offer' }).click();
  for (let i = 0; i < 12; i += 1)
    await me.getByRole('button', { name: 'Put back one ore' }).click();
  const bricks = await held(other, 'brick');
  for (let i = 0; i < bricks; i += 1) await me.getByTestId('get-brick').click();
  const before = { brick: await held(me, 'brick'), lumber: await held(me, 'lumber') };
  await me.getByRole('button', { name: 'Propose' }).click();
  await card.getByRole('button', { name: 'Accept' }).click();
  await expect(card).toContainText('You accepted');

  // Closing the dialog keeps the offer; the Trade button says so.
  await expect(me.getByTestId('my-offer')).toContainText('Accepted');
  await me.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(me.getByTestId('offer-out')).toContainText('1 accepted');
  await me.getByRole('button', { name: /^Trade/ }).click();
  await me.getByRole('button', { name: /^Trade with (Ana|Ben)$/ }).click();
  await expect(dialog).toHaveCount(0);
  for (const p of pages)
    await expect(p.getByTestId('news').filter({ hasText: 'Traded with' })).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect.poll(() => held(me, 'brick')).toBe(before.brick + bricks);
  expect(await held(me, 'lumber')).toBe(before.lumber - 1);
  expect(await held(other, 'brick')).toBe(0);

  // Together they started with four brick and nobody spent any: enough for the bank.
  const [brick, ore] = [await held(me, 'brick'), await held(me, 'ore')];
  await me.getByRole('button', { name: 'Trade', exact: true }).click();
  await me.getByRole('radio', { name: 'Bank / Harbour' }).check();
  const give = me.getByRole('radio', { name: /^Give \d brick/ });
  const rate = Number(/\d/.exec((await give.getAttribute('aria-label')) ?? '')?.[0]);
  await give.check();
  await me.getByRole('radio', { name: /^Get 1 ore/ }).check();
  expect(await axeProblems(me)).toEqual([]);
  await me.getByRole('button', { name: `Trade ${rate} brick for 1 ore` }).click();
  await expect(dialog).toHaveCount(0);
  await expect(me.getByTestId('news').filter({ hasText: 'the bank' })).toBeVisible();
  await expect.poll(() => held(me, 'brick')).toBe(brick - rate);
  expect(await held(me, 'ore')).toBe(ore + 1);

  // With that ore a development card can be bought from the plus beside the stack; the cross spends nothing.
  const plus = me.getByRole('button', { name: 'Buy a development card' }).first();
  const question = me.getByTestId('buy');
  await plus.click();
  await expect(question).toBeInViewport({ ratio: 1 });
  expect(await axeProblems(me)).toEqual([]);
  await question.getByRole('button', { name: 'Not here' }).click();
  await expect(question).toHaveCount(0);
  expect(await held(me, 'ore')).toBe(ore + 1);
  await plus.click();
  await question.getByRole('button', { name: 'Buy a development card' }).click();
  await expect(question).toHaveCount(0);
  // The buyer sees the card for a moment; it goes to the stack by itself, without a tap.
  const bought = me.getByTestId('bought');
  await expect(bought).toContainText('You bought');
  const type = (await bought.locator('[data-card]').getAttribute('data-card')) ?? '';
  await expect(bought).toBeInViewport({ ratio: 1 });
  await expect(me.getByRole('button', { name: 'Your development cards: 1' })).toBeVisible();
  await expect(bought).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(() => held(me, 'ore')).toBe(ore);
  // The other player sees the number of cards in the stats under the pill, not which card it is.
  await other.getByRole('button', { name: 'Stats' }).click();
  await expect(other.getByTestId(/^stats-/)).toContainText('Dev cards 1');
  expect(await layoutProblems(other)).toEqual([]);
  expect(await axeProblems(other)).toEqual([]);
  await other.getByRole('button', { name: 'Stats' }).click();
  await expect(other.getByTestId(/^stats-/)).toHaveCount(0);

  // It cannot be played in the turn it was bought.
  const stack = me.getByRole('button', { name: 'Your development cards: 1' });
  const cards = me.getByTestId('dev-cards');
  await stack.click();
  await expect(cards).toContainText(type === 'victory_point' ? 'Hidden point' : 'Bought this turn');
  const play = me.getByTestId('play-row').getByRole('button', { name: 'Play', exact: true });
  await expect(play).toHaveAttribute('aria-disabled', 'true');
  // It can be chosen to read what it does, but not played.
  await cards.getByRole('radio').check({ force: true });
  await expect(me.getByTestId('play-row')).not.toContainText('Tap a card to choose it.');
  await expect(play).toHaveAttribute('aria-disabled', 'true');
  expect(await axeProblems(me)).toEqual([]);
  await me.getByRole('button', { name: 'Close', exact: true }).click();

  // The next turn it can. Which card it is differs from run to run, so each kind has its own ending.
  await me.getByRole('button', { name: 'End turn' }).click();
  await turnIsMine(other).click();
  await handleSeven(other);
  await other.getByRole('button', { name: 'End turn' }).click();
  await turnIsMine(me).click();
  await handleSeven(me);
  await rested(other);
  await stack.click();
  if (type === 'victory_point') {
    await expect(cards).toContainText('Hidden point');
    await close();
    return;
  }
  // A tap chooses the card, and only then can it be played.
  await expect(play).toHaveAttribute('aria-disabled', 'true');
  await cards.getByRole('radio').check({ force: true });
  await expect(play).not.toHaveAttribute('aria-disabled');
  await expect(me.getByRole('dialog')).toBeInViewport({ ratio: 1 });
  expect(await axeProblems(me)).toEqual([]);
  if (type === 'year_of_plenty' || type === 'monopoly') {
    // These ask for resources. Cancel goes back to the cards and plays nothing.
    await play.click();
    await me.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await play.click();
    await expect(me.getByRole('dialog')).toBeInViewport({ ratio: 1 });
    expect(await axeProblems(me)).toEqual([]);
  }
  const seen = expect(other.getByTestId('played')).toBeVisible();
  if (type === 'knight' || type === 'road_building') {
    // No question in between: straight on to the board.
    await Promise.all([seen, play.click()]);
    await expect(me.getByTestId('prompt')).toHaveText(
      type === 'knight' ? 'Move the Robber' : 'Place free roads: 2 left',
    );
  } else if (type === 'year_of_plenty') {
    const wool = await held(me, 'wool');
    await me.getByTestId('pick-wool').getByRole('button').first().click();
    await me.getByTestId('pick-wool').getByRole('button').first().click();
    await Promise.all([seen, me.getByRole('button', { name: 'Confirm' }).click()]);
    await expect.poll(() => held(me, 'wool')).toBe(wool + 2);
  } else {
    const [mine, theirs] = [await held(me, 'wool'), await held(other, 'wool')];
    await me.getByRole('radio', { name: 'Wool' }).check({ force: true });
    await Promise.all([seen, me.getByRole('button', { name: 'Take all wool' }).click()]);
    await expect.poll(() => held(me, 'wool')).toBe(mine + theirs);
    expect(await held(other, 'wool')).toBe(0);
  }
  await close();
});

test('the host sees a paused game with a Reconnect button when a player leaves', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser);
  await guest.getByRole('button', { name: 'Menu' }).click();
  await guest.getByRole('button', { name: 'Leave the game' }).click();
  // It asks first, so a slip of the finger does not stop everybody's game.
  await guest.getByRole('button', { name: 'Keep playing' }).click();
  await expect(host.getByTestId('pause')).toHaveCount(0);
  await guest.getByRole('button', { name: 'Menu' }).click();
  await guest.getByRole('button', { name: 'Leave the game' }).click();
  await guest.getByTestId('leave').getByRole('button', { name: 'Leave the game' }).click();
  await expect(host.getByTestId('pause')).toBeVisible({ timeout: 15_000 });
  await expect(host.getByTestId('pause')).toContainText('Ben');
  await host.getByRole('button', { name: 'Reconnect Ben' }).click();
  await expect(host.getByTestId('pairing-sheet')).toBeVisible();
  await close();
});

test('tells about a player and a tile, and says so when the host closes the game', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser, { size: SMALL });
  // A tap on a player opens their page, with a way to trade that says why it has to wait.
  // Who starts is random; whoever waits has no spots on the board that a tap could hit instead.
  const spots = (page: Page) => page.getByTestId('target-vertex').count();
  await expect.poll(async () => (await spots(host)) + (await spots(guest))).toBeGreaterThan(0);
  const [waiting, name] = (await spots(host)) > 0 ? [guest, 'Ana'] : [host, 'Ben'];
  await waiting.getByTestId('opponents').getByRole('button', { name }).click();
  const page = waiting.getByRole('dialog');
  await expect(page.getByTestId('player')).toContainText('0 points');
  await page.getByRole('button', { name: `Trade with ${name}` }).click({ force: true });
  await expect(page.getByRole('status')).toHaveText('Not your turn.');
  await expect(page).toBeInViewport({ ratio: 1 });
  expect(await axeProblems(waiting)).toEqual([]);
  await waiting.getByRole('button', { name: 'Close', exact: true }).click();

  // A tap on a tile tells what it gives; the same tile again, or Escape, closes the card.
  const board = await waiting.getByTestId('board').boundingBox();
  if (board === null) throw new Error('no board');
  const card = waiting.getByTestId('tile-info');
  let at = { x: 0, y: 0 };
  for (let x = 200; x < 420 && !(await card.isVisible()); x += 12) {
    at = { x: board.x + x, y: board.y + board.height / 2 };
    await waiting.mouse.click(at.x, at.y);
  }
  await expect(card).toContainText(/rolls|Gives nothing/);
  await expect(waiting.getByTestId('board').locator('[data-look="info"]')).toHaveCount(1);
  expect(await layoutProblems(waiting)).toEqual([]);
  expect(await axeProblems(waiting)).toEqual([]);
  await waiting.mouse.click(at.x, at.y);
  await expect(card).toHaveCount(0);

  // The host ends it for everybody: the guest is told over the board, and can go home.
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: 'Close the game' }).click();
  await expect(host.getByTestId('leave')).toContainText('It is saved');
  await host.getByTestId('leave').getByRole('button', { name: 'Close the game' }).click();
  await expect(guest.getByTestId('closed')).toContainText('The host closed the game.', {
    timeout: 15_000,
  });
  expect(await axeProblems(guest)).toEqual([]);
  await guest.getByTestId('closed').getByRole('button', { name: 'Home' }).click();
  await expect(guest.getByRole('button', { name: 'Host a game' })).toBeVisible();
  await close();
});

/** Controls that leave the screen or cover each other. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
    const boxes = [...document.querySelectorAll('[data-board-avoid], .callout')]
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
  await expect(guest.getByTestId('harbour').filter({ hasText: '3:1 harbour' })).toHaveCount(4);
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

test('the turn timer rolls by itself, both see it, and both phones play the sounds', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser, { size: SMALL, timer: true });
  const pages = [host, guest];
  for (const p of pages) await expect(p.getByTestId('turn-timer')).toBeVisible();
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  for (const p of pages) {
    expect(await layoutProblems(p)).toEqual([]);
    // Both opened the menus with taps, so both may play; eight pieces have landed since.
    const played = () => p.evaluate(() => Number(Reflect.get(window, 'soundsPlayed')));
    await expect.poll(played).toBeGreaterThan(8);
  }
  const before = await guest.evaluate(() => Number(Reflect.get(window, 'soundsPlayed')));
  // Nobody touches anything: after 7 seconds the dice roll.
  for (const p of pages) await expect(p.getByTestId('last-roll')).toBeAttached({ timeout: 12_000 });
  await expect
    .poll(() => guest.evaluate(() => Number(Reflect.get(window, 'soundsPlayed'))))
    .toBeGreaterThan(before);
  for (const p of pages) await expect(p.getByTestId('turn-timer').first()).toBeAttached();

  // Turned off, this phone is silent. (Nobody holds enough cards yet for a 7 to open a dialog.)
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: 'Sound: on' }).click();
  await expect(host.getByRole('button', { name: 'Sound: off' })).toBeVisible();
  const quiet = await host.evaluate(() => Number(Reflect.get(window, 'soundsPlayed')));
  await host.getByRole('button', { name: 'Resume' }).click();
  await host.waitForTimeout(300);
  expect(await host.evaluate(() => Number(Reflect.get(window, 'soundsPlayed')))).toBe(quiet);
  await close();
});

test('a won game shows the winner to both, and the summary explains it page by page', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  // Two settlements are two points, and the starting cards pay for a road and a third one: a win in one turn.
  const { host, guest, close } = await startGame(browser, {
    size: SMALL,
    fixedHand: 12,
    target: 3,
  });
  const pages = [host, guest];
  const placed: Placed[] = [];
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i, placed), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
  await expect
    .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()))
    .toBe(1);
  const winner = (await turnIsMine(host).count()) > 0 ? host : guest;
  await turnIsMine(winner).click();
  await handleSeven(winner);

  // The road to build goes on from one of the winner's own, to a corner with nobody on it or next to it.
  const { edgeVertices, vertexNeighbours } = topology();
  const ends = (id: string): string[] => edgeVertices[id] ?? [];
  const taken = new Set(placed.filter((x) => x.kind === 'target-vertex').map((x) => x.id));
  const roads = placed.filter((x) => x.kind === 'target-edge');
  const reached = new Set<string>(
    roads.filter((x) => x.page === winner).flatMap((x) => ends(x.id)),
  );
  const free = (v: string) => [v, ...(vertexNeighbours[v] ?? [])].every((x) => !taken.has(x));
  const offered = await winner
    .getByTestId('target-edge')
    .evaluateAll((all) => all.map((el) => el.getAttribute('data-id') ?? ''));
  const road = offered.find((id) =>
    ends(id).some(
      (from) =>
        reached.has(from) && !taken.has(from) && ends(id).every((to) => to === from || free(to)),
    ),
  );
  expect(road).toBeDefined();
  const build = async (target: string) => {
    await winner.locator(target).first().click({ force: true });
    await winner.getByTestId('callout').getByRole('button', { name: TICK }).click();
  };
  await build(`[data-id="${road ?? ''}"]`);
  await build('[data-testid="target-vertex"]');

  const [name, other] = winner === host ? ['Ana', guest] : ['Ben', host];
  await expect(winner.getByTestId('end').getByRole('heading')).toHaveText('You win!');
  await expect(other.getByTestId('end').getByRole('heading')).toHaveText(`${name} wins!`);
  for (const p of pages) {
    const end = p.getByTestId('end');
    const more = end.getByRole('button', { name: 'See summary' });
    await expect(more).toBeInViewport({ ratio: 1 });
    expect(await axeProblems(p)).toEqual([]);
    await more.click();
    const summary = p.getByTestId('summary');
    for (const [tab, shown] of [
      ['Points', 'final-points'],
      ['Race', 'points-chart'],
      ['Dice', 'dice-chart'],
      ['Cards', 'received'],
      ['Robber', 'losses'],
      ['Dev cards', 'bought-cards'],
      ['Builds', 'built'],
    ] as const) {
      await summary.getByRole('radio', { name: tab, exact: true }).check();
      await expect(summary.getByTestId(shown)).toBeVisible();
      // Everything fits on a small phone held sideways: nothing to scroll.
      const hidden = await summary
        .locator('.dialog-body')
        .evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]);
      expect(hidden, tab).toEqual([0, 0]);
      // Colours are only right once the page has faded in.
      await summary.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((x) => x.finished)).then(() => null),
      );
      expect(await axeProblems(p), tab).toEqual([]);
    }
    await summary.getByRole('radio', { name: 'Points', exact: true }).check();
    const first = summary.getByTestId('final-points').locator('[data-first="true"]');
    await expect(first).toContainText(name);
    await expect(first).toContainText('3 points');
    await summary.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(end).toBeVisible();
  }

  // The game counts on both phones at once (D-081), and is still there when the app is opened again.
  for (const p of pages) {
    const [me, wins] = p === host ? ['Ana', winner === host] : ['Ben', winner === guest];
    const score = `${me}${wins ? '1 : 0' : '0 : 1'}${p === host ? 'Ben' : 'Ana'}`;
    const line = p.getByTestId('running-score');
    await expect(line).toContainText(score);
    await expect(line).toBeInViewport({ ratio: 1 });
    await line.click();
    const board = p.getByTestId('leaderboard');
    await expect(board.getByTestId('last-games').locator('li')).toHaveCount(1);
    await expect(board.getByTestId('last-games')).toContainText(`${name} won`);
    expect(await axeProblems(p)).toEqual([]);
    await board.getByRole('button', { name: 'Back' }).click();
    await expect(p.getByTestId('end')).toBeVisible();
    await p.reload();
    await expect(p.getByLabel('Your name')).toHaveValue(me);
    await expect(p.getByRole('button', { name: 'Leaderboard' })).toContainText(score);
  }
  await close();
});
