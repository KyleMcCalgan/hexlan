import { expect, test, type Page } from '@playwright/test';
import {
  RULES_VERSION,
  presetConfig,
  startStats,
  totalVp,
  type GameConfig,
} from '../../src/engine';
import { addBot, createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { COMPUTER_PAINT, COMPUTER_PLAYERS, COMPUTER_TOKEN } from '../../src/session/computer';
import { playedGame } from '../kit/replay-kit';
import { prefer3D } from './support/board';
import { enterName, openPlay, playCard } from './support/home';
import { axeProblems, layoutProblems } from './support/game';

/**
 * A game against the computer (D-104) from the home screen to "Play again". Most of it runs on the development build
 * (v3 of the e2e setup), whose `?steady-opponent` draws fixed numbers and does not wait.
 */
const server = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;
test.beforeEach(async ({ request }) => {
  await request.get(`${server}/__switch/v3`);
});
test.afterEach(async ({ request }) => {
  await request.get(`${server}/__switch/v1`);
});

const SHOTS = process.env.COMPUTER_SHOTS;
const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];
const UPRIGHT = { width: 390, height: 844 };

/** Pictures of what is on the screen at every size, when somebody asks for them. */
async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS === undefined) return;
  const before = page.viewportSize();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(700);
    await page.screenshot({
      path: `${SHOTS}/${name}-${String(size.width)}x${String(size.height)}.png`,
    });
  }
  if (before !== null) await page.setViewportSize(before);
}

const problemsOf = (page: Page) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  return problems;
};

async function open(page: Page, size = UPRIGHT): Promise<void> {
  await page.setViewportSize(size);
  await prefer3D(page);
  await page.goto('./?steady-opponent');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

const play = (page: Page) => page.getByTestId('play');
const chooseAlone = async (page: Page) => {
  await openPlay(page);
  await play(page)
    .getByRole('button', { name: /^Against the computer/ })
    .click();
  await expect(play(page).getByRole('radio', { name: 'Relaxed' })).toBeVisible();
};
const playButton = (page: Page) => play(page).getByRole('button', { name: 'Play', exact: true });

const boardReady = (page: Page) =>
  expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });

const pieces = (page: Page) =>
  page
    .getByTestId('board')
    .evaluate((el) => Number(el.dataset.roads) + Number(el.dataset.settlements));

/** One of the player's two pieces of an opening round: a tap on a spot, then the callout. */
async function place(page: Page): Promise<void> {
  const spots = page.locator('[data-testid="target-vertex"], [data-testid="target-edge"]');
  await expect(spots.first()).toBeAttached({ timeout: 20_000 });
  await spots.first().click({ force: true });
  await page
    .getByRole('button', { name: /^Place (a|the) /i })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /^Place (a|the) /i })).toHaveCount(0);
}

const roll = (page: Page) => page.getByRole('button', { name: 'Roll dice' });

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click();
  return page.getByTestId('menu');
}

test('starts in three taps, is played, left and resumed', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(150_000);
  const problems = problemsOf(page);
  await open(page);
  await enterName(page, 'Ana');

  // Three taps: the card, the choice, Play.
  await playCard(page).click();
  await shot(page, '1-play-window');
  await play(page)
    .getByRole('button', { name: /^Against the computer/ })
    .click();
  await expect(play(page).getByRole('radio', { name: 'Relaxed' })).toBeChecked();
  await expect(play(page).locator('.btn-primary')).toHaveCount(1);
  await playButton(page).click();
  await boardReady(page);
  await expect(page.getByTestId('computer-sign').first()).toBeAttached();

  // Four pieces each, whoever goes first.
  for (let i = 0; i < 4; i += 1) await place(page);
  // A computer that went first also has the first turn, and may already have built a ninth.
  await expect.poll(() => pieces(page), { timeout: 20_000 }).toBeGreaterThanOrEqual(8);
  await expect(roll(page)).toBeVisible({ timeout: 20_000 });
  const built = await pieces(page);
  await shot(page, '4-game');

  const menu = await openMenu(page);
  const pace = menu.getByRole('group', { name: "Computer's pace" });
  await expect(pace.getByRole('radio', { name: 'Normal' })).toBeChecked();
  await pace.getByRole('radio', { name: 'Fast' }).check();
  await expect(pace.getByRole('radio', { name: 'Fast' })).toBeChecked();
  await shot(page, '5-menu-pace');
  await menu.getByRole('button', { name: 'Leave the game' }).click();
  const leave = page.getByTestId('leave');
  await expect(leave).toContainText('The game is saved. You can go on from the home screen.');
  await expect(leave).not.toContainText('others');
  await leave.getByRole('button', { name: 'Leave the game' }).click();

  const card = page.getByTestId('unfinished');
  await expect(card).toContainText('Relaxed');
  await expect(card).toContainText('computer');
  await shot(page, '7-resume-card');
  await page.reload();
  await card.getByRole('button', { name: 'Resume' }).click();
  // Straight into the game: nobody is called back.
  await boardReady(page);
  await expect.poll(() => pieces(page)).toBe(built);
  await expect(roll(page)).toBeVisible({ timeout: 20_000 });
  // The pace is remembered on the device.
  await expect((await openMenu(page)).getByRole('radio', { name: 'Fast' })).toBeChecked();
  expect(problems).toEqual([]);
});

