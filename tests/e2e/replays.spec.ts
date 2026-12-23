import { expect, test, type Page } from '@playwright/test';
import type { StoredReplay } from '../../src/persistence';
import { SHAPES, configOn } from '../kit/board-map-kit';
import { playedGame, type PlayedGame } from '../kit/replay-kit';
import { axeProblems, layoutProblems } from './support/game';
import { openWithReplays } from './support/replays';

/** The list of finished games (PF-07), with replays put straight into the browser's database. */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
];
const SHOTS = process.env.REPLAY_SHOTS;

const games: PlayedGame[] = [];
const game = (n: number): PlayedGame => (games[n] ??= playedGame({ n }));
const several = (count: number, over: (n: number) => Partial<StoredReplay> = () => ({})) =>
  Array.from({ length: count }, (_, i) => ({ game: game(i + 1), over: over(i + 1) }));

const items = (page: Page) => page.getByRole('list', { name: 'Past games' }).locator(':scope > li');

async function toReplays(page: Page): Promise<void> {
  // The splash covers Home on the first opening.
  await page.getByRole('button', { name: /^Replays/ }).click();
  await expect(page.getByTestId('replays')).toBeVisible();
}

const look = async (page: Page, name: 'Cards' | 'List') => {
  await page.getByTestId('replays').getByText(name, { exact: true }).click();
  await expect(page.getByRole('radio', { name })).toBeChecked();
};

const storedLook = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((done) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const ask = open.result.transaction('settings').objectStore('settings').get('replays');
          ask.onsuccess = () => {
            open.result.close();
            done((ask.result as { look?: string } | undefined)?.look);
          };
        };
      }),
  );

/** What the general checks do not see: the parts of this page on top of or out of each other. */
async function cramped(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const box = (el: Element) => el.getBoundingClientRect();
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
    const ribbon = document.querySelector('[data-testid="replays"] .ribbon');
    const top = document.querySelector('.replay-top');
    if (ribbon && top && overlap(box(ribbon), box(top))) out.push('the title covers the top row');
    for (const item of document.querySelectorAll('.replay-card, .replay-row')) {
      const around = box(item);
      const buttons = [...item.querySelectorAll('.map-star, .replay-more')];
      for (const el of buttons) {
        const b = box(el);
        if (b.width < 43.5 || b.height < 43.5) out.push('a button is small');
        if (b.left < around.left - 1 || b.right > around.right + 1) out.push('a button sticks out');
      }
      const [star, more] = buttons;
      if (star && more && overlap(box(star), box(more))) out.push('star over options');
      const title = item.querySelector('.replay-title');
      if (title && more && overlap(box(title), box(more))) out.push('options over the title');
      for (const line of item.querySelectorAll('.replay-players li')) {
        if (box(line).height > 24) out.push(`a player takes two lines: ${line.textContent}`);
        if (box(line).right > around.right + 1) out.push('a player sticks out');
        const points = line.querySelector('.replay-points');
        if (points && box(points).right > around.right) out.push('points stick out');
      }
      if (item.classList.contains('replay-row') && around.height > 80)
        out.push(`a row is ${Math.round(around.height)} px high`);
    }
    return out;
  });
}

async function checked(page: Page, name: string): Promise<void> {
  expect(await layoutProblems(page), name).toEqual([]);
  expect(await cramped(page), name).toEqual([]);
  expect(await axeProblems(page), name).toEqual([]);
}

