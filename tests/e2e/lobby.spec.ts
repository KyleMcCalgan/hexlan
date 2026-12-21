import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

/**
 * The S1-M4 placeholder UI end to end: two browser contexts on one machine create a lobby, pair by
 * pasting text (no camera), set rules, ready up and start. This uses the browser's real
 * RTCPeerConnection but proves nothing about phones, hotspots or Wi-Fi (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get('http://localhost:4173/__switch/v1');
});

async function hasWebRtc(page: Page): Promise<boolean> {
  await page.goto('about:blank');
  return page.evaluate(() => typeof RTCPeerConnection !== 'undefined');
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

  // Host: name, create, choose two players.
  await host.goto('./');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
  await expect(host.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await host.getByLabel('Players', { exact: true }).selectOption('2');
  await host.getByLabel('Victory points to win', { exact: true }).selectOption('9');
  await host.getByRole('button', { name: 'Back' }).click();
  await expect(host.getByTestId('rules-summary')).toHaveText('2 players, 9 points to win');

  // Host: add a player and read the offer text.
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();
  expect(offer.length).toBeGreaterThan(20);
  await expect(host.getByTestId('qr-code')).toBeVisible();

  // Guest: name, paste the offer, read the answer.
  await guest.goto('./');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await guest.getByTestId('offer-input').fill(offer);
  await guest.getByRole('button', { name: 'Use this text' }).click();
  await expect(guest.getByTestId('qr-code')).toBeVisible();
  const answer = await guest.getByTestId('code-text').inputValue();
  const guestCode = await guest.getByTestId('confirmation-code').textContent();

  // Host: paste the answer; both phones show the same code.
  await host.getByTestId('answer-input').fill(answer);
  await host.getByRole('button', { name: 'Use this text' }).click();
  await expect(host.getByTestId('confirmation-code')).toHaveText(guestCode ?? 'missing');

  // The link opens: the guest lands in the lobby, the host sees "Joined."
  await expect(host.getByText('Joined.')).toBeVisible({ timeout: 30_000 });
  await expect(guest.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await host.getByRole('button', { name: 'Back' }).click();
  await expect(host.getByTestId('seat-s1')).toContainText('Ben');
  await expect(guest.getByTestId('seat-s0')).toContainText('Ana');
  await expect(guest.getByTestId('rules-summary')).toHaveText('2 players, 9 points to win');

  // The client sees the rules but cannot change them.
  await guest.getByRole('button', { name: 'View the rules' }).click();
  await expect(guest.getByLabel('Victory points to win', { exact: true })).toBeDisabled();
  await guest.getByRole('button', { name: 'Back' }).click();

  // Start is blocked until both are ready, and the reason is shown.
  await expect(host.getByTestId('start-blockers')).toContainText('not ready');
  await host.getByRole('button', { name: 'I am ready' }).click();
  await guest.getByRole('button', { name: 'I am ready' }).click();
  await expect(host.getByTestId('start-blockers')).toHaveCount(0);
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(host.getByTestId('game')).toBeVisible();
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 15_000 });

  expect(problems).toEqual([]);
  await hostCtx.close();
  await guestCtx.close();
});

test('a client sees the host close the lobby', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', PAIRING_SKIP);
  const hostCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
  test.skip(!(await hasWebRtc(host)), `${info.project.name} here has no RTCPeerConnection`);

  await host.goto('./');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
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
  await expect(guest.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 30_000 });
  await host.getByRole('button', { name: 'Back' }).click();

  await host.getByRole('button', { name: 'Close the lobby' }).click();
  await expect(guest.getByText('The host closed the game.')).toBeVisible({ timeout: 15_000 });
  await guest.getByRole('button', { name: 'Back to the home screen' }).click();
  await expect(guest.getByRole('button', { name: 'Join a game' })).toBeVisible();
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
  const noViolations = async (): Promise<void> => {
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`)).toEqual([]);
  };

  await page.goto('./');
  await page.getByLabel('Your name').fill('Ana');
  await page.getByRole('button', { name: 'Join a game' }).click();
  await expect(page.getByRole('heading', { name: 'Join a game' })).toBeVisible();
  await noOverflow();
  await noViolations();
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByRole('button', { name: 'Host a game' }).click();
  await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  await noOverflow();
  await noViolations();

  await page.getByRole('button', { name: 'Rules and options' }).click();
  await expect(page.getByRole('heading', { name: 'Rules and options' })).toBeVisible();
  await noOverflow();
  await noViolations();
  await page.getByRole('button', { name: 'Back' }).click();

  // Windows WebKit has no RTCPeerConnection, so no offer can be made there.
  if (await hasWebRtc(await ctx.newPage())) {
    await page.getByRole('button', { name: 'Add a player' }).click();
    await expect(page.getByTestId('pairing-sheet')).toBeVisible();
    await noOverflow();
    await noViolations();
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
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Add a player' }).click();
  const offer = await host.getByTestId('code-text').inputValue();

  // The QR can be made bigger and closed again.
  await host.getByRole('button', { name: 'Make the code bigger' }).click();
  await expect(host.getByTestId('qr-big')).toBeVisible();
  await host.getByTestId('qr-big').getByRole('button', { name: 'Close' }).click();
  await expect(host.getByTestId('qr-big')).toHaveCount(0);

  // The joining phone: rubbish is refused with a reason, the real host code is recognised.
  await guest.goto('./');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await guest.getByTestId('offer-input').fill('hello there');
  await expect(guest.getByTestId('text-check')).toHaveAttribute('data-ok', 'false');
  await expect(guest.getByTestId('text-check')).toContainText('not a Hexlan code');
  await guest.getByRole('button', { name: 'Use this text' }).click({ force: true });
  await expect(guest.getByRole('heading', { name: 'Join a game' })).toBeVisible();
  await expect(guest.getByTestId('qr-code')).toHaveCount(0); // nothing was joined

  await guest.getByTestId('offer-input').fill(offer.slice(0, offer.length - 12));
  await expect(guest.getByTestId('text-check')).toContainText('damaged or cut off');

  await guest.getByTestId('offer-input').fill(offer);
  await expect(guest.getByTestId('text-check')).toHaveAttribute('data-ok', 'true');
  await expect(guest.getByTestId('text-check')).toContainText('Host code for Seat 2');
  await guest.getByRole('button', { name: 'Use this text' }).click();
  await expect(guest.getByTestId('qr-code')).toBeVisible();
  const code = await guest.getByTestId('confirmation-code').textContent();
  expect(code).toMatch(/\d{4}/);

  // The host's box: the host's own code is the wrong kind of code here.
  await host.getByTestId('answer-input').fill(offer);
  await expect(host.getByTestId('text-check')).toContainText("joining phone's code");
  const answer = await guest.getByTestId('code-text').inputValue();
  await host.getByTestId('answer-input').fill(answer);
  await expect(host.getByTestId('text-check')).toContainText("joining phone's code");
  await expect(host.getByTestId('text-check')).toHaveAttribute('data-ok', 'true');
  await hostCtx.close();
  await guestCtx.close();
});
