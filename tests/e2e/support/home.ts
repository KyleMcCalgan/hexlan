import { expect, type Page } from '@playwright/test';

// The home screen (D-100): three cards, and behind Play the name with Host and Join.

export const playCard = (page: Page) => page.getByTestId('home-play');
export const mapsCard = (page: Page) => page.getByTestId('home-maps');
export const replaysCard = (page: Page) => page.getByTestId('home-replays');
export const nameField = (page: Page) => page.getByRole('textbox', { name: 'Your name' });

/** Opens the Play menu, unless it is open. */
export async function openPlay(page: Page): Promise<void> {
  if (await page.getByTestId('play').isVisible()) return;
  await playCard(page).click();
  await expect(page.getByTestId('play')).toBeVisible();
}

export async function closePlay(page: Page): Promise<void> {
  await page.getByTestId('play').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('play')).toHaveCount(0);
}

/** Types the name of this player and goes back to the cards. */
export async function enterName(page: Page, name: string): Promise<void> {
  await openPlay(page);
  await nameField(page).fill(name);
  await closePlay(page);
}

/** The name this device remembers, as the player sees it. It comes in a moment after the page. */
export async function expectName(page: Page, name: string): Promise<void> {
  await openPlay(page);
  await expect(nameField(page)).toHaveValue(name);
  await closePlay(page);
}

export async function hostGame(page: Page, name?: string): Promise<void> {
  await openPlay(page);
  if (name !== undefined) await nameField(page).fill(name);
  await page.getByTestId('play').getByRole('button', { name: 'Host a game' }).click();
}

export async function joinGame(page: Page, name?: string): Promise<void> {
  await openPlay(page);
  if (name !== undefined) await nameField(page).fill(name);
  await page.getByTestId('play').getByRole('button', { name: 'Join a game' }).click();
}