test('the rules are changed and the opponent switched in the lobby', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(150_000);
  const problems = problemsOf(page);
  await open(page);
  await enterName(page, 'Ana');
  await chooseAlone(page);
  await play(page).getByRole('button', { name: 'Rules and map' }).click();

  await expect(page.getByRole('heading', { name: 'Against the computer' })).toBeVisible();
  const row = page.getByTestId('seat-s1');
  await expect(row).toContainText('Relaxed');
  await expect(row).toContainText('Computer');
  await expect(page.getByRole('button', { name: 'Add a player' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Ready' })).toHaveCount(0);
  await expect(page.getByTestId('rules-summary')).toHaveText('15 points to win');

  await row.getByRole('button').click();
  const dialog = page.getByTestId('opponent-dialog');
  await dialog.getByRole('radio', { name: 'Sharp' }).check();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(row).toContainText('Sharp');
  await expect(row).not.toContainText('Relaxed');
  await shot(page, '3-lobby');
  await page.setViewportSize({ width: 360, height: 640 });
  expect(await axeProblems(page)).toEqual([]);

  await page.getByRole('button', { name: 'Rules and options' }).click();
  await expect(page.getByTestId('rules')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Players' })).toHaveCount(0);
  await expect(page.getByTestId('rules-time')).toHaveCount(0);
  await expect(page.getByTestId('rules-changed')).toHaveCount(0);
  await expect(page.getByTestId('rules-trade')).not.toContainText(/bank only/i);
  await page.getByTestId('rules-trade').click();
  await expect(page.getByTestId('rules-dialog').getByRole('switch')).toHaveCount(0);
  await page.getByTestId('rules-dialog').getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Game style' }).click();
  await expect(page.getByTestId('style-dialog')).not.toContainText('for a turn');
  await page
    .getByTestId('style-dialog')
    .getByRole('button', { name: /^Two players/ })
    .click();
  await expect(page.getByTestId('rules-time')).toHaveCount(0);
  await page
    .getByRole('group', { name: 'Points to win' })
    .getByRole('button', { name: 'Decrease' })
    .click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByTestId('rules-summary')).toHaveText('14 points to win');

  // Start works at once, and nothing is asked on the way out of such a lobby.
  await page.getByRole('button', { name: 'Start the game' }).click();
  await page.setViewportSize(UPRIGHT);
  await boardReady(page);
  await expect(page.getByTestId('opponents')).toContainText('Sharp');
  await expect(page.getByTestId('opponents')).toContainText('computer');

  await page.reload();
  await chooseAlone(page);
  // The last choice is remembered.
  await expect(play(page).getByRole('radio', { name: 'Sharp' })).toBeChecked();
  await play(page).getByRole('button', { name: 'Rules and map' }).click();
  await page.getByRole('button', { name: 'Close the lobby' }).click();
  await expect(page.getByTestId('close-lobby')).toHaveCount(0);
  await expect(playCard(page)).toBeVisible();
  expect(problems).toEqual([]);
});

test('the opponent window fits, can be used by keyboard and goes back a step', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(90_000);
  await open(page);
  await enterName(page, 'Wilhelmina Longname');
  await openPlay(page);
  const choice = play(page).getByRole('button', { name: /^Against the computer/ });
  await choice.click();
  await expect(play(page).getByRole('radio', { name: 'Relaxed' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(choice).toBeFocused();
  await choice.click();

  const relaxed = play(page).getByRole('radio', { name: 'Relaxed' });
  await relaxed.focus();
  await page.keyboard.press('ArrowRight');
  await expect(play(page).getByRole('radio', { name: 'Sharp' })).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(relaxed).toBeChecked();

  for (const size of [
    { width: 640, height: 360 },
    { width: 360, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    const where = JSON.stringify(size);
    expect(await axeProblems(page), where).toEqual([]);
    const wrong = await play(page).evaluate((dialog) => {
      const found: string[] = [];
      if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
      const body = dialog.querySelector('.dialog-body');
      if (body !== null && body.scrollHeight > body.clientHeight + 1)
        found.push(`scrolls down by ${String(body.scrollHeight - body.clientHeight)}`);
      // Every control is on top at its own middle, and big enough for a finger.
      for (const el of dialog.querySelectorAll('button, input')) {
        const box = el.getBoundingClientRect();
        const name = el.getAttribute('aria-label') ?? el.textContent;
        const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        if (top === null || !(el === top || el.contains(top))) found.push(`covered: ${name}`);
        if (box.width < 43.5 || box.height < 43.5) found.push(`small: ${name}`);
      }
      return found;
    });
    expect(wrong, where).toEqual([]);
  }
  await shot(page, '2-opponent-window');
  await play(page).getByRole('button', { name: 'Close' }).click();
  await expect(play(page)).toHaveCount(0);
});

/** A game against Relaxed in which one more city wins. */
function nearlyWon(playerId: string) {
  const config: GameConfig = {
    ...presetConfig('twoPlayer', 2),
    tradeMode: 'bankOnly',
    turnTimer: false,
  };
  for (let n = 1; n < 80; n += 1) {
    const { states, log } = playedGame({ n, config, target: 8 });
    const found = states.find(
      (s) =>
        s.turn.phase === 'MAIN' &&
        s.turn.activeSeat === 's0' &&
        s.turn.turnNumber > 6 &&
        (s.seats.s0?.remaining.cities ?? 0) > 0 &&
        Object.values(s.pieces.buildings).some((b) => b.seat === 's0' && b.kind === 'settlement'),
    );
    if (found === undefined) continue;
    const state = structuredClone(found);
    const me = state.seats.s0;
    const bot = state.seats.s1;
    if (me === undefined || bot === undefined) continue;
    for (const [r, need] of [
      ['grain', 2],
      ['ore', 3],
    ] as const) {
      state.bank[r] -= need - me.hand[r];
      me.hand[r] = need;
    }
    state.config.victoryTarget = totalVp(state, me) + 1;
    bot.name = 'Relaxed';
    const made = createLobby({
      sessionId: 's'.repeat(22),
      hostName: 'Ana',
      hostPlayerId: playerId,
      config: state.config,
    });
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

test('a game is won and played again', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(150_000);
  const problems = problemsOf(page);
  await open(page);
  await enterName(page, 'Ana');
  const stored = () =>
    page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const db = indexedDB.open('app');
          db.onsuccess = () => {
            const get = db.result.transaction('profile').objectStore('profile').get('me');
            get.onsuccess = () => {
              db.result.close();
              resolve((get.result as { playerId?: string } | undefined)?.playerId ?? '');
            };
          };
        }),
    );
  await expect.poll(stored).not.toBe('');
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
    nearlyWon(await stored()),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await boardReady(page);

  // A settlement of the player's becomes a city: the winning point.
  const spots = page.getByTestId('target-vertex');
  await expect(spots.first()).toBeAttached({ timeout: 20_000 });
  const build = page.getByRole('button', { name: /^Build (a )?city/i });
  for (let i = 0; i < (await spots.count()); i += 1) {
    await spots.nth(i).click({ force: true });
    if (await build.count()) break;
  }
  await build.click();

  const won = page.getByTestId('end');
  await expect(won).toBeVisible({ timeout: 20_000 });
  await expect(won.locator('.btn-primary')).toHaveText('Play again');
  await expect(won.getByTestId('running-score')).toContainText('Relaxed');
  await expect(won.getByRole('button', { name: 'See summary' })).toBeVisible();
  await expect(won.getByRole('button', { name: 'Home' })).toBeVisible();
  await shot(page, '6-won');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    expect(await layoutProblems(page), JSON.stringify(size)).toEqual([]);
  }
  await page.setViewportSize(UPRIGHT);

  // Nobody trades with the computer, and this game was saved before the app kept the time (D-116).
  await won.getByRole('button', { name: 'See summary' }).click();
  const summary = page.getByTestId('summary');
  await expect(summary.getByRole('radio')).toHaveCount(9);
  await expect(summary.getByRole('radio', { name: 'Time', exact: true })).toHaveCount(0);
  await summary.getByRole('radio', { name: 'Trading', exact: true }).check();
  await expect(summary.getByTestId('trading')).toBeVisible();
  await expect(summary.getByTestId('routes')).toHaveCount(0);
  await summary.getByRole('button', { name: 'Close', exact: true }).click();

  await won.getByRole('button', { name: 'Play again' }).click();
  await expect(won).toHaveCount(0);
  await boardReady(page);
  // A new game: the same opponent, nothing built by the player yet.
  await expect(page.getByTestId('opponents')).toContainText('Relaxed');
  await expect(page.getByTestId('board')).toHaveAttribute('data-cities', '0');
  await place(page);
  await page.reload();
  // The score shows when choosing the opponent.
  await chooseAlone(page);
  await expect(play(page).getByTestId('opponent-relaxed')).toContainText('You 1 : 0 Relaxed');
  await shot(page, '2-opponent-window-score');
  expect(problems).toEqual([]);
});

test('a game is started without internet', async ({ page, context, request }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(90_000);
  await request.get(`${server}/__switch/v1`);
  const problems = problemsOf(page);
  await page.setViewportSize(UPRIGHT);
  // The 3D board has to be among what is stored, though only who chose it fetches it early.
  await prefer3D(page);
  await page.goto('./');
  await expect(page.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
  await context.setOffline(true);
  await page.reload();
  await enterName(page, 'Ana');
  await chooseAlone(page);
  await expect(play(page).locator('svg').first()).toBeVisible();
  await playButton(page).click();
  await boardReady(page);
  await place(page);
  expect(problems).toEqual([]);
});
