import { expect, test, type Page } from '@playwright/test';
import {
  SIZES,
  UPRIGHT,
  boardReady,
  buildLastCity,
  open,
  pieces,
  place,
  play,
  problemsOf,
  putNearlyWon,
} from './support/computer';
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

const chooseAlone = async (page: Page) => {
  await openPlay(page);
  await play(page)
    .getByRole('button', { name: /^Against the computer/ })
    .click();
  await expect(play(page).getByRole('radio', { name: 'Relaxed' })).toBeVisible();
};
const playButton = (page: Page) => play(page).getByRole('button', { name: 'Play', exact: true });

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
  await menu.getByRole('button', { name: 'Leave game' }).click();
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
    { width: 1024, height: 640 },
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

test('a game is won and played again', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(150_000);
  const problems = problemsOf(page);
  await open(page);
  await enterName(page, 'Ana');
  await putNearlyWon(page);
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await boardReady(page);

  await buildLastCity(page);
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
