import { expect, type Page } from '@playwright/test';

// Steps two players take on two pages, paired by pasted text.

/** Shows the host's code to the other phone and the answer back, both as text. */
export async function pair(host: Page, guest: Page): Promise<void> {
  const paste = async (page: Page, id: string, text: string) => {
    const box = page.getByTestId(id);
    if (!(await box.isVisible())) await page.getByText('Use text instead').click();
    await box.fill(text);
  };
  await paste(guest, 'offer-input', await host.getByTestId('code-text').inputValue());
  await paste(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
}

/** How many pieces a player sees on the board. */
export const board = (page: Page) =>
  page.getByTestId('board').evaluate((el) => ({
    roads: el.dataset.roads,
    settlements: el.dataset.settlements,
  }));

/** One piece of the opening, for whoever is next; the same on both screens afterwards. */
export async function placeNext(pages: Page[], n: number): Promise<void> {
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
