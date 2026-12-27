import type { BrowserContext, Page } from '@playwright/test';

/**
 * The board is flat unless the player chose 3D (D-113). Specs about the 3D board make that choice before the app
 * opens. Only where nothing is stored yet, so that switching in a test still lasts across a reload.
 */
export async function prefer3D(where: Page | BrowserContext): Promise<void> {
  await where.addInitScript(() => {
    try {
      if (localStorage.getItem('hexlan.board') === null) localStorage.setItem('hexlan.board', '3d');
    } catch {
      // A blank page has no storage.
    }
  });
}
