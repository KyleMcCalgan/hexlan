import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Going on with a game after an app was closed (D-082): a page reload stands for the closed app. Two browser
 * contexts on one machine, paired by pasted text; Chromium only, and nothing here says anything about phones
 * (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const PORTRAIT = { width: 360, height: 640 };
const LANDSCAPE = { width: 844, height: 390 };
const SHOTS = process.env.RESUME_SHOTS;

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS === undefined) return;
  const before = page.viewportSize();
  for (const [width, height] of [
    [360, 640],
    [640, 360],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${name}-${width}x${height}.png` });
  }
  if (before !== null) await page.setViewportSize(before);
}

async function healthy(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`)).toEqual([]);
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(wide).toBeLessThanOrEqual(0);
  const small = await page.locator('.menu-page button, dialog button').evaluateAll((all) =>
    all
      .map((el) => ({ name: el.textContent, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ name }) => name),
  );
  expect(small).toEqual([]);
}

/** Shows the host's code to the other phone and the answer back, both as text. */
async function pair(host: Page, guest: Page): Promise<void> {
  const paste = async (page: Page, id: string, text: string) => {
    const box = page.getByTestId(id);
    if (!(await box.isVisible())) await page.getByText('Use text instead').click();
    await box.fill(text);
  };
  await paste(guest, 'offer-input', await host.getByTestId('code-text').inputValue());
  await paste(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
}

const board = (page: Page) =>
  page.getByTestId('board').evaluate((el) => ({
    roads: el.dataset.roads,
    settlements: el.dataset.settlements,
  }));

/** One piece of the opening, for whoever is next; the same on both screens afterwards. */
async function placeNext(pages: Page[], n: number): Promise<void> {
  await expect
    .poll(
      async () => {
        for (const page of pages) {
          for (const kind of ['target-vertex', 'target-edge']) {
            const spots = page.getByTestId(kind);
            const count = await spots.count();
            if (count === 0) continue;
            await spots.nth((n * 7) % count).click({ force: true, timeout: 5_000 });
            await page
              .getByTestId('callout')
              .getByRole('button', { name: /^Place / })
              .click();
            return true;
          }
        }
        return false;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  for (const page of pages)
    await expect
      .poll(
        async () => {
          const b = await board(page);
          return Number(b.roads) + Number(b.settlements);
        },
        { timeout: 15_000 },
      )
      .toBe(n + 1);
}

/** What a player holds: the resource tokens and the points. */
const hand = (page: Page) =>
  page.getByTestId('game').evaluate((el) =>
    [...el.querySelectorAll('[data-testid="my-points"], [data-testid^="hand-"]')].map(
      // Without the badge that shows for a moment what has just come in.
      (x) => x.textContent.replace(/\+\d+$/, ''),
    ),
  );

test('both apps are closed and opened again, and the same game goes on', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(150_000);
  const contexts = [
    await browser.newContext({ viewport: PORTRAIT }),
    await browser.newContext({ viewport: PORTRAIT }),
  ];
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  const pages = [host, guest];
  const problems: string[] = [];
  for (const p of pages) p.on('pageerror', (e) => problems.push(e.message));
  const turn = async (size: { width: number; height: number }) => {
    for (const p of pages) await p.setViewportSize(size);
  };

  await host.goto('./');
  await host.getByLabel('Your name').fill('Ana');
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await host.getByRole('radio', { name: '2', exact: true }).check();
  await host.getByRole('switch', { name: 'Turn timer' }).uncheck();
  await host.getByRole('button', { name: 'Done' }).click();
  await host.getByRole('button', { name: 'Add a player' }).click();
  await guest.goto('./');
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await pair(host, guest);
  for (const p of pages)
    await p.getByRole('checkbox', { name: 'Ready' }).click({ timeout: 30_000 });
  await host.getByRole('button', { name: 'Start the game' }).click();
  for (const p of pages) await expect(p.getByTestId('game')).toBeVisible({ timeout: 15_000 });
  await turn(LANDSCAPE);
  for (const p of pages)
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  for (let n = 0; n < 8; n += 1) await placeNext(pages, n);
  for (const p of pages)
    await expect(p.getByTestId('game')).toHaveAttribute('data-show', 'none', { timeout: 10_000 });
  const before = [await board(host), await hand(host), await hand(guest)];
  // Five resources and the points.
  expect(await hand(host)).toHaveLength(6);

  // The host's app is closed without a word.
  await turn(PORTRAIT);
  await host.reload();
  const mine = host.getByTestId('unfinished');
  await expect(mine).toContainText('Ana');
  await expect(mine).toContainText('Ben');
  await expect(mine).toContainText('Turn 1');
  await healthy(host);
  await shot(host, 'home-host');
  // So is the guest's, which knows its seat without a name.
  await guest.reload();
  await expect(guest.getByTestId('unfinished')).toContainText('Your game with Ana');
  await healthy(guest);
  await shot(guest, 'home-guest');

  // Thrown away by accident, and taken back.
  await mine.getByRole('button', { name: 'Throw away' }).click();
  await expect(mine).toHaveCount(0);
  await healthy(host);
  await shot(host, 'home-undo');
  await host.getByRole('button', { name: 'Undo' }).click();

  // One tap leads to the code for the one player who is missing.
  await mine.getByRole('button', { name: 'Resume' }).click();
  await expect(host.getByRole('heading', { name: 'Call Ben back' })).toBeVisible();
  await healthy(host);
  await shot(host, 'call-back');
  await guest.getByRole('button', { name: 'Rejoin your game' }).click();
  await shot(guest, 'rejoin');
  await pair(host, guest);
  await turn(LANDSCAPE);
  for (const p of pages) {
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(p.getByTestId('pause')).toHaveCount(0);
  }
  expect([await board(host), await hand(host), await hand(guest)]).toEqual(before);
  const roll = (p: Page) => p.getByRole('button', { name: 'Roll dice' });
  await expect.poll(async () => (await roll(host).count()) + (await roll(guest).count())).toBe(1);
  const roller = (await roll(host).count()) > 0 ? host : guest;
  await roll(roller).click();
  for (const p of pages) await expect(p.getByTestId('last-roll')).toBeAttached();

  // Only the guest's app is closed: the host calls them back, and the ordinary way in works as well.
  await guest.reload();
  await guest.setViewportSize(PORTRAIT);
  await guest.getByLabel('Your name').fill('Ben');
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await expect(host.getByTestId('pause')).toBeVisible({ timeout: 30_000 });
  await shot(host, 'paused');
  await host.getByRole('button', { name: 'Reconnect Ben' }).click();
  await pair(host, guest);
  await expect(guest.getByTestId('game')).toBeVisible({ timeout: 30_000 });
  await expect(host.getByTestId('pause')).toHaveCount(0);

  // The host closes the game on purpose: the guest hears that it can go on later.
  await guest.setViewportSize(LANDSCAPE);
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('button', { name: 'Close the game' }).click();
  await shot(host, 'leave');
  await host.getByTestId('leave').getByRole('button', { name: 'Close the game' }).click();
  await expect(guest.getByTestId('closed')).toContainText('The game is saved');
  await healthy(guest);
  await shot(guest, 'host-closed');
  await expect(mine.getByRole('button', { name: 'Resume' })).toBeVisible();
  expect(problems).toEqual([]);
  for (const c of contexts) await c.close();
});
