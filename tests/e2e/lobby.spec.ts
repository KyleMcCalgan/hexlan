import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test, type Page } from '@playwright/test';
import { inRules, pickStyle } from './support/rules';
import { pair } from './support/two-players';
import { enterName, hostGame, joinGame, openPlay, playCard } from './support/home';

test.describe.configure({ mode: 'serial' });

/**
 * The S1-M4 placeholder UI end to end: two browser contexts on one machine create a lobby, pair by
 * pasting text (no camera), set rules, ready up and start. This uses the browser's real
 * RTCPeerConnection but proves nothing about phones, hotspots or Wi-Fi (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

async function hasWebRtc(page: Page): Promise<boolean> {
  await page.goto('about:blank');
  return page.evaluate(() => typeof RTCPeerConnection !== 'undefined');
}

/** Pastes a code. The text box is folded away where there is a camera to scan with. */
async function pasteCode(page: Page, testId: string, text: string): Promise<void> {
  const box = page.getByTestId(testId);
  if (!(await box.isVisible())) await page.getByText('Use text instead').click();
  await box.fill(text);
}

// Two separate browser contexts only connect in Chromium. In Playwright's WebKit on Linux CI the data
// channel never opened between contexts (the single-page loopback in webrtc.spec.ts does). Not
// investigated; consistent with risk R-02 (mDNS-hidden candidates). A real-device result decides.
const PAIRING_SKIP = 'two-context WebRTC pairing is only exercised in Chromium (see R-02)';

test('two players pair by text, set rules, ready up and start', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const hostCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  test.skip(!(await hasWebRtc(host)), `${info.project.name} here has no RTCPeerConnection`);

  const problems: string[] = [];
  for (const page of [host, guest]) {
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') problems.push(m.text());
    });
  }

  // Host: name and create. A new lobby is for two, with their own rules (D-080).
  await host.goto('./');
  await hostGame(host, 'Ana');
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await expect(host.getByRole('radio', { name: '2', exact: true })).toBeChecked();
  const target = host.getByRole('group', { name: 'Points to win' });
  await target.getByRole('button', { name: 'Decrease' }).click();
  await expect(target.locator('output')).toHaveText('14');
  await host.getByRole('button', { name: 'Done' }).click();
  await expect(host.getByTestId('rules-summary')).toHaveText('2 players, 14 points to win');

  // Host: add a player and read the offer text.
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  expect(offer.length).toBeGreaterThan(20);
  await expect(host.getByTestId('qr-code')).toBeVisible();

  // Guest: name, paste the offer, read the answer.
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pasteCode(guest, 'offer-input', offer);
  await expect(guest.getByTestId('qr-code')).toBeVisible();
  const answer = await guest.getByTestId('code-text').inputValue();

  // Host: paste the answer. Nothing else to tap: both land in the lobby.
  await pasteCode(host, 'answer-input', answer);
  await expect(guest.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await expect(host.getByTestId('seat-s1')).toContainText('Ben');
  await expect(guest.getByTestId('seat-s0')).toContainText('Ana');
  await expect(guest.getByTestId('rules-summary')).toHaveText('2 players, 14 points to win');

  // The client sees the rules but cannot change them.
  await guest.getByRole('button', { name: 'View the rules' }).click();
  await expect(guest.getByText('Only the host can change these.')).toBeVisible();
  await expect(guest.getByTestId('rules')).toContainText('Points to win14');
  await expect(guest.getByTestId('rules').getByRole('group').getByRole('button')).toHaveCount(0);
  await expect(guest.getByRole('button', { name: 'Reset' })).toHaveCount(0);
  await expect(guest.locator('input')).toHaveCount(0);
  await inRules(guest, 'robber', async (d) => {
    await expect(d).toContainText('Discard limit on a 79');
    await expect(d.locator('input')).toHaveCount(0);
  });
  await guest.getByRole('button', { name: 'Back' }).click();

  // Start is blocked until both are ready, and the reason is shown.
  await expect(host.getByTestId('start-blockers')).toContainText('not ready');
  await host.getByRole('checkbox', { name: 'Ready' }).click();
  await guest.getByRole('checkbox', { name: 'Ready' }).click();
  await expect(host.getByTestId('start-blockers')).toHaveCount(0);
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(host.getByTestId('game')).toBeVisible();
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 15_000 });

  expect(problems).toEqual([]);
  await hostCtx.close();
  await guestCtx.close();
});

