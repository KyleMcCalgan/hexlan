import { expect, test, type Page } from '@playwright/test';
import {
  LANDSCAPE,
  PORTRAIT,
  TICK,
  axeProblems,
  cardsHeld,
  handleSeven,
  layoutProblems,
  pieceCount,
  placeOne,
  rested,
  startGame,
  turnIsMine,
} from './support/game';

test.describe.configure({ mode: 'serial' });

/**
 * The game with the phone held upright (D-087): two browser contexts play it without ever needing to turn, and turn
 * it in the middle of a question to see that nothing is lost. One machine and a mouse: nothing here says anything
 * about thumbs, notches or phones.
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

/** A tap this soon after the buttons changed is taken for the second half of a double tap (Foot.tsx). */
const DOUBLE_TAP_MS = 450;

const SMALL_UPRIGHT = { width: 360, height: 640 };

const upright = (page: Page) => page.locator('.up-foot');

const held = async (p: Page, r: string) =>
  Number(await p.getByTestId(`hand-${r}`).locator('.count').textContent());

/** Two controls that cover each other or leave the screen, and anything a screen reader would stumble over. */
async function sound(page: Page): Promise<void> {
  // A sheet slides in; its place counts once it has arrived.
  await expect.poll(() => layoutProblems(page)).toEqual([]);
  expect(await axeProblems(page)).toEqual([]);
}

async function opening(pages: Page[]): Promise<void> {
  for (let i = await pieceCount(pages[0] as Page); i < 8; i += 1) {
    await expect.poll(() => placeOne(pages, i), { timeout: 15_000 }).toBe(true);
    for (const p of pages) await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
  }
}

async function whoRolls(host: Page, guest: Page): Promise<Page> {
  await expect
    .poll(async () => (await turnIsMine(host).count()) + (await turnIsMine(guest).count()))
    .toBe(1);
  return (await turnIsMine(host).count()) > 0 ? host : guest;
}

