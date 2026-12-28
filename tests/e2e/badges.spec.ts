import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_SUPPLIES, type GameRecord } from '../../src/engine';
import { gameRecord, pid } from '../kit/record-kit';
import { axeProblems } from './support/game';
import { enterName, expectName, hostGame, joinGame, playCard } from './support/home';
import { pair } from './support/two-players';

/** The badges (D-111): the way in, the island, one badge up close, and what stands beside the name. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SIZES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 1280, height: 800 },
];
const [ana, ben] = [pid('a'), pid('b')];

/** A finished game for two that counts for badges. Ana has lost it. */
function finished(n: number, roadLength: number, sevens: number, fourForOne = 0): GameRecord {
  const base = gameRecord(n, [ana, ben], 1);
  const seat = {
    ownTurns: 40,
    bestRoll: 2,
    blocked: 0,
    discarded: 0,
    fourForOne,
    tradeTurns: 0,
    refusedTurns: 0,
    taken: 0,
    halfway: 5,
    timeouts: 0,
  };
  return {
    ...base,
    rules: { victoryTarget: 15, supplies: { ...DEFAULT_SUPPLIES } },
    players: base.players.map((p, i) => (i === 0 ? { ...p, roadLength, sevens } : p)),
    badges: {
      host: 's0',
      ownMap: false,
      timed: false,
      seats: { s0: seat, s1: { ...seat, fourForOne: 0 } },
    },
  };
}

async function openApp(page: Page): Promise<void> {
  await page.goto('./');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

/** Puts games into the browser's database, as if they had been played on this phone. */
async function openAsAna(page: Page, records: GameRecord[], flight?: object): Promise<void> {
  await openApp(page);
  await enterName(page, 'Ana');
  await page.evaluate(
    ({ profile, games, best }) =>
      new Promise<void>((done, failed) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction(['profile', 'records', 'settings'], 'readwrite');
          tx.objectStore('profile').put(profile);
          for (const r of games) tx.objectStore('records').put(r);
          if (best !== undefined) tx.objectStore('settings').put(best);
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => {
            failed(new Error('not stored'));
          };
        };
      }),
    {
      profile: { key: 'me', playerId: ana, name: 'Ana', colour: null },
      games: records,
      best: flight,
    },
  );
  await page.reload();
  await expectName(page, 'Ana');
}

const tile = (page: Page, id: string) => page.getByTestId(`badge-${id}`);
const card = (page: Page) => page.getByTestId('badge-card');
const shown = (page: Page) => page.getByTestId('shown-badges').getByRole('button');

async function wrong(page: Page): Promise<string[]> {
  const found = await page.evaluate(() => {
    const out: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
    const dialog = document.querySelector('dialog[open]');
    for (const el of (dialog ?? document).querySelectorAll('button')) {
      const box = el.getBoundingClientRect();
      if (box.height > 0 && (box.height < 43.5 || box.width < 43.5))
        out.push(`small: ${el.getAttribute('aria-label') ?? el.textContent}`);
    }
    return out;
  });
  return [...found, ...(await axeProblems(page))];
}

