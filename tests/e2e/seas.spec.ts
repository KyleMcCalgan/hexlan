import { expect, test, type Page } from '@playwright/test';
import type { GameState } from '../../src/engine';
import { play, problemsOf } from './support/computer';
import { playCard } from './support/home';
import { playSeas } from './support/seas';
import { askGold, askNeutral, sailingGame } from './support/seas-games';

/**
 * The screens of Seas, in games against the computer. All but the first start from a saved game at the moment in
 * question. The development build has the opponent that plays without waiting.
 */
test.beforeEach(async ({ request }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough for these flows');
  test.setTimeout(90_000);
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v3`);
});

const UPRIGHT = { width: 360, height: 640 };
const SIDEWAYS = { width: 640, height: 360 };
const BOTH = [
  ['upright', UPRIGHT],
  ['sideways', SIDEWAYS],
] as const;

async function home(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto('./?steady-opponent');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

async function resumed(page: Page, size: { width: number; height: number }, state: GameState) {
  await home(page, size);
  await playSeas(page, state);
  await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });
}

/** A spot on the board, by the start of its name. The spots are small, so the click goes straight to it. */
const spot = (page: Page, name: string) => page.getByTestId('board').getByLabel(name).first();
const tap = (page: Page, name: string) => spot(page, name).click({ force: true });
const callout = (page: Page) => page.getByTestId('callout');
const yes = (page: Page, name: string) =>
  callout(page).getByRole('button', { name, exact: true }).click();
const ships = (page: Page) => page.getByTestId('board').getByTestId('ship');
const card = (page: Page, r: string) => page.getByTestId(`hand-${r}`).locator('.count');

test('choosing Seas against the computer and opening with a ship', async ({ page }) => {
  const problems = problemsOf(page);
  await home(page, UPRIGHT);
  await playCard(page).click();
  await play(page).getByRole('textbox').fill('Ana');
  await play(page)
    .getByRole('button', { name: /computer/i })
    .click();
  await page.getByTestId('game-seas').click();
  // One scenario, one opponent: nothing else to choose.
  await expect(page.getByTestId('scenario')).toHaveCount(1);
  await expect(page.getByTestId('opponent-simple')).toBeVisible();
  await play(page)
    .getByRole('button', { name: /^(Start|Play)/ })
    .last()
    .click();
  await expect(page.getByTestId('board')).toBeVisible({ timeout: 30_000 });

  // A place beside one tile lies at the coast, so a road or a ship can start there.
  const places = page.getByTestId('target-vertex');
  await expect(places.first()).toBeAttached({ timeout: 20_000 });
  const names = await places.evaluateAll((all) => all.map((x) => x.getAttribute('aria-label')));
  await places.nth(names.findIndex((x) => x?.includes(',') === false)).click({ force: true });
  await yes(page, 'Place the settlement here');
  const way = page.getByTestId('board').getByLabel('Coast between');
  await expect(way.first()).toBeAttached();
  await way.first().click({ force: true });
  await page.getByTestId('choose-ship').click();
  await expect(ships(page).first()).toBeAttached();
  expect(problems).toEqual([]);
});

for (const [way, size] of BOTH) {
  test(`building a ship or a road, ${way}`, async ({ page }) => {
    const problems = problemsOf(page);
    await resumed(page, size, sailingGame());
    await expect(ships(page)).toHaveCount(2);
    const roads = await page.getByTestId('road').count();

    // Where both fit, the card has a button for each and no tick.
    await tap(page, 'Coast between');
    await expect(callout(page).getByRole('button')).toHaveCount(3);
    await page.getByTestId('choose-ship').click();
    await expect(ships(page)).toHaveCount(3);
    await expect(card(page, 'wool')).toHaveText('1');
    await expect(card(page, 'lumber')).toHaveText('1');

    await tap(page, 'Coast between');
    await page.getByTestId('choose-road').click();
    await expect(page.getByTestId('road')).toHaveCount(roads + 1);
    await expect(card(page, 'lumber')).toHaveText('0');
    expect(problems).toEqual([]);
  });

  test(`moving a ship, ${way}`, async ({ page }) => {
    const problems = problemsOf(page);
    await resumed(page, size, sailingGame());
    await tap(page, 'Your ship');
    await expect(page.getByTestId('carrying')).toBeVisible();
    // Only the places for this ship are left; the cross puts it down again.
    await expect(page.getByTestId('board').getByLabel('Coast between')).toHaveCount(0);
    await page.getByRole('button', { name: 'Leave it there' }).click();
    await expect(page.getByTestId('carrying')).toHaveCount(0);

    await tap(page, 'Your ship');
    await tap(page, 'Move the ship to');
    await yes(page, 'Move the ship here');
    await expect(page.getByTestId('carrying')).toHaveCount(0);
    await expect(ships(page)).toHaveCount(2);
    // Once a turn.
    await expect(page.getByTestId('board').getByLabel('Your ship')).toHaveCount(0);
    await expect(card(page, 'lumber')).toHaveText('2');
    expect(problems).toEqual([]);
  });

  test(`gold, ${way}`, async ({ page }) => {
    const problems = problemsOf(page);
    await resumed(
      page,
      size,
      sailingGame((s) => {
        askGold(s);
      }),
    );
    const gold = page.getByTestId('gold');
    await expect(gold).toBeVisible();
    await page.waitForTimeout(450);
    const take = page.getByRole('button', { name: /^Take/ });
    await expect(take).toHaveAttribute('aria-disabled', 'true');
    for (const r of ['ore', 'brick'])
      await (
        way === 'upright'
          ? gold.getByTestId(`get-${r}`)
          : gold.getByTestId(`pick-${r}`).getByRole('button').first()
      ).click({ force: true });
    await take.click();
    await expect(gold).toHaveCount(0);
    await expect(card(page, 'ore')).toHaveText('3');
    await expect(card(page, 'brick')).toHaveText('3');
    expect(problems).toEqual([]);
  });

  test(`the pirate, ${way}`, async ({ page }) => {
    const problems = problemsOf(page);
    await resumed(
      page,
      size,
      sailingGame((s) => {
        s.turn.phase = 'ROBBER_MOVE';
        s.turn.resumePhase = 'MAIN';
      }),
    );
    // Both can be tapped at once.
    await expect(spot(page, 'Move the robber')).toBeAttached();
    await expect(spot(page, 'Move the pirate to')).toBeAttached();
    await page.getByTestId('pirate-off').click();
    await expect(page.getByRole('button', { name: 'Send the pirate off the map' })).toBeVisible();
    await page.getByRole('button', { name: 'Not here' }).click();
    await tap(page, 'Move the pirate to');
    // Upright, a tap right after the foot changed counts as the second half of a double tap (Foot.tsx).
    await page.waitForTimeout(450);
    await yes(page, 'Move the pirate here');
    await expect(page.getByTestId('pirate-off')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'End turn' })).toBeEnabled();
    expect(problems).toEqual([]);
  });

  test(`a neutral piece and trade tokens, ${way}`, async ({ page }) => {
    const problems = problemsOf(page);
    await resumed(page, size, sailingGame(askNeutral));
    const roads = await page.getByTestId('road').count();
    await tap(page, 'Neutral road');
    await expect(callout(page)).toBeVisible();
    const colours = callout(page).locator('[data-testid^="choose-"]');
    if ((await colours.count()) > 0) await colours.first().click();
    else await yes(page, 'Place the neutral road here');
    await expect(page.getByTestId('road')).toHaveCount(roads + 1);

    const tokens = page.getByTestId('tokens-button');
    await expect(tokens).toContainText('5');
    await tokens.click();
    await expect(page.getByTestId('token-knight')).toHaveAttribute('aria-disabled', 'true');
    await page.getByTestId('token-trade').click();
    const give = page.getByTestId('give-back');
    await expect(give).toBeVisible();
    await page.waitForTimeout(450);
    const hand =
      way === 'upright'
        ? page.getByTestId('hand-wool').getByRole('button')
        : give.getByTestId('pick-wool').getByRole('button').first();
    await hand.click({ force: true });
    await hand.click({ force: true });
    await page.getByRole('button', { name: /^Give/ }).last().click();
    await expect(give).toHaveCount(0);
    await expect(tokens).toContainText('4');
    // Once a turn.
    await tokens.click();
    await expect(page.getByTestId('token-robber')).toHaveAttribute('aria-disabled', 'true');
    expect(problems).toEqual([]);
  });
}

test('the second roll of a turn, and winning with points for an island', async ({ page }) => {
  const problems = problemsOf(page);
  const state = sailingGame((s) => {
    const me = s.seats.s0;
    if (me === undefined) return;
    me.bonusVp = { islands: 2 };
    me.hand.ore += 1;
    s.bank.ore -= 1;
    s.config.victoryTarget = 5;
    s.turn.phase = 'PRE_ROLL';
    s.turn.diceRolled = false;
    s.turn.firstRoll = [3, 5];
  });
  await resumed(page, UPRIGHT, state);
  await expect(page.getByTestId('first-roll')).toHaveText('8');
  await expect(page.getByText('Roll again')).toBeVisible();
  await page.goto('about:blank');

  state.turn.phase = 'MAIN';
  state.turn.diceRolled = true;
  Reflect.deleteProperty(state.turn, 'firstRoll');
  await resumed(page, UPRIGHT, state);
  await page.getByTestId('my-points').click();
  await expect(page.getByRole('columnheader', { name: 'Islands' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).first().click();
  await page
    .locator('[data-testid="target-vertex"][data-piece="city"]')
    .first()
    .click({ force: true });
  await callout(page)
    .getByRole('button', { name: /^Build/ })
    .first()
    .click();
  await expect(page.getByTestId('end')).toBeVisible({ timeout: 15_000 });
  expect(problems).toEqual([]);
});
