import { expect, type Locator, type Page } from '@playwright/test';

type Group = 'board' | 'start' | 'time' | 'trade' | 'robber' | 'supplies';

/** Opens one group of rules, does something in its dialog, and closes it. */
export async function inRules(
  page: Page,
  group: Group,
  act: (dialog: Locator) => Promise<void>,
): Promise<void> {
  await page.getByTestId(`rules-${group}`).click();
  const dialog = page.getByTestId('rules-dialog');
  await act(dialog);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

export const timerOff = (page: Page): Promise<void> =>
  inRules(page, 'time', (d) => d.getByRole('switch', { name: 'Turn timer' }).uncheck());

export async function pickStyle(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Game style' }).click();
  await page.getByTestId('style-dialog').getByRole('button', { name }).click();
}
