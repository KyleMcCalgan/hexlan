import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { prefer3D } from './board';
import { inRules, timerOff } from './rules';
import { hostGame, joinGame } from './home';

// A game between two pages, and what the specs that play it have in common.

export const PORTRAIT = { width: 390, height: 844 };
export const LANDSCAPE = { width: 844, height: 390 };
export const SMALL = { width: 640, height: 360 };

interface Options {
  /** Everybody starts with 8 cards; the number is the discard limit. */
  fixedHand?: number;
  /** Switches the friendly robber off, which with two players keeps off both until one has 3 points. */
  robberAnywhere?: boolean;
  /** Hides the tiles and the numbers (D-129). */
  fog?: boolean;
  /** Points to win, when the usual number would take too long. */
  target?: number;
  size?: { width: number; height: number };
  /** Makes the guest's browser refuse WebGL, as an old or broken graphics driver would. */
  guestWithoutWebGl?: boolean;
  touch?: boolean;
  /** Keeps the turn timer on; elsewhere it would play while a test is still looking. */
  timer?: boolean;
  /** Leaves the choice of board as a new phone has it; elsewhere both have chosen 3D (see board.ts). */
  flatBoard?: boolean;
}

/** Pastes a code. The text box is folded away where there is a camera to scan with. */
async function pasteCode(page: Page, testId: string, text: string): Promise<void> {
  const box = page.getByTestId(testId);
  if (!(await box.isVisible())) await page.getByText('Use text instead').click();
  await box.fill(text);
}

/** Two browsers pair by pasted text and start a game. */
export async function startGame(browser: Browser, options: Options = {}) {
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
  if (options.flatBoard !== true) for (const c of [hostCtx, guestCtx]) await prefer3D(c);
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
      // Counts the sounds that really start, for the test of the sound effects, and notes which they are.
      const names: string[] = [];
      Reflect.set(window, 'soundNames', names);
      const read = Reflect.get(
        Response.prototype as object,
        'arrayBuffer',
      ) as () => Promise<ArrayBuffer>;
      Reflect.set(Response.prototype, 'arrayBuffer', async function (this: Response) {
        const data = await read.apply(this);
        Reflect.set(data, 'soundName', /sounds\/([\w-]+)\.mp3/.exec(this.url)?.[1]);
        return data;
      });
      const audio = BaseAudioContext.prototype;
      const decode = Reflect.get(audio as object, 'decodeAudioData') as (
        data: ArrayBuffer,
      ) => Promise<AudioBuffer>;
      Reflect.set(audio, 'decodeAudioData', async function (this: unknown, data: ArrayBuffer) {
        const name = Reflect.get(data, 'soundName') as unknown;
        const buffer = await decode.apply(this, [data]);
        Reflect.set(buffer, 'soundName', name);
        return buffer;
      });
      const prototype = AudioBufferSourceNode.prototype;
      const original = Reflect.get(prototype, 'start') as (...args: unknown[]) => void;
      Reflect.set(window, 'soundsPlayed', 0);
      Reflect.set(prototype, 'start', function (this: AudioBufferSourceNode, ...args: unknown[]) {
        Reflect.set(window, 'soundsPlayed', Number(Reflect.get(window, 'soundsPlayed')) + 1);
        if (this.buffer !== null)
          names.push(String(Reflect.get(this.buffer, 'soundName') as unknown));
        original.apply(this, args);
      });
    });
  await host.goto('about:blank');
  const webrtc = await host.evaluate(() => typeof RTCPeerConnection !== 'undefined');
  test.skip(!webrtc, 'no RTCPeerConnection here');

  await host.goto('./');
  await hostGame(host, 'Ana');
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
  if (options.robberAnywhere === true)
    await inRules(host, 'robber', (d) =>
      d.getByRole('switch', { name: 'Friendly Robber' }).uncheck(),
    );
  if (options.fog === true)
    await inRules(host, 'board', async (d) => {
      await d.getByRole('switch', { name: 'Hidden tiles' }).check();
      await d.getByRole('switch', { name: 'Hidden numbers' }).check();
    });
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
  await joinGame(guest, 'Ben');
  await pasteCode(guest, 'offer-input', offer);
  const answer = await guest.getByTestId('code-text').inputValue();
  await pasteCode(host, 'answer-input', answer);
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await host.getByRole('checkbox', { name: 'Ready' }).click();
  await guest.getByRole('checkbox', { name: 'Ready' }).click();
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(host.getByTestId('game')).toBeVisible();
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  // Set up upright, then sideways unless a test asks for another size.
  for (const p of [host, guest]) {
    await expect(p.getByTestId('board')).toBeVisible();
    await p.setViewportSize(options.size ?? LANDSCAPE);
  }
  // Only the 3D board takes a moment to be ready.
  if (options.flatBoard !== true)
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
export async function pieceCount(page: Page): Promise<number> {
  return page.getByTestId('board').evaluate((el) => {
    if (el.dataset.renderer === 'flat') {
      const drawn = '[data-testid="road"], [data-testid="settlement"], [data-testid="city"]';
      return document.querySelectorAll(drawn).length;
    }
    return Number(el.dataset.roads) + Number(el.dataset.settlements) + Number(el.dataset.cities);
  });
}

export const TICK = /^(Place|Build|Move) (a|the) /;

export interface Placed {
  page: Page;
  kind: 'target-vertex' | 'target-edge';
  id: string;
}

/** Chooses a spot and confirms it with the tick, on whichever page has spots; false when none is offered. */
export async function placeOne(pages: Page[], k: number, placed: Placed[] = []): Promise<boolean> {
  for (const page of pages) {
    for (const kind of ['target-vertex', 'target-edge'] as const) {
      const spots = page.getByTestId(kind);
      const n = await spots.count();
      if (n > 0) {
        let nth = (k * 7) % n;
        // A corner with only the desert brings no cards, and some tests wait for them.
        for (let i = 1; i < n; i += 1) {
          if ((await spots.nth(nth).getAttribute('aria-label'))?.endsWith('beside Desert') !== true)
            break;
          nth = (nth + 1) % n;
        }
        const spot = spots.nth(nth);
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
export async function rested(page: Page): Promise<void> {
  await expect(page.getByTestId('last-roll')).toBeAttached();
  await expect(page.getByTestId('game')).toHaveAttribute('data-show', 'none', { timeout: 10_000 });
}

/** After a roll: moves the robber and steals when a 7 asks for it. */
export async function handleSeven(page: Page): Promise<void> {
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

export const turnIsMine = (page: Page) => page.getByRole('button', { name: 'Roll dice' });

/** All cards in the player's hand, as the tokens show them. */
export async function cardsHeld(page: Page): Promise<number> {
  const counts = await page.getByTestId('hand').locator('.count').allTextContents();
  return counts.reduce((sum, n) => sum + Number(n), 0);
}

/** Controls that leave the screen or cover each other. */
export async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
    const boxes = [...document.querySelectorAll('[data-board-avoid], .callout')]
      .filter((el) => getComputedStyle(el).visibility === 'visible')
      .map((el) => ({
        el,
        name: el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? el.className,
        box: el.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0);
    for (const [i, a] of boxes.entries()) {
      if (a.box.left < 0 || a.box.top < 0 || a.box.right > innerWidth || a.box.bottom > innerHeight)
        out.push(`${a.name} is off the screen`);
      for (const b of boxes.slice(i + 1)) {
        // The hand and the title inside an upright sheet are part of it.
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (x > 1 && y > 1) out.push(`${a.name} covers ${b.name}`);
      }
    }
    return out;
  });
}

export async function axeProblems(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`);
}