test('from home to a badge, onto the name and back', async ({ page }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.setViewportSize({ width: 360, height: 640 });
  // Roads of 8 and 9, 9 sevens once, trades with the bank once; hosting counts too.
  await openAsAna(page, [finished(1, 8, 9), finished(2, 9, 3, 6)]);
  await page.getByRole('button', { name: 'Badges' }).click();
  await expect(page.getByRole('heading', { name: 'Badges', exact: true })).toBeVisible();
  await expect(page.getByTestId('badge-count')).toContainText('of 29');
  await expect(tile(page, 'long-way-home')).toHaveAccessibleName('Long Way Home, Timber, 2 times');
  await expect(tile(page, 'landslide')).toHaveAccessibleName('Landslide, not earned yet');
  await expect(tile(page, 'nobodys-island')).toHaveAccessibleName('A secret');
  await expect(tile(page, 'when-sheep-fly')).toHaveAccessibleName('A secret');
  await expect(page.getByTestId('badges')).not.toContainText("Nobody's Island");
  await expect(page.getByTestId('badges')).not.toContainText('When Sheep Fly');
  await expect(shown(page)).toHaveCount(3);

  // One that is not earned says what it takes and cannot be shown.
  await tile(page, 'landslide').click();
  await expect(card(page)).toContainText('twice as many points');
  await expect(card(page).getByRole('button', { name: 'Show beside my name' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);

  // One tap takes a badge off the name, one tap puts one there.
  await shown(page).first().click();
  await card(page).getByRole('button', { name: 'Stop showing it' }).click();
  await expect(card(page).getByRole('button', { name: 'Show beside my name' })).toBeVisible();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(shown(page)).toHaveCount(2);
  await tile(page, 'long-way-home').click();
  await expect(card(page)).toContainText('A longest road of 8');
  const show = card(page).getByRole('button', { name: 'Show beside my name' });
  if (await show.isVisible()) await show.click();
  await expect(card(page).getByRole('button', { name: 'Stop showing it' })).toBeVisible();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(shown(page).getByRole('img', { name: /^Long Way Home/ })).toHaveCount(1);

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(playCard(page)).toBeVisible();

  // The same badges stand under the name in the lobby, beside the button that changes it.
  await hostGame(page);
  const seat = page.getByTestId('seat-s0');
  await seat.getByRole('button', { name: /^Look at the badges of Ana/ }).click();
  await expect(page.getByTestId('seat-badges')).toContainText('Long Way Home');
  await expect(page.getByTestId('seat-badges')).toContainText('Timber');
  expect(await wrong(page)).toEqual([]);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  // The rest of the seat is the button that changes it; the badges lie on its middle.
  await seat
    .getByRole('button', { name: /Change name or colour/ })
    .click({ position: { x: 100, y: 12 } });
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByTestId('seat-badges')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('the island and a badge fit every screen, with and without badges', async ({ page }) => {
  test.setTimeout(120_000);
  await openApp(page);
  await page.getByTestId('badges-button').click();
  await expect(page.getByTestId('no-badges')).toBeVisible();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect(await wrong(page), JSON.stringify(size)).toEqual([]);
  }

  await openAsAna(page, [finished(1, 15, 9), finished(2, 9, 3, 6)]);
  for (const size of SIZES) {
    const where = JSON.stringify(size);
    await page.setViewportSize(size);
    expect(await wrong(page), `home ${where}`).toEqual([]);
    await page.getByTestId('badges-button').click();
    await expect(tile(page, 'long-way-home')).toHaveAccessibleName('Long Way Home, Starlight');
    expect(await wrong(page), where).toEqual([]);
    await tile(page, 'long-way-home').click();
    // The button is there without scrolling.
    await expect(card(page).getByRole('button', { name: 'Stop showing it' })).toBeInViewport({
      ratio: 1,
    });
    expect(await wrong(page), `card ${where}`).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Back', exact: true }).click();
  }
});

/** The best run of the hidden game (D-123): Gold, by the gull. */
const FLIGHT = { key: 'flight', best: 52, bestFlyer: 'gull', flyer: 'gull' };

test('the secret badge gives a hint, and once it is earned it tells its owner everything', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openApp(page);
  await page.getByTestId('badges-button').click();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await tile(page, 'when-sheep-fly').click();
    await expect(card(page).getByRole('heading')).toHaveText('A secret');
    await expect(card(page)).toContainText('Seven opens more than one door.');
    await expect(card(page)).not.toContainText(/Sheep|points|earned/i);
    await expect(card(page).getByRole('progressbar')).toHaveCount(0);
    expect(await wrong(page), JSON.stringify(size)).toEqual([]);
    await page.keyboard.press('Escape');
  }
  await tile(page, 'nobodys-island').click();
  await expect(card(page)).toContainText('This one is not on any chart.');
  await page.keyboard.press('Escape');

  await openAsAna(page, [], FLIGHT);
  await page.getByTestId('badges-button').click();
  await expect(page.getByTestId('badge-count')).toContainText('1 of 29');
  await expect(tile(page, 'when-sheep-fly')).toHaveAccessibleName('When Sheep Fly, Gold');
  for (const size of SIZES) {
    const where = JSON.stringify(size);
    await page.setViewportSize(size);
    expect(await wrong(page), where).toEqual([]);
    await tile(page, 'when-sheep-fly').click();
    await expect(card(page).getByRole('heading')).toHaveText('When Sheep Fly');
    await expect(card(page)).toContainText('The farmer has stopped asking.');
    await expect(card(page)).toContainText('100 points in one run');
    await expect(card(page).getByRole('progressbar')).toHaveAccessibleName(
      'On the way to Starlight: 52 of 100',
    );
    await expect(card(page)).not.toContainText(/three or four|Earned once/);
    await expect(card(page).getByRole('button', { name: 'Stop showing it' })).toBeInViewport({
      ratio: 1,
    });
    expect(await wrong(page), `card ${where}`).toEqual([]);
    await page.keyboard.press('Escape');
  }
});

test('to somebody else the secret badge stays a secret', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(90_000);
  const viewport = { width: 360, height: 640 };
  const contexts = [await browser.newContext({ viewport }), await browser.newContext({ viewport })];
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  await openAsAna(host, [], FLIGHT);
  await hostGame(host);
  await host.getByRole('button', { name: 'Add a player' }).click();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pair(host, guest);

  const badges = (page: Page) =>
    page.getByTestId('seat-s0').getByRole('button', { name: /^Look at the badges of Ana/ });
  await expect(badges(guest)).toHaveAccessibleName('Look at the badges of Ana: A secret, Gold', {
    timeout: 30_000,
  });
  await badges(guest).click();
  await expect(guest.getByTestId('seat-badges')).toContainText('A secret');
  await expect(guest.getByTestId('seat-badges')).toContainText('Gold');
  await expect(guest.locator('body')).not.toContainText(/Sheep|52/);

  await badges(host).click();
  await expect(host.getByTestId('seat-badges')).toContainText('When Sheep Fly');
  for (const c of contexts) await c.close();
});
