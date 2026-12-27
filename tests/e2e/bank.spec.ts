import { expect, test, type Page } from '@playwright/test';
import { RULES_VERSION, presetConfig, startStats, type Resource } from '../../src/engine';
import { addBot, createLobby } from '../../src/protocol';
import { COMPUTER_PAINT, COMPUTER_PLAYERS, COMPUTER_TOKEN } from '../../src/session/computer';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { playedGame } from '../kit/replay-kit';
import { axeProblems } from './support/game';
import { enterName, playCard } from './support/home';

/**
 * Several trades with the bank at once (D-112), in a saved game against the computer in which the hand is given, so
 * one browser page is enough and nothing depends on luck.
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SHOTS = process.env.BANK_SHOTS;
const HAND: Record<Resource, number> = { brick: 8, lumber: 4, wool: 4, grain: 1, ore: 0 };

/** The player's turn after the roll, with these cards. */
function save() {
  const config = { ...presetConfig('standard', 2), turnTimer: false };
  for (let n = 1; n < 80; n += 1) {
    const { states, log } = playedGame({ n, config, target: 8 });
    const found = states.find(
      (s) =>
        s.turn.phase === 'MAIN' &&
        s.turn.activeSeat === 's0' &&
        s.turn.turnNumber > 4 &&
        s.pendingTrade === null,
    );
    if (found === undefined) continue;
    const state = structuredClone(found);
    const me = state.seats.s0;
    const bot = state.seats.s1;
    if (me === undefined || bot === undefined) continue;
    // Nobody lives at a harbour here, so every rate is 4:1.
    state.board.harbours = [];
    for (const r of Object.keys(HAND) as Resource[]) {
      state.bank[r] -= HAND[r] - me.hand[r];
      me.hand[r] = HAND[r];
    }
    bot.name = 'Relaxed';
    const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'Ana', config: state.config });
    if (!made.ok) throw new Error('no lobby');
    const seated = addBot(made.host, 's0', {
      name: 'Relaxed',
      playerId: COMPUTER_PLAYERS.relaxed,
      seatToken: COMPUTER_TOKEN,
      paint: COMPUTER_PAINT.relaxed,
    });
    if (!seated.ok) throw new Error('no seat');
    const { lobby, tokens } = seated.host;
    return packSave(
      {
        formatVersion: SAVE_FORMAT_VERSION,
        rulesVersion: RULES_VERSION,
        appVersion: 'test',
        gameId: 'g'.repeat(22),
        lobby: {
          ...lobby,
          status: 'started',
          seats: lobby.seats.map((s, i) => ({
            ...s,
            colour: log.setup.players[i]?.colour ?? 'c1',
          })),
        },
        tokens,
        state,
        stats: startStats(state),
        playedMs: 0,
        turnLeftMs: null,
      },
      'A',
      Date.now(),
    );
  }
  throw new Error('no such game');
}

async function resumed(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto('./');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
  await enterName(page, 'Ana');
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    .toContain('app');
  await page.evaluate(
    (what) =>
      new Promise<void>((resolve) => {
        const db = indexedDB.open('app');
        db.onsuccess = () => {
          const tx = db.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(what);
          tx.oncomplete = () => {
            db.result.close();
            resolve();
          };
        };
      }),
    save(),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  // The flat board is the default (D-113), and it is ready as soon as it is there.
  await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });
}

const held = (page: Page, r: Resource) => page.getByTestId(`hand-${r}`).locator('.count');

/** What scrolls, and what is too small for a finger. */
const fits = (page: Page) =>
  page.getByTestId('trade').evaluate((el) => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
    const box = el.closest('.dialog-body') ?? el.closest('.up-sheet') ?? el;
    if (box.scrollHeight > box.clientHeight + 1)
      out.push(`scrolls down by ${String(box.scrollHeight - box.clientHeight)}`);
    for (const b of el.querySelectorAll('button')) {
      const r = b.getBoundingClientRect();
      const name = b.getAttribute('aria-label') ?? b.textContent;
      if (r.width < 43.5 || r.height < 39.5) out.push(`small: ${name}`);
      if (r.bottom > innerHeight || r.right > innerWidth) out.push(`off the screen: ${name}`);
    }
    return out;
  });

for (const [way, size] of [
  ['sideways', { width: 640, height: 360 }],
  ['upright', { width: 360, height: 640 }],
] as const) {
  test(`several lots at once, ${way}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
    test.setTimeout(90_000);
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await resumed(page, size);
    await page.getByRole('button', { name: 'Trade', exact: true }).click();
    // Upright, a tap right after the sheet opened counts as the second half of a double tap (Foot.tsx).
    if (way === 'upright') await page.waitForTimeout(450);
    await page.getByRole('radio', { name: 'Bank / Harbour' }).check();
    const message = page.getByTestId('trade-message');
    const sideways = way === 'sideways';
    const trade = page.getByTestId('trade');
    // Sideways the tiles give; upright the tokens of the hand do.
    const give = (r: Resource) =>
      (sideways
        ? trade.getByTestId(`give-${r}`)
        : trade.getByRole('button', { name: new RegExp(`^Give 4 ${r} `) })
      ).click({ force: true });
    const get = (r: Resource) => trade.getByTestId(`get-${r}`).click({ force: true });
    const back = (r: string) => trade.getByRole('button', { name: `Put back one ${r}` }).click();

    await give('brick');
    await give('brick');
    await expect(message).toHaveText('Choose what you get.');
    await give('brick');
    await expect(message).toHaveText('You need 12 brick and have 8.');
    await get('ore');
    await expect(message).toHaveText('Choose one more card to get.');
    await get('grain');
    await expect(message).toHaveText('Ready to trade.');
    await expect(
      trade.getByRole('button', { name: 'Trade 8 brick for 1 grain, 1 ore' }),
    ).toBeVisible();
    // The minus takes a lot back, and the older card with it.
    await back('brick');
    await expect(trade.getByRole('button', { name: 'Trade 4 brick for 1 grain' })).toBeVisible();
    await give('brick');
    await get('ore');

    // The longest the button gets in practice.
    await give('lumber');
    await give('wool');
    await get('grain');
    await get('ore');
    expect(await fits(page)).toEqual([]);
    expect(await axeProblems(page)).toEqual([]);
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/bank-${way}-four-lots.png` });
    await back('lumber');
    await back('wool');
    // Two lots are left, with the two newest cards.
    await get('ore');
    await get('grain');
    const confirm = trade.getByRole('button', { name: 'Trade 8 brick for 1 grain, 1 ore' });
    await expect(confirm).toBeVisible();
    expect(await fits(page)).toEqual([]);
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/bank-${way}-two-lots.png` });

    // A double tap sends one series, not two.
    await confirm.dblclick();
    await expect(page.getByTestId('trade')).toHaveCount(0);
    await expect(page.getByTestId('news').filter({ hasText: 'the bank' })).toHaveCount(1);
    await expect(held(page, 'brick')).toHaveText('0');
    await expect(held(page, 'grain')).toHaveText('2');
    await expect(held(page, 'ore')).toHaveText('1');
    expect(problems).toEqual([]);
  });
}
