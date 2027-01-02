import { expect, test, type Page } from '@playwright/test';
import {
  LANDSCAPE,
  PORTRAIT,
  SMALL,
  TICK,
  layoutProblems,
  pieceCount,
  placeOne,
  startGame,
} from './support/game';

// The flat board (PF-04): pictures of the 3D board's models, and pieces drawn in the players' colours.

/** Pictures of the board that are shown but cannot be decoded. */
const broken = (page: Page) =>
  page.locator('[data-renderer="flat"] image').evaluateAll(async (images) => {
    const addresses = [...new Set(images.map((el) => el.getAttribute('href') ?? ''))];
    const loaded = await Promise.all(
      addresses.map(async (address) => {
        const image = new Image();
        image.src = address;
        return image.decode().then(
          () => (image.naturalWidth > 0 ? '' : address),
          () => address,
        );
      }),
    );
    return { kinds: addresses.length, failed: loaded.filter((x) => x !== '') };
  });

test('every picture of the flat board is stored for offline play', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByTestId('offline-status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
  await context.setOffline(true);
  await page.reload();
  const sizes = await page.evaluate(async () => {
    const stored = [];
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        if (
          /\/(timber|fleece|grain|clay|stone|barren|gold|fog|harbour|robber|pirate|knight|road_building|year_of_plenty|monopoly|victory_point|back|frame)-[^/]*\.webp$/.test(
            request.url,
          )
        )
          stored.push(request.url);
    return Promise.all(
      stored.map(async (address) => {
        const picture = await createImageBitmap(await (await fetch(address)).blob());
        return picture.width;
      }),
    );
  });
  // Seven terrains and the fog both ways round, twelve directions of a dock, the robber and the pirate; and of the development cards
  // five faces, the back and two frames.
  expect(sizes).toHaveLength(30 + 8);
  expect(Math.min(...sizes)).toBeGreaterThan(0);
});

async function toFlat(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('radio', { name: 'Flat' }).click();
  await expect(page.getByTestId('board')).toHaveAttribute('data-renderer', 'flat');
}

test('the flat board fits between the controls, shows its pictures and draws the pieces in the colours of the players', async ({
  browser,
}) => {
  const { host, guest, close } = await startGame(browser, { guestWithoutWebGl: true });
  await toFlat(host);
  for (let i = 0; i < 8; i += 1) {
    // The second house brings its starting cards: the rest of the board is dark while their tiles pay, then not. That
    // lasts about two seconds, so the watch begins before the house stands.
    const dark =
      i === 4
        ? Promise.all(
            [host, guest].map((p) =>
              expect(p.getByTestId('tile-dim')).toHaveCount(1, { timeout: 30_000 }),
            ),
          )
        : null;
    await expect.poll(() => placeOne([host, guest], i), { timeout: 15_000 }).toBe(true);
    for (const p of [host, guest])
      await expect.poll(() => pieceCount(p), { timeout: 15_000 }).toBe(i + 1);
    if (dark !== null) {
      await dark;
      for (const p of [host, guest])
        await expect(p.getByTestId('tile-dim')).toHaveCount(0, { timeout: 10_000 });
    }
  }

  const { kinds, failed } = await broken(guest);
  // Five or six terrains, the docks of a standard island and the robber.
  expect(kinds).toBeGreaterThanOrEqual(10);
  expect(failed).toEqual([]);

  // Each piece is filled with the colour of its player.
  const colours = await guest
    .locator('[data-testid="road"], [data-testid="settlement"]')
    .evaluateAll((all) =>
      all.map((el) => {
        const seat = el.getAttribute('data-seat') ?? '';
        const sample = document.createElement('i');
        sample.style.color = `var(--color-seat-${seat})`;
        document.body.append(sample);
        const wanted = getComputedStyle(sample).color;
        sample.remove();
        const face = el.querySelector(`polygon.fill-seat-${seat}`);
        return { seat, wanted, drawn: face === null ? '' : getComputedStyle(face).fill };
      }),
    );
  expect(colours).toHaveLength(8);
  for (const c of colours) expect(c.drawn).toBe(c.wanted);
  expect(new Set(colours.map((c) => c.drawn)).size).toBe(2);

  // Nothing of the board lies under a control, at every size.
  for (const size of [LANDSCAPE, SMALL, PORTRAIT, { width: 360, height: 640 }]) {
    await guest.setViewportSize(size);
    await guest.waitForTimeout(600);
    const under = await guest.evaluate(() => {
      const controls = [...document.querySelectorAll('[data-board-avoid]')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0);
      return [...document.querySelectorAll('[data-hex] polygon, [data-testid="harbour"] > g')]
        .map((el) => el.getBoundingClientRect())
        .filter((b) => {
          const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
          return controls.some((c) => x > c.left && x < c.right && y > c.top && y < c.bottom);
        }).length;
    });
    expect(under, `${size.width} x ${size.height}`).toBe(0);
    expect(await layoutProblems(guest)).toEqual([]);
  }
  await close();
});

test('upright, a spot of the flat board can be tapped', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser, { size: PORTRAIT, touch: true });
  for (const p of [host, guest]) await toFlat(p);
  const offers = async (p: Page) => (await p.getByTestId('target-vertex').count()) > 0;
  await expect.poll(async () => (await offers(host)) || (await offers(guest))).toBe(true);
  const page = (await offers(host)) ? host : guest;
  await page.getByTestId('target-vertex').nth(20).tap({ force: true });
  await page.getByTestId('callout').getByRole('button', { name: TICK }).click();
  await expect.poll(() => pieceCount(page), { timeout: 15_000 }).toBe(1);
  await close();
});

test('a new phone plays on the flat board, and 3D is one tap away', async ({ browser }) => {
  const { host, guest, close } = await startGame(browser, { flatBoard: true });
  for (const p of [host, guest])
    await expect(p.getByTestId('board')).toHaveAttribute('data-renderer', 'flat');
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('radio', { name: '3D' }).click();
  await expect(host.getByTestId('board')).toHaveAttribute('data-renderer', '3d');
  await expect(host.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  // Each phone chooses for itself.
  await expect(guest.getByTestId('board')).toHaveAttribute('data-renderer', 'flat');
  await close();
});