/** Gives the page a camera that sees whatever was last held in front of it with `hold`. */
async function fakeCamera(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 720;
    const ctx = canvas.getContext('2d');
    let seen: ImageBitmap | null = null;
    Reflect.set(window, 'hold', async (bytes: number[]) => {
      seen = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
    });
    setInterval(() => {
      if (ctx === null) return;
      ctx.fillStyle = '#777';
      ctx.fillRect(0, 0, 720, 720);
      if (seen !== null) ctx.drawImage(seen, 110, 110, 500, 500);
    }, 50);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.resolve(canvas.captureStream(20)) },
    });
  });
}

/** Holds the code on one screen in front of the camera of the other. */
async function hold(from: Page, to: Page): Promise<void> {
  const png = await from.getByTestId('qr-code').screenshot();
  await to.evaluate(
    (bytes) => (Reflect.get(window, 'hold') as (b: number[]) => Promise<void>)(bytes),
    [...png],
  );
}

test('scanning goes on by itself: no tap between showing the host code and the lobby', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const [host, guest] = await Promise.all(
    [0, 1].map(async () => {
      const page = await (
        await browser.newContext({ viewport: { width: 390, height: 844 } })
      ).newPage();
      await fakeCamera(page);
      await page.goto('./');
      return page;
    }),
  );
  if (host === undefined || guest === undefined) throw new Error('no pages');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  await joinGame(guest, 'Ben');

  // From here on nobody touches a screen.
  await expect(guest.getByTestId('scan-video')).toBeVisible();
  // The code and the camera of the host are on the screen together.
  await expect(host.getByTestId('qr-code')).toBeInViewport({ ratio: 1 });
  await expect(host.getByTestId('scan-video')).toBeInViewport({ ratio: 1 });
  await hold(host, host); // the wrong code: it says so and keeps looking
  await expect(host.getByTestId('scan-status')).toContainText("joining phone's code");
  await hold(host, guest);
  await expect(guest.getByRole('heading', { name: '2. Show this to the host' })).toBeVisible({
    timeout: 15_000,
  });
  await hold(guest, host);
  for (const page of [host, guest]) {
    await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('seat-s1')).toContainText('Ben');
  }

  // The tick is a checkbox in the own row only, and everybody sees it.
  await expect(guest.getByRole('checkbox')).toHaveCount(1);
  await guest.getByRole('checkbox', { name: 'Ready' }).click();
  await expect(guest.getByRole('checkbox', { name: 'Ready' })).toBeChecked();
  await expect(host.getByTestId('seat-s1')).not.toContainText('Not ready');
  await guest.getByRole('checkbox', { name: 'Ready' }).click();
  await expect(host.getByTestId('seat-s1')).toContainText('Not ready');
  await host.context().close();
  await guest.context().close();
});

// Two phones on a network that keeps them apart (PF-30): the guest never learns where the host is, and is
// gone before the host tries.
test('a host who hears nothing at all is told what to do', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'chromium', 'uses Chromium camera flags');
  test.setTimeout(90_000);
  // With a camera the browser shows real addresses, which can be tried after the guest has gone.
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--use-fake-device-for-media-stream'],
  });
  const context = await browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    permissions: ['camera'],
    viewport: { width: 360, height: 640 },
  });
  const [host, guest] = [await context.newPage(), await context.newPage()];
  await guest.addInitScript(() => {
    const prototype = RTCPeerConnection.prototype;
    const original = Reflect.get(prototype, 'setRemoteDescription') as (d: object) => Promise<void>;
    Reflect.set(prototype, 'setRemoteDescription', function (this: unknown, d: { sdp: string }) {
      return original.apply(this, [{ ...d, sdp: d.sdp.replace(/a=candidate:.*\r\n/g, '') }]);
    });
  });
  await host.goto('./');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  await host.getByText('Use text instead').click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pasteCode(guest, 'offer-input', offer);
  await guest.getByText('Send it as text instead').click();
  const answer = await guest.getByTestId('code-text').inputValue();
  await guest.close();
  await host.bringToFront();
  await host.getByTestId('answer-input').fill(answer);
  await expect(host.getByRole('alert')).toContainText('cannot reach each other', {
    timeout: 25_000,
  });
  await expect(host.getByTestId('connection-report')).toContainText('0 answered, 0 heard');
  await expect(host.getByRole('button', { name: 'Try again' })).toBeInViewport();
  if (process.env.SHOT !== undefined) await host.screenshot({ path: process.env.SHOT });
  await browser.close();
});

