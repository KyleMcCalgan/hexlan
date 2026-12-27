import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { inRules, pickStyle } from './support/rules';
import { hostGame } from './support/home';

/** The rules page (D-086): everything on one screen, the rules themselves behind their tiles. */
test.beforeEach(async ({ page, request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await hostGame(page, 'Ana');
  await page.getByRole('button', { name: 'Rules and options' }).click();
});

const SHOTS = process.env.RULES_SHOTS;
const SIZES = [
  { width: 360, height: 640 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];

async function look(page: Page, name: string): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await page.waitForTimeout(100);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`),
      name,
    ).toEqual([]);
    const wrong = await page.evaluate(() => {
      const found: string[] = [];
      if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
      for (const el of document.querySelectorAll('.menu-page button, .bar label')) {
        const box = el.getBoundingClientRect();
        if (box.height > 0 && (box.height < 43.5 || box.width < 43.5))
          found.push(`small target: ${el.textContent}`);
      }
      // The tick of a chosen tile stands out by 5 px.
      for (const el of document.querySelectorAll('.rules *, .dialog-body *'))
        if (
          !el.matches('input, .sr-only, :has(.rules-count)') &&
          el.scrollWidth > el.clientWidth + 5 &&
          el.clientWidth
        )
          found.push(
            `too wide: ${String(el.getAttribute('class'))} ${el.textContent.slice(0, 40)}`,
          );
      return found;
    });
    expect(wrong, `${name} ${size.width}`).toEqual([]);
    if (SHOTS !== undefined)
      await page.screenshot({ path: `${SHOTS}/${name}-${size.width}x${size.height}.png` });
  }
  await page.setViewportSize({ width: 360, height: 640 });
}

test('all rules are in sight at once, and each group fits a phone', async ({ page }) => {
  test.setTimeout(120_000);
  for (const size of [SIZES[0], SIZES[2]]) {
    if (size === undefined) continue;
    await page.setViewportSize(size);
    await expect(page.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('rules-supplies')).toBeInViewport({ ratio: 1 });
  }
  await look(page, 'page');
  for (const group of ['board', 'start', 'time', 'trade', 'robber', 'supplies'] as const)
    await inRules(page, group, () => look(page, group));
  await page.getByRole('button', { name: 'Game style' }).click();
  await look(page, 'style');
});

test('what the host has changed stands out, and Reset takes it back but not the supplies', async ({
  page,
}) => {
  const changed = page.getByTestId('rules-changed');
  const reset = page.getByRole('button', { name: 'Reset' });
  await expect(changed).toHaveCount(0);
  await expect(reset).toHaveCount(0);
  await expect(page.getByTestId('rules-robber')).toContainText('Friendly robber, 9 cards are safe');

  await inRules(page, 'trade', async (d) => {
    const any = d.getByRole('group', { name: 'Harbours for any resource' });
    await any.getByRole('radio', { name: '2:1' }).check();
    await expect(d.getByText('Normally: 3:1')).toBeVisible();
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/trade-changed.png` });
  });
  await inRules(page, 'robber', (d) =>
    d.getByRole('switch', { name: 'Friendly Robber' }).uncheck(),
  );
  await inRules(page, 'board', async (d) => {
    const apart = d.getByRole('switch', { name: 'Same tiles apart' });
    await expect(apart).not.toBeChecked();
    await expect(d.getByRole('radio', { name: 'No equal numbers touching' })).toBeChecked();
    if (SHOTS !== undefined) await page.screenshot({ path: `${SHOTS}/board.png` });
    await apart.check();
    await expect(d.getByText('Normally: Off')).toBeVisible();
  });
  await inRules(page, 'supplies', (d) =>
    d
      .getByRole('group', { name: 'Roads for each player' })
      .getByRole('button', { name: 'Increase' })
      .click(),
  );
  await expect(changed).toHaveText('3 changed');
  await expect(page.getByTestId('rules-trade')).toContainText('Harbours 2:1 and 2:1, bank 4:1');
  await expect(page.getByTestId('rules-trade')).toHaveAttribute('data-changed', 'true');
  await expect(page.getByTestId('rules-robber')).not.toContainText('Friendly robber');
  await expect(page.getByTestId('rules-supplies')).toContainText('Your own amounts');
  await expect(page.getByTestId('rules-supplies')).toHaveAttribute('data-changed', 'false');
  await look(page, 'changed');

  // It still says so after a visit to the lobby.
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Rules and options' }).click();
  await expect(changed).toHaveText('3 changed');
  await reset.click();
  await expect(changed).toHaveCount(0);
  await expect(page.getByTestId('rules-trade')).toContainText('Harbours 3:1 and 2:1');
  await expect(page.getByTestId('rules-supplies')).toContainText('Your own amounts');
});

test('a game style sets the rules, and goes along with the number of players', async ({ page }) => {
  const style = page.getByRole('button', { name: 'Game style' });
  await expect(style).toContainText('Two players');
  await page.getByRole('radio', { name: '4', exact: true }).check();
  await expect(style).toContainText('Standard');
  await expect(page.getByTestId('rules-changed')).toHaveCount(0);
  await pickStyle(page, 'Quick');
  await expect(style).toContainText('Quick');
  await expect(page.getByTestId('rules-start')).toContainText('a fixed hand');
  await inRules(page, 'time', (d) => d.getByRole('switch', { name: 'Turn timer' }).uncheck());
  await expect(page.getByTestId('rules-time')).toContainText('Off');
  await expect(style).toContainText('1 changed');
  await pickStyle(page, 'Two players');
  await expect(page.getByRole('radio', { name: '2', exact: true })).toBeChecked();
  await expect(page.getByTestId('rules-time')).toContainText('30 s a turn');
  await expect(style).not.toContainText('changed');
});

test('the stepper steps once per tap and repeats while held', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Points to win' });
  const value = group.locator('output');
  const before = Number(await value.textContent());
  const plus = group.getByRole('button', { name: 'Increase' });
  await plus.click();
  await expect(value).toHaveText(String(before + 1));
  const box = await plus.boundingBox();
  if (box === null) throw new Error('no box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  const held = Number(await value.textContent());
  expect(held).toBeGreaterThan(before + 3);
  expect(held).toBeLessThanOrEqual(before + 8);
});