test('shows games as cards or as a list, and opens one with a tap', async ({ page }) => {
  await openWithReplays(page, several(2));
  await toReplays(page);
  await expect(page.getByRole('radio', { name: 'Cards' })).toBeChecked();
  await expect(items(page)).toHaveCount(2);
  const winner = game(2).replay.players.find((p) => p.id === game(2).record.winner)?.name ?? '';
  // The newest first.
  await expect(items(page).first()).toContainText(`${winner} won`);
  await expect(items(page).first()).toContainText('Standard island');
  await expect(items(page).first().locator('svg.thumb path.replay-house').first()).toBeAttached();

  await look(page, 'List');
  await expect(page.locator('.replay-row')).toHaveCount(2);
  await expect(page.locator('svg.thumb')).toHaveCount(0);
  // Kept while the app is open.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await toReplays(page);
  await expect(page.getByRole('radio', { name: 'List' })).toBeChecked();

  // A tap on the players, not only on the title.
  await page.locator('.replay-row').first().locator('.replay-players').click({ force: true });
  await expect(page.getByTestId('replay')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the replays' }).click();
  await look(page, 'Cards');
  await page
    .getByRole('button', { name: /^Watch: / })
    .first()
    .click();
  await expect(page.getByTestId('replay')).toBeVisible();
});

test('remembers the look after the app is opened again', async ({ page }) => {
  await openWithReplays(page, several(1));
  await toReplays(page);
  await look(page, 'List');
  // The choice is written a moment later.
  await expect.poll(() => storedLook(page)).toBe('list');
  await page.reload();
  await toReplays(page);
  await expect(page.getByRole('radio', { name: 'List' })).toBeChecked();
});

test('names a game, keeps one, and deletes with a way back', async ({ page }) => {
  await openWithReplays(page, several(2));
  await toReplays(page);
  const first = items(page).first();
  const second = items(page).nth(1);

  const star = second.getByRole('button', { name: /^Keep for good: / });
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');

  const more = first.getByRole('button', { name: /^Name, keep or delete: / });
  await more.click();
  const dialog = page.getByTestId('replay-options');
  await expect(dialog).toContainText(`${game(2).replay.moves.length} moves`);
  await dialog.getByLabel('Name').fill('  New Year  ');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(first).toContainText('New Year');
  const named = first.getByRole('button', { name: 'Name, keep or delete: New Year' });
  await expect(named).toBeFocused();
  await expect(first.getByRole('button', { name: 'Keep for good: New Year' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await named.click();
  await dialog.getByRole('switch', { name: 'Keep for good' }).click();
  await expect(dialog.getByRole('switch', { name: 'Keep for good' })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(named).toBeFocused();

  await named.click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(items(page)).toHaveCount(1);
  await expect(page.getByTestId('replay-removed')).toContainText('New Year is deleted.');
  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(items(page)).toHaveCount(2);
  await expect(named).toBeFocused();

  await named.click();
  await dialog.getByRole('button', { name: 'Watch' }).click();
  await expect(page.getByTestId('replay')).toBeVisible();
});

test('says how many games a lower limit deletes, before it does', async ({ page }) => {
  // Twelve games, one of them kept: eleven count.
  await openWithReplays(
    page,
    several(12, (n) => ({ kept: n === 1 })),
  );
  await toReplays(page);
  const settings = page.getByRole('button', { name: 'Settings' });
  await settings.click();
  const dialog = page.getByTestId('replay-settings');
  const limit = (name: string) => dialog.getByRole('radio', { name });
  await expect(limit('25')).toBeChecked();

  await limit('10').check({ force: true });
  await expect(dialog).toContainText('The oldest game goes. Games kept for good stay.');
  await expect(dialog.getByRole('button', { name: 'Delete 1 game' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Leave it at 25' }).click();
  await expect(limit('25')).toBeChecked();
  await expect(limit('25')).toBeFocused();
  await expect(page.getByTestId('replay-lower')).toHaveCount(0);

  await limit('All').check({ force: true });
  await expect(page.getByTestId('replay-lower')).toHaveCount(0);
  await limit('10').check({ force: true });
  await dialog.getByRole('button', { name: 'Keep them all' }).click();
  await expect(limit('All')).toBeChecked();
  await limit('10').check({ force: true });
  await dialog.getByRole('button', { name: 'Delete 1 game' }).click();
  await expect(limit('10')).toBeChecked();
  await expect(page.getByTestId('replay-lower')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(settings).toBeFocused();
});

test('says so when there is nothing to watch, and when saving is off', async ({ page }) => {
  await openWithReplays(page, []);
  await toReplays(page);
  const empty = page.getByTestId('no-replays');
  await expect(empty).toContainText('Every game that somebody wins is saved here');
  await page.getByRole('button', { name: 'Settings' }).click();
  const saving = page.getByRole('switch', { name: 'Save finished games' });
  await saving.click();
  await expect(saving).not.toBeChecked();
  await page.getByTestId('replay-settings').getByRole('button', { name: 'Close' }).click();
  await expect(empty).toContainText('Saving is off.');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await checked(page, `empty at ${size.width}`);
  }
});

test('shows a long collection a part at a time', async ({ page }) => {
  await openWithReplays(page, several(26));
  await toReplays(page);
  await expect(items(page)).toHaveCount(24);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(items(page)).toHaveCount(26);
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);
  await expect(
    items(page)
      .nth(24)
      .getByRole('button', { name: /^Watch: / }),
  ).toBeFocused();
});

test('fits long names, four players and a large drawn map at every size', async ({ page }) => {
  test.slow();
  const names = ['Maximiliane Wolfgang', 'WWWWWWWWWWWWWWWWWWWW', 'Bartholomew Oakfield', 'Al'];
  const large = playedGame({ n: 40, players: 4, names, config: configOn(SHAPES.wide) });
  const full = playedGame({ n: 41, players: 4, config: configOn(SHAPES.full), target: 6 });
  await openWithReplays(page, [
    {
      game: large,
      over: {
        name: 'The very long evening at the lake house',
        map: 'Archipelago of the far north',
      },
    },
    { game: full, over: { kept: true } },
    { game: playedGame({ n: 3, players: 3 }), over: { name: 'W'.repeat(40) } },
    { game: game(2) },
    { game: game(1) },
  ]);
  await toReplays(page);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    const at = `${size.width}x${size.height}`;
    for (const name of ['Cards', 'List'] as const) {
      await look(page, name);
      await checked(page, `${name} at ${at}`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-long-${at}.png`, fullPage: true });
    }
    await page.getByRole('button', { name: /^Name, keep or delete: The very/ }).click();
    await checked(page, `options at ${at}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/options-long-${at}.png` });
    await page.getByTestId('replay-options').getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await checked(page, `settings at ${at}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/settings-${at}.png` });
    await page.getByTestId('replay-settings').getByRole('button', { name: 'Close' }).click();
  }
});
