import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { GameRecord } from '../../src/engine';
import { gameRecord, pid } from '../kit/record-kit';

test.describe.configure({ mode: 'serial' });

/**
 * What the device remembers and the leaderboard (D-081), with finished games put straight into the browser's
 * database. A game that is really played to the end is in game.spec.ts.
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const [ana, ben, cat] = [pid('a'), pid('b'), pid('c')];
const pair = (n: number, winner: 0 | 1) => gameRecord(n, [ana, ben], winner);

/** Opens the app as somebody who has played before. */
async function openAs(page: Page, playerId: string, name: string, games: GameRecord[]) {
  await page.goto('./');
  // A name from before comes in a moment after the page: typing earlier would mix the two.
  const before = await storedName(page);
  if (before) await expect(page.getByLabel('Your name')).toHaveValue(before);
  // The button is there once the app has opened its database and knows a name.
  await page.getByLabel('Your name').fill(name);
  await expect(page.getByRole('button', { name: 'Leaderboard' })).toBeVisible();
  await expect.poll(() => storedName(page)).toBe(name);
  await page.evaluate(
    ({ profile, records }) =>
      new Promise<void>((done, failed) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction(['profile', 'records'], 'readwrite');
          tx.objectStore('profile').put(profile);
          for (const r of records) tx.objectStore('records').put(r);
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => {
            failed(new Error('not stored'));
          };
        };
      }),
    { profile: { key: 'me', playerId, name, colour: null }, records: games },
  );
  await page.reload();
  await expect(page.getByLabel('Your name')).toHaveValue(name);
}

/** The name in the database, or null while there is none. */
function storedName(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      new Promise<string | null>((done) => {
        const open = indexedDB.open('app');
        open.onupgradeneeded = () => {
          open.transaction?.abort(); // the app has not made it yet
        };
        open.onerror = () => {
          done(null);
        };
        open.onsuccess = () => {
          const ask = open.result.transaction('profile').objectStore('profile').get('me');
          ask.onsuccess = () => {
            open.result.close();
            done((ask.result as { name: string } | undefined)?.name ?? null);
          };
        };
      }),
  );
}

