import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

/**
 * The S1-M6 placeholder game UI: two browser contexts pair by pasted text, start a 2-player game and
 * play the opening and the first turns by clicking on the board. Real RTCPeerConnection, one
 * machine: nothing here says anything about phones (AGENTS.md rule 2). Chromium only, like the
 * lobby spec.
 */
test.beforeEach(async ({ request }) => {
  await request.get('http://localhost:4173/__switch/v1');
});

async function startGame(browser: Browser) {
  // Two separate contexts only pair in Chromium here (see lobby.spec.ts and R-02).
  test.skip(test.info().project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const hostCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();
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
  return {
    host,
    guest,
    close: async () => {
      await hostCtx.close();
      await guestCtx.close();
    },
  };
}

/** Clicks a highlighted spot on whichever page has one; returns false when none is offered. */
async function placeOne(pages: Page[], k: number): Promise<boolean> {
  for (const page of pages) {
    for (const kind of ['target-vertex', 'target-edge'] as const) {
      const spots = page.getByTestId(kind);
      const n = await spots.count();
      if (n > 0) {
        await spots.nth((k * 7) % n).click({ force: true });
        return true;
      }
    }
  }
  return false;
}

test('two players play the opening on the board, roll and end turns', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser);
  const problems: string[] = [];
  for (const p of [host, guest]) {
    p.on('pageerror', (e) => problems.push(e.message));
  }

  // Both see the same board: 19 tiles worth of tokens, the robber, harbours, no pieces yet.
  for (const p of [host, guest]) {
    await expect(p.getByTestId('board')).toBeVisible();
    await expect(p.getByTestId('robber')).toHaveCount(1);
    await expect(p.getByTestId('harbour')).toHaveCount(9);
    await p.getByRole('button', { name: 'Players' }).click();
    await expect(p.getByTestId('players').locator('li')).toHaveCount(2);
    await p.getByRole('button', { name: 'Close', exact: true }).click();
  }

  // The opening: 4 settlements and 4 roads, clicked on the highlighted spots.
  for (let i = 0; i < 8; i += 1) {
    await expect.poll(() => placeOne([host, guest], i), { timeout: 15_000 }).toBe(true);
    await expect(host.getByTestId('road').or(host.getByTestId('settlement'))).toHaveCount(i + 1, {
      timeout: 15_000,
    });
  }
  for (const p of [host, guest]) {
    await expect(p.getByTestId('settlement')).toHaveCount(4);
    await expect(p.getByTestId('road')).toHaveCount(4);
  }

  // The first seat rolls; everybody sees the roll.
  const roller = (await host.getByRole('button', { name: 'Roll the dice' }).isEnabled())
    ? host
    : guest;
  const other = roller === host ? guest : host;
  await expect(roller.getByTestId('prompt')).toHaveText('Roll the dice.');
  await expect(other.getByTestId('prompt')).toContainText('Waiting for');
  await roller.getByRole('button', { name: 'Roll the dice' }).click();
  await expect(host.getByTestId('last-roll')).toBeVisible();
  await expect(guest.getByTestId('last-roll')).toHaveText(
    await host.getByTestId('last-roll').innerText(),
  );

  // A 7 sends the roller to the robber; handle it, then end the turn.
  for (let i = 0; i < 3; i += 1) {
    if (await roller.getByTestId('target-hex').count()) {
      await roller.getByTestId('target-hex').first().click({ force: true });
    }
    if (await roller.getByTestId('steal').count()) {
      await roller.getByTestId('steal').getByRole('button').first().click();
    }
  }
  await expect(roller.getByRole('button', { name: 'End turn' })).toBeEnabled();
  await roller.getByRole('button', { name: 'End turn' }).click();
  await expect(other.getByTestId('prompt')).toHaveText('Roll the dice.');
  await expect(roller.getByTestId('prompt')).toContainText('Waiting for');

  // Out of turn buttons say why (aria-disabled buttons stay clickable on purpose).
  await roller.getByRole('button', { name: 'End turn' }).click({ force: true });
  await expect(roller.getByText('Not your turn.')).toBeVisible();

  // The log carries the story on both devices.
  for (const p of [host, guest]) {
    await p.getByRole('button', { name: 'Log' }).click();
    await expect(p.getByTestId('log')).toContainText('rolled');
  }
  expect(problems).toEqual([]);
  await close();
});

test('the host sees a paused game with a Reconnect button when a player leaves', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser);
  await guest.getByRole('button', { name: 'Players' }).click();
  await guest.getByRole('button', { name: 'Leave the game' }).click();
  await expect(host.getByTestId('pause')).toBeVisible({ timeout: 15_000 });
  await expect(host.getByTestId('pause')).toContainText('Ben');
  await expect(host.getByRole('button', { name: 'Reconnect Ben' })).toBeVisible();
  await host.getByRole('button', { name: 'Reconnect Ben' }).click();
  await expect(host.getByTestId('pairing-sheet')).toBeVisible();
  await close();
});

test('the game screen fits a phone and has no accessibility violations', async ({ browser }) => {
  const { host, close } = await startGame(browser);
  const overflow = await host.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page: host }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120) ?? ''}`)).toEqual(
    [],
  );
  await close();
});
