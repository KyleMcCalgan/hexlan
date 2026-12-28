import { expect, test, type Page } from '@playwright/test';
import { totalVp } from '../../src/engine/scoring';
import { SHAPES, configOn } from '../kit/board-map-kit';
import { PAINTS, playedGame, type PlayedGame } from '../kit/replay-kit';
import { axeProblems, layoutProblems } from './support/game';
import { replaysCard } from './support/home';
import { openWithReplays } from './support/replays';

const SIZES = [
  [360, 640],
  [390, 844],
  [640, 360],
  [844, 390],
] as const;

async function watch(page: Page, game: PlayedGame, size: readonly [number, number] = SIZES[0]) {
  await page.setViewportSize({ width: size[0], height: size[1] });
  await openWithReplays(page, [{ game }]);
  await replaysCard(page).click();
  await page.getByRole('button', { name: /^Watch:/ }).click();
}

const screen = (page: Page) => page.getByTestId('replay');
const at = (page: Page, position: number) =>
  expect(screen(page)).toHaveAttribute('data-position', String(position));
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const jump = (page: Page, position: number) => page.getByRole('slider').fill(String(position));
const boardReady = (page: Page) =>
  expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });

/** Every panel against the state the game itself was in after this many moves. */
async function panelsShow(page: Page, game: PlayedGame, position: number): Promise<void> {
  await at(page, position);
  const state = game.states[position];
  if (state === undefined) throw new Error('no state');
  for (const id of state.seatOrder) {
    const seat = state.seats[id];
    if (seat === undefined) continue;
    const panel = page.getByTestId(`watch-seat-${id}`);
    await expect(panel.locator('.watch-points')).toHaveText(String(totalVp(state, seat)));
    const counts = await panel
      .locator('.watch-count')
      .evaluateAll((all) => all.map((el) => Number(el.firstChild?.textContent)));
    const h = seat.hand;
    expect(counts).toEqual([h.brick, h.lumber, h.wool, h.grain, h.ore]);
    const held = seat.devCards.filter((c) => !c.played).length;
    const text = (await panel.locator('.watch-cards > span').first().textContent()) ?? '';
    const shown = [...text.matchAll(/×(\d+)/g)].reduce((sum, [, n]) => sum + Number(n), 0);
    expect(shown).toBe(held);
  }
}