async function problems(page: Page): Promise<string[]> {
  const out = (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`,
  );
  const more = await page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
    for (const el of document.querySelectorAll('main button, main summary')) {
      const box = el.getBoundingClientRect();
      if (box.height > 0 && (box.height < 44 || box.width < 44))
        found.push(`small target: ${el.textContent}`);
    }
    return found;
  });
  return [...out, ...more];
}

const SIZES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
];

test('remembers the name and the colour, so the next game needs no typing', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByLabel('Your name')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Leaderboard' })).toHaveCount(0);
  await page.getByLabel('Your name').fill('Ana');
  await expect.poll(() => storedName(page)).toBe('Ana');
  await page.reload();
  await expect(page.getByLabel('Your name')).toHaveValue('Ana');

  await page.getByRole('button', { name: 'Host a game' }).click();
  const seat = page.getByTestId('seat-s0');
  await expect(seat).toContainText('Ana');
  await seat.getByRole('button').click();
  await page.getByRole('radio', { name: 'Pink' }).check();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(seat).toContainText('Pink');
  await page.reload();
  await page.getByRole('button', { name: 'Host a game' }).click();
  await expect(seat).toContainText('Pink');
});

test('shows who has won the most, and fits a small phone both ways', async ({ page }) => {
  await page.setViewportSize(SIZES[0] ?? { width: 360, height: 640 });
  await openAs(page, ana, 'Ana', []);
  await page.getByRole('button', { name: 'Leaderboard' }).click();
  await expect(page.getByTestId('no-games')).toBeVisible();
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Back' }).click();

  const games = [0, 1, 1, 0, 0, 1, 0].map((w, n) => pair(n, w as 0 | 1));
  const others = [gameRecord(20, [ana, ben, cat], 2), gameRecord(21, [cat, ana], 0)];
  await openAs(page, ana, 'Anna', [...games, ...others]);
  await expect(page.getByRole('button', { name: 'Leaderboard' })).toContainText('Anna4 : 3B');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect(await problems(page), JSON.stringify(size)).toEqual([]);
  }
  await page.getByRole('button', { name: 'Leaderboard' }).click();
  const main = page.getByTestId('rivalry').first();
  await expect(main.locator('[data-first="true"]')).toContainText('Anna');
  await expect(main).toContainText('4 wins');
  await expect(main).toContainText('3 wins');
  const list = main.getByTestId('last-games').locator('li');
  await expect(list).toHaveCount(5);
  await expect(list.first()).toContainText('Anna won');
  await expect(list.first()).toContainText('15 : 9');
  await main.getByRole('button', { name: 'Show all games' }).click();
  await expect(list).toHaveCount(7);
  // Games with other people are counted apart.
  await expect(page.locator('details')).toHaveCount(2);
  await page.locator('summary').first().click();
  await expect(page.getByTestId('rivalry').nth(1)).toContainText('C won');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    expect(await problems(page), JSON.stringify(size)).toEqual([]);
  }
});

test('two phones bring their scores together as soon as they are connected', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const contexts = [await browser.newContext(), await browser.newContext()] as const;
  const host = await contexts[0].newPage();
  const guest = await contexts[1].newPage();
  await openAs(host, ana, 'Ana', [pair(1, 0), pair(2, 0), pair(3, 1), gameRecord(9, [ana, cat])]);
  await openAs(guest, ben, 'Ben', [pair(3, 1), pair(4, 0), pair(5, 1)]);
  const paste = async (page: Page, id: string, text: string) => {
    const box = page.getByTestId(id);
    if (!(await box.isVisible())) await page.getByText('Use text instead').click();
    await box.fill(text);
  };
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Add a player' }).first().click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await paste(guest, 'offer-input', offer);
  await paste(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
  await expect(host.getByTestId('seat-s1')).toContainText('Ben', { timeout: 30_000 });
  await expect
    .poll(async () => {
      const count = (page: Page) =>
        page.evaluate(
          () =>
            new Promise<number>((done) => {
              const open = indexedDB.open('app');
              open.onsuccess = () => {
                const ask = open.result.transaction('records').objectStore('records').count();
                ask.onsuccess = () => {
                  open.result.close();
                  done(ask.result);
                };
              };
            }),
        );
      return [await count(host), await count(guest)];
    })
    .toEqual([6, 5]);
  // After a reload it comes from each phone's own storage.
  for (const [page, score] of [
    [host, 'Ana3 : 2B'],
    [guest, 'Ben2 : 3A'],
  ] as const) {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Leaderboard' })).toContainText(score);
  }
  for (const c of contexts) await c.close();
});

test('a phone that has lost its data gets its score back with one tap of the host', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const options = { viewport: { width: 360, height: 640 } };
  const contexts = [await browser.newContext(options), await browser.newContext(options)] as const;
  const host = await contexts[0].newPage();
  const guest = await contexts[1].newPage();
  await openAs(
    host,
    ana,
    'Ana',
    [gameRecord(1, [ana, ben], 0), gameRecord(2, [ana, ben], 1), gameRecord(3, [ana, ben], 1)].map(
      (g) => ({
        ...g,
        players: g.players.map((p) => (p.playerId === ben ? { ...p, name: 'Ben' } : p)),
      }),
    ),
  );
  await openAs(guest, pid('n'), 'ben', []);
  const paste = async (page: Page, id: string, text: string) => {
    const box = page.getByTestId(id);
    if (!(await box.isVisible())) await page.getByText('Use text instead').click();
    await box.fill(text);
  };
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Add a player' }).first().click();
  const offer = await host.getByTestId('code-text').inputValue();
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await paste(guest, 'offer-input', offer);
  await paste(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
  const ask = host.getByTestId('same-player');
  await expect(ask).toContainText('Is this the Ben you have played before (3 games)?', {
    timeout: 30_000,
  });
  if (process.env.SAME_SHOT !== undefined) await host.screenshot({ path: process.env.SAME_SHOT });
  expect(await problems(host)).toEqual([]);
  // By hand it is in the seat's dialog.
  await host.getByTestId('seat-s1').getByRole('button').click();
  await host.getByText('Played before on another phone?').click();
  await host.getByRole('button', { name: 'Ben (3 games)' }).click();
  await expect(host.getByTestId('same-choice')).toContainText('cannot be undone');
  if (process.env.SAME_SHOT !== undefined)
    await host.screenshot({ path: process.env.SAME_SHOT.replace('.png', '-dialog.png') });
  expect(await problems(host)).toEqual([]);
  await host.getByRole('button', { name: 'Close', exact: true }).click();
  await ask.getByRole('button', { name: 'Yes, same person' }).click();
  await expect(ask).toHaveCount(0);
  await expect
    .poll(async () => {
      await guest.waitForTimeout(500);
      return guest.evaluate(
        () =>
          new Promise<number>((done) => {
            const open = indexedDB.open('app');
            open.onsuccess = () => {
              const count = open.result.transaction('records').objectStore('records').count();
              count.onsuccess = () => {
                open.result.close();
                done(count.result);
              };
            };
          }),
      );
    })
    .toBe(3);
  await guest.reload();
  await expect(guest.getByRole('button', { name: 'Leaderboard' })).toContainText('ben2 : 1A');
  for (const c of contexts) await c.close();
});
