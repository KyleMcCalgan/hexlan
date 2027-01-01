import { expect, test, type Page } from '@playwright/test';
import { dayOf } from '../../src/session/daily';
import {
  NEARLY_WON,
  SIZES,
  boardReady,
  buildLastCity,
  open,
  place,
  play,
  problemsOf,
  putNearlyWon,
  putStored,
} from './support/computer';
import { axeProblems, layoutProblems } from './support/game';
import { enterName, openPlay } from './support/home';

/** The daily island (D-127), from the Play window to the next try. On the development build, like computer.spec.ts. */
const server = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;
test.beforeEach(async ({ request }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
  test.setTimeout(150_000);
  await request.get(`${server}/__switch/v3`);
});
test.afterEach(async ({ request }) => {
  await request.get(`${server}/__switch/v1`);
});

const SHOTS = process.env.DAILY_SHOTS;
const banner = (page: Page) => page.getByTestId('daily');

/** Every size: nothing scrolls, is covered, or is too small for a finger. */
async function look(page: Page, name: string, testId: string): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    const where = `${name} ${String(size.width)}x${String(size.height)}`;
    if (SHOTS !== undefined)
      await page.screenshot({ path: `${SHOTS}/${where.replace(' ', '-')}.png` });
    const wrong = await page.getByTestId(testId).evaluate((dialog) => {
      const found: string[] = [];
      const body = dialog.querySelector('.dialog-body');
      if (body !== null && body.scrollHeight > body.clientHeight + 1)
        found.push(`scrolls down by ${String(body.scrollHeight - body.clientHeight)}`);
      if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
      for (const el of dialog.querySelectorAll('button')) {
        const box = el.getBoundingClientRect();
        if (box.width < 43.5 || box.height < 43.5) found.push(`small: ${el.textContent}`);
        if (el.scrollWidth > el.clientWidth + 1) found.push(`cut: ${el.textContent}`);
      }
      return found;
    });
    expect.soft(wrong, where).toEqual([]);
  }
  expect.soft(await axeProblems(page), name).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
}

test('is started from the Play window, left, and gone on with', async ({ page }) => {
  const problems = problemsOf(page);
  await open(page);
  await enterName(page, 'Ana');
  await openPlay(page);
  await expect(banner(page)).toContainText('0 played');
  await expect(banner(page)).toContainText('0 won');
  await look(page, '1-play', 'play');
  await banner(page).click();
  await expect(play(page).locator('.btn-primary')).toHaveText('Play');
  await expect(play(page)).toContainText(/first to 10/i);
  await look(page, '2-day', 'play');
  // Back to the way it was opened from.
  await page.keyboard.press('Escape');
  await expect(banner(page)).toBeFocused();
  await banner(page).click();
  await play(page).getByRole('button', { name: 'Play', exact: true }).click();
  await boardReady(page);
  await place(page);

  await page.reload();
  await openPlay(page);
  await expect(banner(page)).toContainText('1 try so far');
  await banner(page).click();
  await expect(play(page).getByRole('button', { name: 'Start again' })).toBeVisible();
  await look(page, '3-left', 'play');
  await play(page).getByRole('button', { name: 'Go on' }).click();
  await boardReady(page);
  // The same game, not another try.
  await page.reload();
  await openPlay(page);
  await expect(banner(page)).toContainText('1 try so far');
  await banner(page).click();
  await play(page).getByRole('button', { name: 'Start again' }).click();
  await boardReady(page);
  await place(page);
  await page.reload();
  await openPlay(page);
  await expect(banner(page)).toContainText('2 tries so far');
  // The try that was given up is gone, so that it takes no room among the unfinished games.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('unfinished').getByRole('button', { name: 'Resume' })).toHaveCount(
    1,
  );
  expect(problems).toEqual([]);
});

test('fits on days with a rule of their own', async ({ page }) => {
  // The longest names, rules and sentences, and the widest and highest shapes.
  const dates = [
    '2027-01-02',
    '2027-01-05',
    '2027-01-06',
    '2027-01-14',
    '2027-01-16',
    '2027-01-17',
    '2027-01-22',
  ];
  for (const date of dates) {
    await page.clock.setFixedTime(new Date(`${date}T10:00:00`));
    await open(page);
    if (date === dates[0]) await enterName(page, 'Ana');
    await openPlay(page);
    await look(page, `7-play-${date}`, 'play');
    await banner(page).click();
    await expect(play(page).locator('.daily-today .thumb')).toBeVisible();
    await look(page, `8-day-${date}`, 'play');
  }
});

test('is won on the second try, and tried again', async ({ page }) => {
  const problems = problemsOf(page);
  await open(page);
  await enterName(page, 'Ana');
  await putNearlyWon(page);
  await putStored(page, 'settings', {
    key: `daily:${dayOf(Date.now())}`,
    games: ['a'.repeat(22), NEARLY_WON],
  });
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await boardReady(page);
  await buildLastCity(page);

  const won = page.getByTestId('end');
  await expect(won).toBeVisible({ timeout: 20_000 });
  const result = won.getByTestId('daily-result');
  await expect(result).toContainText('Won on try 2');
  await expect(result.getByTestId('days-played')).toContainText('1');
  await expect(result.getByTestId('days-won')).toContainText('1');
  await expect(result.getByRole('button', { name: 'Share' })).toBeVisible();
  await expect(won.locator('.btn-primary')).toHaveText('Try again');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    const where = `${String(size.width)}x${String(size.height)}`;
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/4-won-${where}.png` });
    expect.soft(await layoutProblems(page), where).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await won.getByRole('button', { name: 'Try again' }).click();
  await expect(won).toHaveCount(0);
  await boardReady(page);

  await page.reload();
  await openPlay(page);
  // The day stays won, by the try that won it.
  await expect(banner(page)).toContainText('Won on try 2');
  await expect(banner(page)).toContainText('1 won');
  await look(page, '5-play-won', 'play');
  await banner(page).click();
  await expect(play(page).getByTestId('daily-tries')).toHaveText('Won on try 2');
  await look(page, '6-day-won', 'play');
  expect(problems).toEqual([]);
});