test('a whole turn upright: opening, roll, road, trades, and turning the phone in between', async ({
  browser,
}) => {
  test.slow();
  // A high limit: a seven must not take cards away from this story.
  const { host, guest, close } = await startGame(browser, { size: PORTRAIT, fixedHand: 12 });
  const pages = [host, guest];
  for (const p of pages) await expect(upright(p)).toBeVisible();

  // A house that waits for its tick is still there after turning the phone, both ways.
  const spots = (p: Page) => p.getByTestId('target-vertex');
  await expect
    .poll(async () => (await spots(host).count()) + (await spots(guest).count()))
    .toBe(54);
  const first = (await spots(host).count()) > 0 ? host : guest;
  await spots(first).nth(12).click({ force: true });
  const ask = first.getByTestId('callout');
  await expect(ask).toBeVisible();
  const chosen = first.locator('[data-chosen="true"]');
  const spot = (await chosen.getAttribute('data-id')) ?? '';
  await sound(first);
  await first.setViewportSize(LANDSCAPE);
  await expect(upright(first)).toHaveCount(0);
  await expect(ask).toBeVisible();
  await expect(chosen).toHaveAttribute('data-id', spot);
  await first.setViewportSize(PORTRAIT);
  await expect(upright(first)).toBeVisible();
  await expect(chosen).toHaveAttribute('data-id', spot);
  expect(await pieceCount(first)).toBe(0);
  await opening(pages);

  const me = await whoRolls(host, guest);
  const other = me === host ? guest : host;
  await sound(me);
  // The second tap of a double tap lands where End turn appears, and must not end the turn.
  await turnIsMine(me).dblclick();
  await handleSeven(me);
  await expect(me.getByTestId('prompt')).toHaveText('Your move');
  // Whoever waits has only the stack of cards where the buttons are on the own turn.
  await rested(other);
  await expect(other.getByRole('button', { name: 'End turn' })).toHaveCount(0);
  await expect(other.getByTestId('actions').getByRole('button')).toHaveCount(1);
  // The foot is as high as on the own turn, and a tap where Roll dice will be does not reach the board.
  const height = async (p: Page) => (await upright(p).boundingBox())?.height;
  expect(await height(other)).toBe(await height(me));
  const row = await other.getByTestId('actions').boundingBox();
  if (row === null) throw new Error('no button row');
  const roll = { x: row.x + row.width * 0.75, y: row.y + row.height / 2 };
  expect(
    await other.evaluate(
      (at) => document.elementFromPoint(at.x, at.y)?.getAttribute('data-testid'),
      roll,
    ),
  ).toBe('actions');
  await other.mouse.click(roll.x, roll.y);
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await expect(other.getByTestId('callout')).toHaveCount(0);
  // The player's own numbers, beside their points.
  await expect(other.getByTestId('my-stats')).toContainText(`Cards ${await cardsHeld(other)}`);
  await sound(other);

  const bricks = await held(me, 'brick');
  await me.getByTestId('target-edge').first().click({ force: true });
  await expect(me.getByTestId('callout')).toContainText('Build a road');
  await me.getByTestId('callout').getByRole('button', { name: 'Build a road' }).click();
  for (const p of pages) await expect.poll(() => pieceCount(p)).toBe(9);
  await expect.poll(() => held(me, 'brick')).toBe(bricks - 1);

  // One lumber for one wool: a tap in the hand gives, a tap above it asks. Turning keeps the half-made offer.
  await me.getByTestId('hand-lumber').getByRole('button').click();
  const sheet = me.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(me.getByTestId('hand-lumber')).toContainText('−1');
  await sound(me);
  await me.setViewportSize(LANDSCAPE);
  await expect(me.getByTestId('give-lumber')).toContainText('−1');
  await me.setViewportSize(PORTRAIT);
  await expect(me.getByTestId('hand-lumber')).toContainText('−1');
  await me.getByTestId('get-wool').click();
  const before = { lumber: await held(other, 'lumber'), wool: await held(other, 'wool') };
  await me.getByRole('button', { name: 'Propose' }).click();
  const offer = other.getByTestId('incoming-offer');
  await expect(offer).toBeVisible();
  await sound(other);
  await offer.getByRole('button', { name: 'Accept' }).click();
  await expect(offer).toContainText('You accepted');
  await expect(me.getByTestId('my-offer')).toContainText('Accepted');
  await sound(me);
  await me.getByRole('button', { name: /^Trade with (Ana|Ben)$/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => held(other, 'lumber')).toBe(before.lumber + 1);
  expect(await held(other, 'wool')).toBe(before.wool - 1);

  // The other player's points and the way to the end of the turn.
  await me.getByTestId('my-points').click();
  await expect(me.getByTestId('players').locator('tbody tr')).toHaveCount(2);
  await expect(me.getByRole('dialog')).toBeInViewport({ ratio: 1 });
  expect(await axeProblems(me)).toEqual([]);
  await me.getByRole('button', { name: 'Close', exact: true }).click();
  await me.getByRole('button', { name: 'End turn' }).click();
  await expect(turnIsMine(other)).toBeVisible();
  await close();
});

test('a seven upright on the smallest phone: discard, robber and steal', async ({ browser }) => {
  test.slow(); // plays turns until somebody rolls a seven
  const { host, guest, close } = await startGame(browser, {
    size: SMALL_UPRIGHT,
    fixedHand: 7,
    robberAnywhere: true,
  });
  const pages = [host, guest];
  await opening(pages);
  let me = host;
  for (let turn = 0; turn < 60; turn += 1) {
    me = await whoRolls(host, guest);
    await me.waitForTimeout(DOUBLE_TAP_MS);
    await turnIsMine(me).click();
    // On a seven the sheet for discarding takes the place of the small dice.
    const discard = me.getByTestId('discard');
    await expect(me.getByTestId('last-roll').or(discard).first()).toBeAttached();
    await expect(me.getByTestId('game')).toHaveAttribute('data-show', 'none', { timeout: 10_000 });
    if ((await discard.count()) > 0) break;
    await me.getByRole('button', { name: 'End turn' }).click();
  }
  const other = me === host ? guest : host;

  // Everybody holds more than seven: half goes, by tapping the hand, with the board still in sight.
  for (const p of [me, other]) {
    const panel = p.getByTestId('discard');
    await expect(panel).toBeVisible({ timeout: 10_000 });
    await sound(p);
    const before = await cardsHeld(p);
    const owed = Math.floor(before / 2);
    const confirm = panel.getByRole('button', { name: 'Confirm' });
    for (let n = 0; n < owed; n += 1) {
      await expect(confirm).toHaveAttribute('aria-disabled', 'true');
      await panel.locator('[data-hand]:not([aria-disabled])').first().click();
      // Half chosen, half to go: turning the phone must not start it again.
      if (n === 1) {
        await p.setViewportSize({ width: 640, height: 360 });
        await expect(panel).toContainText(`2 of ${owed}`);
        await p.setViewportSize(SMALL_UPRIGHT);
      }
    }
    await expect(panel).toContainText(`${owed} of ${owed}`);
    await confirm.click();
    await expect(panel).toHaveCount(0);
    await expect.poll(() => cardsHeld(p)).toBe(before - owed);
  }

  const tiles = me.getByTestId('target-hex');
  await expect(tiles).toHaveCount(18);
  const card = me.getByTestId('callout');
  for (let i = 0; i < 18; i += 1) {
    await tiles.nth(i).click({ force: true });
    await expect(tiles.nth(i)).toHaveAttribute('data-chosen', 'true');
    if ((await card.textContent())?.includes('You can steal from') === true) break;
  }
  await expect(card).toContainText('You can steal from');
  await sound(me);
  const mine = await cardsHeld(me);
  await card.getByRole('button', { name: TICK }).click();
  for (const p of pages) await rested(p);
  await expect.poll(() => cardsHeld(me)).toBe(mine + 1);
  await sound(me);
  await close();
});