test('moves through a game by move, by turn and with the bar, and shows every hand', async ({
  page,
}) => {
  const game = playedGame({ players: 4, target: 6 });
  const end = game.log.moves.length;
  await watch(page, game, SIZES[1]);
  await at(page, 0);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused();
  await expect(page.getByTestId('caption')).toContainText('The board before the first move.');
  await expect(page.getByRole('button', { name: 'One move back' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await press(page, 'One move forward');
  await panelsShow(page, game, 1);
  await press(page, 'One turn forward');
  await press(page, 'One turn forward');
  const turnStart = Number(await screen(page).getAttribute('data-position'));
  expect(turnStart).toBeGreaterThan(1);
  await press(page, 'One move forward');
  await press(page, 'One turn back');
  await at(page, turnStart);
  await press(page, 'One move back');
  await at(page, turnStart - 1);

  for (const position of [Math.floor(end / 3), Math.floor(end / 2), end - 1]) {
    await jump(page, position);
    await panelsShow(page, game, position);
    await expect(page.getByRole('slider')).toHaveAttribute(
      'aria-valuetext',
      `Move ${position} of ${end}`,
    );
  }
  await boardReady(page);
  const state = game.states[end - 1];
  await expect(page.getByTestId('board')).toHaveAttribute('data-robber', state?.robberHex ?? '');
  await expect(page.getByTestId('board')).toHaveAttribute(
    'data-roads',
    String(Object.keys(state?.pieces.roads ?? {}).length),
  );
  await jump(page, end);
  await panelsShow(page, game, end);
  const winner = game.states[end]?.winner ?? 's0';
  const name = game.states[end]?.seats[winner]?.name ?? '';
  await expect(page.getByTestId('caption')).toContainText(`${name} won the game.`);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Own colours (D-090) come from what the list has noted of the game.
  const fills = await page
    .locator('.watch-seat .watch-head > svg:first-child > *')
    .evaluateAll((all) => all.map((el) => getComputedStyle(el).fill));
  const rgb = PAINTS.map((hex) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
  });
  expect([...fills].sort()).toEqual([...rgb].sort());
});

test('plays to the end, pauses at any step by hand, and takes keys', async ({ page }) => {
  const game = playedGame({ players: 2 });
  const end = game.log.moves.length;
  await watch(page, game);
  const caption = page.getByTestId('caption');
  await press(page, 'Play');
  await expect(caption).toHaveAttribute('aria-live', 'off');
  await expect(screen(page)).not.toHaveAttribute('data-position', '0');
  await press(page, 'One move forward');
  await expect(caption).toHaveAttribute('aria-live', 'polite');
  const stopped = await screen(page).getAttribute('data-position');
  await page.waitForTimeout(1500);
  await expect(screen(page)).toHaveAttribute('data-position', stopped ?? '');

  await press(page, 'Speed: 1 times');
  await press(page, 'Speed: 2 times');
  await expect(page.getByRole('button', { name: 'Speed: 4 times' })).toBeVisible();
  await jump(page, end - 4);
  await press(page, 'Play');
  await at(page, end);
  await press(page, 'Play again from the start');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

  // Hiding the app stops it.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

  await jump(page, 0);
  await page.getByRole('button', { name: 'Play', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await at(page, 2);
  await page.keyboard.press('ArrowLeft');
  await at(page, 1);
  await page.keyboard.press('Shift+ArrowRight');
  expect(Number(await screen(page).getAttribute('data-position'))).toBeGreaterThan(1);
  await page.keyboard.press('Shift+ArrowLeft');
  await at(page, 0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  // The bar uses the arrows itself: one move, not two.
  await jump(page, 10);
  await page.getByRole('slider').focus();
  await page.keyboard.press('ArrowRight');
  await at(page, 11);

  await page.getByTestId('watch-seat-s0').click();
  await page.keyboard.press('ArrowRight');
  await at(page, 11);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(screen(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('replays')).toBeVisible();
});

test("a player's page shows their cards at that move", async ({ page }) => {
  const game = playedGame({ players: 3, target: 6 });
  const position = Math.floor(game.log.moves.length * 0.8);
  await watch(page, game, SIZES[1]);
  await jump(page, position);
  const state = game.states[position];
  const seat = state?.seats.s1;
  if (state === undefined || seat === undefined) throw new Error('no state');
  await page.getByTestId('watch-seat-s1').click();
  const dialog = page.getByRole('dialog', { name: seat.name });
  const hand = Object.values(seat.hand).reduce((sum, n) => sum + n, 0);
  await expect(dialog).toContainText(`${totalVp(state, seat)} points`);
  await expect(dialog).toContainText(hand === 1 ? '1 resource card' : `${hand} resource cards`);
  await expect(dialog.getByTestId('open-cards').locator('.watch-count')).toHaveCount(5);
  await expect(dialog.getByRole('button', { name: /Offer|Trade/ })).toHaveCount(0);
  expect(await axeProblems(page)).toEqual([]);
});

for (const players of [2, 3, 4] as const)
  test(`fits every screen with ${players} players, flat and 3D`, async ({ page }) => {
    const game = playedGame({ players, target: 6 });
    const position = Math.floor(game.log.moves.length * 0.6);
    await watch(page, game);
    await jump(page, position);
    await boardReady(page);
    for (const renderer of ['3d', 'flat']) {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await expect
          .poll(() => layoutProblems(page), { message: `${width}x${height}` })
          .toEqual([]);
        await at(page, position);
        for (const button of await page.locator('.watch button, .watch input').all()) {
          const box = await button.boundingBox();
          expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44);
        }
      }
      expect(await axeProblems(page)).toEqual([]);
      if (renderer === '3d') {
        await press(page, 'Flat board');
        await expect(page.getByTestId('flat-surface')).toBeVisible();
      }
    }
    await press(page, '3D board');
    await boardReady(page);
    await at(page, position);
  });

test('the board keeps its place from step to step', async ({ page }) => {
  const game = playedGame({ players: 4, target: 6 });
  await watch(page, game);
  await boardReady(page);
  await press(page, 'Flat board');
  const drawn = page.locator('.flat-board');
  await expect(drawn).toHaveAttribute('style', /width/);
  const before = await drawn.boundingBox();
  const boxes = async () => ({
    caption: await page.getByTestId('caption').boundingBox(),
    panel: await page.getByTestId('watch-seat-s3').boundingBox(),
  });
  const parts = await boxes();
  for (let p = 0; p <= game.log.moves.length; p += 17) {
    await jump(page, p);
    await at(page, p);
    expect(await boxes()).toEqual(parts);
  }
  expect(await drawn.boundingBox()).toEqual(before);
});

test('shows a large drawn map', async ({ page }) => {
  const game = playedGame({ players: 4, target: 5, config: configOn(SHAPES.full) });
  await watch(page, game);
  await jump(page, game.log.moves.length);
  await boardReady(page);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => layoutProblems(page)).toEqual([]);
  }
  await press(page, 'Flat board');
  await expect(page.getByTestId('flat-surface')).toBeVisible();
  await at(page, game.log.moves.length);
});

test('a long game follows the bar while it is dragged', async ({ page }) => {
  // 120 steps with the 3D board drawn without a graphics card took 25 to 30 seconds in CI.
  test.setTimeout(90_000);
  const game = playedGame({ n: 23, players: 4, target: 10 });
  const end = game.log.moves.length;
  expect(end).toBeGreaterThan(2400);
  await watch(page, game, SIZES[1]);
  await boardReady(page);
  const bar = await page.getByRole('slider').boundingBox();
  if (bar === null) throw new Error('no bar');
  const y = bar.y + bar.height / 2;
  await page.mouse.move(bar.x + 14, y);
  await page.mouse.down();
  await page.evaluate(() => {
    const gaps: number[] = [];
    Reflect.set(window, 'gaps', gaps);
    let last = performance.now();
    const tick = (now: number) => {
      gaps.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const from = Date.now();
  await page.mouse.move(bar.x + bar.width - 14, y, { steps: 120 });
  await page.mouse.up();
  await at(page, end);
  const gaps = await page.evaluate(() => Reflect.get(window, 'gaps') as number[]);
  gaps.sort((x, z) => x - z);
  const of = (part: number) => Math.round(gaps[Math.floor((gaps.length - 1) * part)] ?? 0);
  test.info().annotations.push({
    type: 'drag',
    description: `${end} moves, ${Date.now() - from} ms, frame median ${of(0.5)}, 95% ${of(0.95)}, worst ${of(1)}`,
  });
});

test('says when a replay cannot be read, and leads back', async ({ page }) => {
  const game = playedGame();
  await page.setViewportSize({ width: 360, height: 640 });
  const broken = { ...game, replay: { ...game.replay, steps: [] } };
  await openWithReplays(page, [{ game: broken }]);
  await replaysCard(page).click();
  await page.getByRole('button', { name: /^Watch:/ }).click();
  await expect(page.getByRole('alert')).toContainText('cannot be read');
  expect(await axeProblems(page)).toEqual([]);
  await press(page, 'Back to the replays');
  await expect(page.getByTestId('replays')).toBeVisible();
});

test('a fresh start shows the flat board, and the choice of 3D survives a reload', async ({
  page,
}) => {
  await openWithReplays(page, [{ game: playedGame({ players: 2, target: 5 }) }], {
    flatBoard: true,
  });
  const board = page.getByTestId('board');
  const open = async () => {
    await replaysCard(page).click();
    await page.getByRole('button', { name: /^Watch:/ }).click();
  };
  await open();
  await expect(board).toHaveAttribute('data-renderer', 'flat');
  await press(page, '3D board');
  await boardReady(page);
  await expect(board).toHaveAttribute('data-renderer', '3d');
  await page.reload();
  await open();
  await expect(board).toHaveAttribute('data-renderer', '3d');
});