test('a client sees the host close the lobby', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const hostCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  test.skip(!(await hasWebRtc(host)), `${info.project.name} here has no RTCPeerConnection`);

  await host.goto('./');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pasteCode(guest, 'offer-input', offer);
  const answer = await guest.getByTestId('code-text').inputValue();
  await pasteCode(host, 'answer-input', answer);
  await expect(guest.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });

  // The phone's back button asks the same question as the red button, and takes it away again (D-103).
  const question = host.getByTestId('close-lobby');
  await host.goBack();
  await expect(question).toBeVisible();
  await host.goBack();
  await expect(question).toHaveCount(0);
  await host.getByRole('button', { name: 'Close the lobby' }).click();
  await question.getByRole('button', { name: 'Keep it open' }).click();
  await expect(guest.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  await host.getByRole('button', { name: 'Close the lobby' }).click();
  await question.getByRole('button', { name: 'Close the lobby' }).click();
  await expect(guest.getByText('The host closed the game.')).toBeVisible({ timeout: 15_000 });
  await guest.getByRole('button', { name: 'Back to the home screen' }).click();
  await expect(playCard(guest)).toBeVisible();
  await hostCtx.close();
  await guestCtx.close();
});

test('lobby, pairing, rules and join screens fit a 360 x 640 phone and pass an accessibility scan', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 } });
  const page = await ctx.newPage();
  const noOverflow = async (): Promise<void> => {
    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(wider).toBe(false);
  };
  const tallEnough = async (): Promise<void> => {
    const small = await page
      .locator(
        'button:visible, summary:visible, .ready-mine:visible, .tile:visible, .swatch:visible, .paint-any:visible, .switch-row:visible, input[type=text]:visible',
      )
      .evaluateAll((nodes) =>
        nodes
          .map((n) => ({ text: n.textContent, box: n.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 47.5 || box.height < 47.5)
          .map(({ text }) => text),
      );
    expect(small).toEqual([]);
  };
  const noViolations = async (): Promise<void> => {
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`)).toEqual([]);
  };

  await page.goto('./');
  await enterName(page, 'Ana');
  await noOverflow();
  await tallEnough();
  await openPlay(page);
  await noOverflow();
  await tallEnough();
  await noViolations();
  await joinGame(page);
  await expect(page.getByRole('heading', { name: 'Join a game' })).toBeVisible();
  await noOverflow();
  await noViolations();
  await page.getByRole('button', { name: 'Back' }).click();

  await hostGame(page);
  await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  await noOverflow();
  await noViolations();

  await page.getByRole('button', { name: 'Rules and options' }).click();
  await expect(page.getByRole('heading', { name: 'Rules and options' })).toBeVisible();
  await noOverflow();
  await noViolations();
  await inRules(page, 'start', async (d) => {
    await d.getByRole('radio', { name: 'Fixed hand' }).check();
    await noOverflow();
    await noViolations();
    await tallEnough();
  });
  await page.getByRole('button', { name: 'Done' }).click();

  await page.getByTestId('seat-s0').getByRole('button').click();
  await expect(page.getByTestId('seat-dialog')).toBeInViewport({ ratio: 1 });
  await noViolations();
  await tallEnough();
  await page.getByTestId('seat-dialog').getByRole('button', { name: 'Close' }).click();

  // Windows WebKit has no RTCPeerConnection, so no offer can be made there.
  if (await hasWebRtc(await ctx.newPage())) {
    await page.getByRole('button', { name: 'Add a player' }).click();
    await expect(page.getByTestId('pairing-sheet')).toBeVisible();
    await noOverflow();
    await noViolations();
    await tallEnough();
    // The code uses nearly the whole width of the phone.
    expect((await page.getByTestId('qr-code').boundingBox())?.width).toBeGreaterThan(300);
    // The host can reconnect a player in the middle of a landscape game: the whole code must be on the screen.
    await page.setViewportSize({ width: 640, height: 360 });
    await noOverflow();
    await noViolations();
    const scan = page.getByTestId('scan-panel');
    expect((await scan.boundingBox())?.x).toBeGreaterThan(300);
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await expect(page.getByTestId('qr-code')).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Make the code bigger' }).click();
    for (const part of [
      page.getByTestId('qr-big').getByTestId('qr-code'),
      page.getByTestId('qr-big').getByRole('button', { name: 'Close' }),
    ]) {
      await expect(part).toBeInViewport({ ratio: 1 });
    }
  }
  await ctx.close();
});

test('a code is checked before it is used, and the QR can be enlarged', async ({
  browser,
}, info) => {
  test.skip(
    info.project.name !== 'chromium',
    'two-context WebRTC pairing is Chromium-only (see R-02)',
  );
  const hostCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();

  await host.goto('./');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();

  // The QR can be made bigger and closed again.
  await host.getByRole('button', { name: 'Make the code bigger' }).click();
  await expect(host.getByTestId('qr-big')).toBeVisible();
  await host.getByTestId('qr-big').getByRole('button', { name: 'Close' }).click();
  await expect(host.getByTestId('qr-big')).toHaveCount(0);

  // The joining phone: rubbish is refused with a reason, the real host code is recognised.
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pasteCode(guest, 'offer-input', 'hello there');
  await expect(guest.getByTestId('text-check')).toContainText('not a Hexlan code');
  await expect(guest.getByRole('heading', { name: 'Join a game' })).toBeVisible();
  await expect(guest.getByTestId('qr-code')).toHaveCount(0); // nothing was joined

  await pasteCode(guest, 'offer-input', offer.slice(0, offer.length - 12));
  await expect(guest.getByTestId('text-check')).toContainText('damaged or cut off');

  await pasteCode(guest, 'offer-input', offer);
  await expect(guest.getByTestId('qr-code')).toBeVisible();

  // The host's box: the host's own code is the wrong kind of code here.
  await pasteCode(host, 'answer-input', offer);
  await expect(host.getByTestId('text-check')).toContainText("joining phone's code");
  await pasteCode(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await hostCtx.close();
  await guestCtx.close();
});

test('the host renames and recolours a seat, and removes a player', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const hostCtx = await browser.newContext({ viewport: { width: 360, height: 640 } });
  const guestCtx = await browser.newContext({ viewport: { width: 360, height: 640 } });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  await host.goto('./');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pasteCode(guest, 'offer-input', offer);
  await pasteCode(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });

  // The guest changes their own seat and cannot open the host's.
  await expect(guest.getByTestId('seat-s0')).toContainText('Ana');
  await expect(guest.getByTestId('seat-s0').getByRole('button')).toHaveCount(0);
  await expect(guest.getByRole('button', { name: 'Start the game' })).toHaveCount(0);
  await guest.getByTestId('seat-s1').getByRole('button').click();
  await guest.getByTestId('seat-dialog').getByLabel('Name').fill('Benny');
  await guest.getByRole('button', { name: 'Save name' }).click();
  await expect(guest.getByTestId('seat-dialog')).toHaveCount(0);
  await expect(host.getByTestId('seat-s1')).toContainText('Benny');

  // The host changes it too. A colour somebody has cannot be chosen.
  await host.getByTestId('seat-s1').getByRole('button').click();
  const dialog = host.getByTestId('seat-dialog');
  await expect(dialog.getByRole('radio', { name: /Ana/ })).toBeDisabled();
  await dialog.getByRole('radio', { name: 'White' }).check();
  await expect(guest.getByTestId('seat-s1')).toContainText('White');
  await expect(guest.getByRole('button', { name: 'Remove' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(host.getByTestId('seat-s1')).toContainText('Add a player');
  await expect(guest.getByText('The host removed you from the game.')).toBeVisible();
  await hostCtx.close();
  await guestCtx.close();
});

test('the host sets what harbours ask, and only rates that make sense are offered', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await hostGame(page, 'Ana');
  await page.getByRole('button', { name: 'Rules and options' }).click();
  await page.getByTestId('rules-trade').click();
  const any = page.getByRole('group', { name: 'Harbours for any resource' });
  const one = page.getByRole('group', { name: 'Harbours for one resource' });
  const rate = (group: typeof any, n: number) => group.getByRole('radio', { name: `${n}:1` });
  await expect(rate(any, 3)).toBeChecked();
  await expect(rate(one, 2)).toBeChecked();
  await expect(rate(one, 4)).toHaveCount(0);

  const close = page.getByTestId('rules-dialog').getByRole('button', { name: 'Close' });
  await close.click();
  await pickStyle(page, 'Busy harbours');
  await page.getByTestId('rules-trade').click();
  await expect(rate(any, 2)).toBeChecked();
  await expect(rate(one, 1)).toBeChecked();

  // Harbours are never worse than the bank, nor one for a single resource worse than one for any.
  await rate(any, 4).check();
  await rate(one, 4).check();
  await rate(page.getByRole('group', { name: 'Two-player bank rate' }), 3).check();
  await expect(rate(any, 3)).toBeChecked();
  await expect(rate(one, 3)).toBeChecked();
  await expect(rate(any, 4)).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  const wider = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(wider).toBe(false);
});

test('the switches answer a tap on the switch itself, and points to win go from 3 to 20', async ({
  page,
}) => {
  await page.goto('./');
  await hostGame(page, 'Ana');
  await page.getByRole('button', { name: 'Rules and options' }).click();
  await page.getByRole('radio', { name: '4', exact: true }).check();
  for (const [group, name] of [
    ['robber', 'Friendly Robber'],
    ['trade', 'Player trading'],
  ] as const) {
    await page.getByTestId(`rules-${group}`).click();
    const toggle = page.getByRole('switch', { name });
    const was = await toggle.isChecked();
    // The drawn switch at the right end, where a finger goes, and not the middle of the row.
    const row = await toggle.boundingBox();
    if (row === null) throw new Error('no switch');
    const tap = () => page.mouse.click(row.x + row.width - 40, row.y + row.height / 2);
    await tap();
    await expect(toggle).toBeChecked({ checked: !was });
    await tap();
    await expect(toggle).toBeChecked({ checked: was });
    await page.getByTestId('rules-dialog').getByRole('button', { name: 'Close' }).click();
  }

  const points = page.getByRole('group', { name: 'Points to win' });
  await expect(points.getByRole('status')).toHaveText('10');
  for (let n = 9; n >= 3; n -= 1) {
    await points.getByRole('button').first().click();
    await expect(points.getByRole('status')).toHaveText(String(n));
  }
  await points.getByRole('button').first().click();
  await expect(points.getByRole('status')).toHaveText('3');

  // Rules the host has changed stay when the number of players changes.
  await page.getByRole('radio', { name: '2', exact: true }).check();
  // The bank asks for 4 cards, also with two players, and the discard limit says what is safe.
  await inRules(page, 'trade', async (d) => {
    const bank = d.getByRole('group', { name: 'Two-player bank rate' });
    await expect(bank.getByRole('radio', { name: '4:1' })).toBeChecked();
  });
  await inRules(page, 'robber', (d) =>
    expect(d.getByText('7 cards are safe. With 8 or more')).toBeVisible(),
  );
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('rules-summary')).toHaveText('2 players, 3 points to win');
});

/** Ana hosts and Ben joins, both on a small phone. */
async function anaAndBen(host: Page, guest: Page): Promise<void> {
  await host.goto('./');
  await hostGame(host, 'Ana');
  await host.getByRole('button', { name: 'Add a player' }).click();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pair(host, guest);
  await expect(guest.getByTestId('seat-s1')).toContainText('Ben', { timeout: 30_000 });
  await expect(host.getByTestId('seat-s1')).toContainText('Ben', { timeout: 30_000 });
}

test('any colour can be picked, and one too close to another player has a way out', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const options = { viewport: { width: 360, height: 640 } };
  const hostCtx = await browser.newContext(options);
  const guestCtx = await browser.newContext(options);
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  await anaAndBen(host, guest);

  // A ready-made colour: one tap, and the other phone sees it.
  await guest.getByTestId('seat-s1').getByRole('button').click();
  const dialog = guest.getByTestId('seat-dialog');
  await expect(dialog.getByRole('radio', { name: 'Blue (Ana)' })).toBeDisabled();
  await dialog.getByRole('radio', { name: 'Teal' }).click(); // ticked once the host agrees
  await expect(host.getByTestId('seat-s1')).toContainText('Teal');

  // Any colour: drag in the square to Ana's blue.
  await dialog.getByRole('button', { name: 'Any colour' }).click();
  const square = dialog.getByRole('slider', { name: 'Strength and brightness' });
  await expect(square).toBeFocused();
  await dialog.getByRole('slider', { name: 'Hue' }).fill('222');
  const box = await square.boundingBox();
  if (box === null) throw new Error('no square');
  await guest.mouse.move(box.x + 20, box.y + 20);
  await guest.mouse.down();
  await guest.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.15, { steps: 5 });
  await guest.mouse.up();
  await expect(dialog.getByRole('status')).toHaveText("Too close to Ana's colour.");
  await expect(
    dialog.getByTestId('paint-blocked').locator('rect:not(.hatch-veil)'),
  ).not.toHaveCount(0);
  const use = dialog.getByRole('button', { name: 'Use this colour' });
  await expect(use).toHaveAttribute('aria-disabled', 'true');
  const scan = await new AxeBuilder({ page: guest }).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`)).toEqual([]);
  await use.click({ force: true });
  await expect(host.getByTestId('seat-s1')).toContainText('Teal');
  await dialog.getByRole('button', { name: 'Use the nearest free one' }).click();
  await expect(dialog.getByRole('status')).not.toContainText('Too close');

  // The arrow keys move the colour too.
  const before = Number(await square.getAttribute('aria-valuenow'));
  await square.press('ArrowLeft');
  await expect(square).toHaveAttribute('aria-valuenow', String(before - 2));
  // Black is free here; hard to see is only a warning.
  await square.press('End');
  await dialog.getByRole('slider', { name: 'Hue' }).fill('101');
  await square.press('Home');
  for (let n = 0; n < 5; n += 1) await square.press('PageDown');
  await guest.goBack();
  await expect(dialog.getByRole('button', { name: 'Any colour' })).toBeFocused();
  await expect(host.getByTestId('seat-s1')).toContainText('Teal'); // nothing was sent

  await dialog.getByRole('button', { name: 'Any colour' }).click();
  await dialog.getByRole('slider', { name: 'Hue' }).fill('96');
  await expect(dialog.getByRole('status')).not.toContainText('Too close');
  await use.click();
  await expect(dialog.getByRole('button', { name: 'Any colour' })).toBeVisible();
  await expect(dialog.locator('input[type=radio]:checked')).toHaveCount(0);
  const chosen = await dialog.locator('.paint-current').innerText();
  expect(chosen).toContain('close to');
  await expect(host.getByTestId('seat-s1')).toContainText(chosen);

  // The joining phone remembers it for its next lobby.
  await dialog.getByRole('button', { name: 'Close' }).click();
  await guest.getByRole('button', { name: 'Leave' }).click();
  await guest.reload();
  await hostGame(guest);
  await expect(guest.getByTestId('seat-s0')).toContainText(chosen);
  await hostCtx.close();
  await guestCtx.close();
});

test('two players want the same colour: the first one keeps it and the other is told', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const hostCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  // Holds back what the guest sends, so that its choice reaches the host after the host's own.
  // As plain text: the four shapes of `send` cannot be written out in one typed function.
  await guest.addInitScript({
    content: `(() => {
      const send = RTCDataChannel.prototype.send;
      const held = [];
      let holding = false;
      RTCDataChannel.prototype.send = function (data) {
        if (holding) held.push(() => send.call(this, data));
        else send.call(this, data);
      };
      window.hold = (on) => {
        holding = on;
        if (!on) for (const go of held.splice(0)) go();
      };
    })()`,
  });
  const hold = (on: boolean) =>
    guest.evaluate((v) => {
      (Reflect.get(window, 'hold') as (on: boolean) => void)(v);
    }, on);
  await anaAndBen(host, guest);

  await guest.getByTestId('seat-s1').getByRole('button').click();
  await host.getByTestId('seat-s0').getByRole('button').click();
  await hold(true);
  await guest.getByRole('radio', { name: 'Teal' }).click();
  await host.getByRole('radio', { name: 'Teal' }).check();
  await expect(guest.getByRole('radio', { name: 'Teal (Ana)' })).toBeDisabled();
  await hold(false);
  await expect(guest.getByRole('alert')).toHaveText('Somebody else was first with that colour.');
  await guest.getByTestId('seat-dialog').getByRole('button', { name: 'Close' }).click();
  await expect(guest.getByRole('alert')).toHaveCount(0);
  await expect(guest.getByTestId('seat-s0')).toContainText('Teal');
  await expect(guest.getByTestId('seat-s1')).toContainText('Red');
  await hostCtx.close();
  await guestCtx.close();
});
