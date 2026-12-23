import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import type { GameMap, GameRecord } from '../../src/engine';
import { topology } from '../../src/engine/board/topology';
import { SHAPES, drawnMap } from '../kit/map-kit';
import { gameRecord, pid } from '../kit/record-kit';
import { inRules, timerOff } from './support/rules';

test.describe.configure({ mode: 'serial' });

/**
 * The collection of maps (D-084), with maps put straight into the browser's database, and a game on one of them
 * between two contexts on one machine. Nothing here says anything about phones (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SMALL = { width: 640, height: 360 };
const SIZES = [
  { width: 360, height: 640 },
  SMALL,
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];
const SHOTS = process.env.MAP_SHOTS;

const bays = drawnMap('b', 'Two bays', SHAPES.islands, 7, { tags: ['islands', 'quick game'] });
const MAPS = [
  { map: drawnMap('a', 'Home island', SHAPES.standard, 9), favourite: true },
  { map: bays },
  {
    map: drawnMap('c', 'The lake in the middle of nowhere', SHAPES.lake, 6, {
      author: 'Ben',
      tags: ['small'],
    }),
    received: true,
  },
  { map: drawnMap('d', 'Continent', SHAPES.large, 14, { tags: ['big', 'long evening'] }) },
  { map: drawnMap('e', 'Snake', SHAPES.snake, 5, { tags: ['small', 'quick game'] }) },
  { map: drawnMap('f', 'Pebble', SHAPES.tiny, 3, { tags: ['small'] }), favourite: true },
];
const stored = MAPS.map((m, i) => ({
  id: m.map.id,
  favourite: false,
  received: false,
  createdAt: 100 - i,
  updatedAt: 100 - i,
  ...m,
}));

/** Opens the app as somebody with these maps and finished games. */
async function openAs(page: Page, name: string, maps: typeof stored, games: GameRecord[] = []) {
  await page.goto('./');
  await page.getByLabel('Your name').fill(name);
  await expect.poll(() => count(page, 'profile')).toBe(1);
  await page.evaluate(
    ({ maps, games }) =>
      new Promise<void>((done, failed) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction(['maps', 'records'], 'readwrite');
          for (const m of maps) tx.objectStore('maps').put(m);
          for (const r of games) tx.objectStore('records').put(r);
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
          tx.onerror = () => {
            failed(new Error('not stored'));
          };
        };
      }),
    { maps, games },
  );
  await page.reload();
  await expect(page.getByLabel('Your name')).toHaveValue(name);
}

/** How many entries the database has, 0 while there is none. */
function count(page: Page, store: string): Promise<number> {
  return page.evaluate(
    (name) =>
      new Promise<number>((done) => {
        const open = indexedDB.open('app');
        open.onupgradeneeded = () => {
          open.transaction?.abort(); // the app has not made it yet
        };
        open.onerror = () => {
          done(0);
        };
        open.onsuccess = () => {
          const ask = open.result.transaction(name).objectStore(name).count();
          ask.onsuccess = () => {
            open.result.close();
            done(ask.result);
          };
        };
      }),
    store,
  );
}

async function problems(page: Page): Promise<string[]> {
  const out = (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160) ?? ''}`,
  );
  const more = await page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push('scrolls sideways');
    for (const el of document.querySelectorAll(
      '.menu-page button, .menu-page select, .menu-page input:not([type=radio], [type=checkbox]), dialog button',
    )) {
      const box = el.getBoundingClientRect();
      if (box.height > 0 && (box.height < 44 || box.width < 44))
        found.push(`small target: ${el.textContent}`);
    }
    for (const body of document.querySelectorAll('.dialog-body'))
      if (body.scrollWidth > body.clientWidth) found.push('dialog scrolls sideways');
    return found;
  });
  return [...out, ...more];
}

/** Everything is in order at every size; with MAP_SHOTS set it leaves pictures to look at. */
async function look(page: Page, name: string, sizes = SIZES): Promise<void> {
  const before = page.viewportSize();
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.waitForTimeout(100);
    expect(await problems(page), `${name} ${JSON.stringify(size)}`).toEqual([]);
    if (SHOTS !== undefined)
      await page.screenshot({ path: `${SHOTS}/${name}-${size.width}x${size.height}.png` });
  }
  if (before !== null) await page.setViewportSize(before);
}

const cards = (page: Page) => page.getByTestId('map-list').getByRole('listitem');
const cardNames = (page: Page) => page.getByTestId('map-list').locator('.map-name').allInnerTexts();
const card = (page: Page, name: string) =>
  page.getByTestId('map-list').getByRole('button', { name: new RegExp(`^${name}`) });

test('without maps the way to the first one is there', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await page.getByRole('button', { name: 'My maps' }).click();
  await expect(page.getByTestId('no-maps')).toBeVisible();
  await look(page, 'empty');
  await page.getByRole('button', { name: 'Draw a map' }).click();
  await expect(page.getByTestId('map-editor')).toBeVisible();
});

test('finds, names, tags, copies and removes maps', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const game = (n: number, map: GameMap) =>
    gameRecord(n, [pid('a'), pid('b')], 0, {
      rules: { board: { layout: 'custom', map: { id: map.id, name: map.name } } },
    });
  await openAs(page, 'Ana', stored, [game(1, bays), game(2, bays)]);
  await expect(page.getByRole('button', { name: 'My maps' })).toContainText('6 maps');
  await look(page, 'home');
  await page.getByRole('button', { name: 'My maps' }).click();
  await expect(cards(page)).toHaveCount(6);
  expect((await cardNames(page))[0]).toBe('Home island');
  await expect(card(page, 'Two bays')).toContainText('Played 2 times');
  await expect(card(page, 'The lake')).toContainText('by Ben');
  await expect(card(page, 'Snake')).not.toContainText('by');
  await look(page, 'collection');

  await page.getByRole('combobox', { name: 'Order' }).selectOption('Most played');
  expect((await cardNames(page))[0]).toBe('Two bays');
  await page.getByRole('combobox', { name: 'Order' }).selectOption('Name');
  expect((await cardNames(page))[0]).toBe('Continent');
  const only = page.getByRole('group', { name: 'Show only' });
  await only.getByRole('button', { name: 'small' }).click();
  await only.getByRole('button', { name: 'quick game' }).click();
  expect(await cardNames(page)).toEqual(['Snake']);
  await only.getByRole('button', { name: 'Favourites' }).click();
  await expect(page.getByText('No map fits this search.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all maps' }).click();
  await page.getByRole('searchbox', { name: 'Search by name' }).fill('BAY');
  expect(await cardNames(page)).toEqual(['Two bays']);
  await page.getByRole('button', { name: 'Favourite: Two bays' }).click();

  await card(page, 'Two bays').click();
  const details = page.getByTestId('map-details');
  await expect(details.getByRole('button', { name: 'Favourite' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await look(page, 'details');
  await details.getByRole('textbox', { name: 'Name' }).fill('');
  await expect(details.getByRole('alert')).toHaveText('A map needs a name.');
  await details.getByRole('textbox', { name: 'Name' }).fill('Three bays');
  await details.getByRole('button', { name: 'quick game' }).click();
  await details.getByRole('textbox', { name: 'Your own tag' }).fill('with  Ben');
  await details.getByRole('button', { name: 'Add' }).click();
  await expect(details.getByRole('button', { name: 'with Ben' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await details.getByRole('button', { name: 'Copy' }).click();
  await expect(details.getByRole('heading')).toHaveText('Three bays 2');
  await details.getByRole('button', { name: 'Remove' }).click();
  await expect(details).toHaveCount(0);
  await expect(page.getByText('Three bays 2 is removed.')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
  await look(page, 'removed');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cards(page)).toHaveCount(2);

  await expect.poll(() => count(page, 'maps')).toBe(7);
  await page.reload();
  await page.getByRole('button', { name: 'My maps' }).click();
  await expect(cards(page)).toHaveCount(7);
  await expect(card(page, 'Three bays').last()).toContainText('with Ben');
  await expect(card(page, 'Three bays').last()).not.toContainText('quick game');
  await card(page, 'Pebble').click();
  await details.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByTestId('map-editor')).toBeVisible();
});

test('a saved map leads straight to a lobby, where another one is two taps away', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openAs(page, 'Ana', stored);
  await page.getByRole('button', { name: 'My maps' }).click();
  await card(page, 'Two bays').click();
  await page.getByRole('button', { name: 'Play this map' }).click();
  await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible();
  const map = page.getByTestId('lobby-map');
  await expect(map).toHaveText('Two bays');
  await look(page, 'lobby-map');

  await map.click();
  const picker = page.getByTestId('map-picker');
  await look(page, 'lobby-picker');
  await card(page, 'Snake').click();
  await expect(picker).toHaveCount(0);
  await expect(map).toHaveText('Snake');
  await map.click();
  await picker.getByRole('button', { name: 'Standard island, random' }).click();
  await expect(map).toHaveText('Standard island, random');
  await page.getByRole('button', { name: 'Close the lobby' }).click();

  // Nobody can host without a name.
  await page.getByLabel('Your name').fill('');
  await page.getByRole('button', { name: 'My maps' }).click();
  await card(page, 'Two bays').click();
  await page.getByRole('button', { name: 'Play this map' }).click({ force: true });
  await expect(page.getByText('Enter a name first.')).toBeVisible();
});

/** Host and guest in a lobby where the host has picked "Two bays" among their maps. */
async function lobbyOnMap(browser: Browser, quick: boolean) {
  test.skip(test.info().project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  const options = { viewport: { width: 360, height: 640 } };
  const contexts = [await browser.newContext(options), await browser.newContext(options)] as const;
  const host = await contexts[0].newPage();
  const guest = await contexts[1].newPage();
  await openAs(host, 'Ana', stored);
  await openAs(guest, 'Ben', []);
  await host.getByRole('button', { name: 'Host a game' }).click();
  await host.getByRole('button', { name: 'Rules and options' }).click();
  await host.getByRole('radio', { name: '2', exact: true }).check();
  await timerOff(host);
  if (quick) {
    await inRules(host, 'start', (d) => d.getByRole('radio', { name: 'Fixed hand' }).check());
    await inRules(host, 'robber', async (d) => {
      const limit = d.getByRole('group', { name: 'Discard limit on a 7' });
      for (let n = Number(await limit.locator('output').textContent()); n < 12; n += 1)
        await limit.getByRole('button', { name: 'Increase' }).click();
    });
    const points = host.getByRole('group', { name: 'Points to win' });
    for (let n = Number(await points.locator('output').textContent()); n > 3; n -= 1)
      await points.getByRole('button', { name: 'Decrease' }).click();
  }
  // The radio only opens the choice; the map is what changes the rules.
  await host.getByTestId('rules-board').click();
  await host.getByRole('radio', { name: 'My map' }).click();
  const picker = host.getByTestId('map-picker');
  await expect(picker.getByRole('listitem')).toHaveCount(6);
  if (!quick) await look(host, 'picker');
  await card(host, 'Two bays').click();
  await expect(picker).toHaveCount(0);
  await expect(host.getByTestId('chosen-map')).toHaveText('Two bays');
  await expect(host.getByRole('radio', { name: 'My map' })).toBeChecked();
  if (!quick) {
    await host.getByTestId('chosen-map').scrollIntoViewIfNeeded();
    await look(host, 'rules-host');
  }
  await host.getByTestId('rules-dialog').getByRole('button', { name: 'Close' }).click();
  await host.getByRole('button', { name: 'Done' }).click();
  await expect(host.getByTestId('lobby-map')).toHaveText('Two bays');

  const paste = async (page: Page, id: string, text: string) => {
    const box = page.getByTestId(id);
    if (!(await box.isVisible())) await page.getByText('Use text instead').click();
    await box.fill(text);
  };
  await host.getByRole('button', { name: 'Add a player' }).click();
  await guest.getByRole('button', { name: 'Join a game' }).click();
  await paste(guest, 'offer-input', await host.getByTestId('code-text').inputValue());
  await paste(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
  await expect(guest.getByTestId('lobby-map')).toHaveText('Two bays', {
    timeout: 30_000,
  });
  const start = async () => {
    for (const p of [host, guest]) await p.getByRole('checkbox', { name: 'Ready' }).click();
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const p of [host, guest]) {
      await expect(p.getByTestId('game')).toBeVisible({ timeout: 15_000 });
      await p.setViewportSize(SMALL);
      await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
        timeout: 30_000,
      });
    }
  };
  const close = async () => {
    for (const c of contexts) await c.close();
  };
  return { host, guest, start, close };
}

test('the host picks a map, both see it, and the guest saves it from the menu', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, guest, start, close } = await lobbyOnMap(browser, false);
  await look(guest, 'lobby-guest');
  await look(host, 'lobby-host');
  await guest.getByRole('button', { name: 'View the rules' }).click();
  await guest.getByTestId('rules-board').click();
  await expect(guest.getByTestId('chosen-map')).toHaveText('Two bays');
  await expect(guest.getByRole('radio')).toHaveCount(0);
  await guest.getByTestId('chosen-map').scrollIntoViewIfNeeded();
  await look(guest, 'rules-guest');
  await guest.getByTestId('rules-dialog').getByRole('button', { name: 'Close' }).click();
  await guest.getByRole('button', { name: 'Back' }).click();

  // Another one straight from the collection, and back.
  const home = host.getByRole('button', { name: 'Return to your game' });
  await expect
    .poll(async () => {
      if (!(await home.isVisible())) await host.goBack();
      return home.isVisible();
    })
    .toBe(true);
  for (const name of ['Snake', 'Two bays']) {
    if (name === 'Two bays') await host.goBack();
    else await host.getByRole('button', { name: 'My maps' }).click();
    await card(host, name).click();
    if (name === 'Snake') await look(host, 'details-lobby');
    await host.getByRole('button', { name: 'Play this map' }).click();
    for (const p of [host, guest]) await expect(p.getByTestId('lobby-map')).toHaveText(name);
  }

  await start();
  const phones = SIZES.slice(1);
  await guest.getByRole('button', { name: 'Menu' }).click();
  await look(guest, 'menu', phones);
  await guest.getByRole('button', { name: 'Save this map' }).click();
  await expect(guest.getByTestId('map-kept')).toHaveText('Saved to My maps');
  await look(guest, 'menu-saved', phones);
  await expect.poll(() => count(guest, 'maps')).toBe(1);
  await guest.getByRole('button', { name: 'Resume' }).click();
  await guest.getByRole('button', { name: 'Menu' }).click();
  await expect(guest.getByTestId('map-kept')).toHaveText('In My maps');
  await host.getByRole('button', { name: 'Menu' }).click();
  await expect(host.getByTestId('map-kept')).toHaveText('In My maps');

  await guest.setViewportSize({ width: 360, height: 640 });
  await guest.reload();
  await guest.getByRole('button', { name: 'My maps' }).click();
  await expect(card(guest, 'Two bays')).toContainText('by Ana');
  await close();
});

test('after the end the map can be saved from the winner screen', async ({ browser }) => {
  test.setTimeout(150_000);
  const { host, guest, start, close } = await lobbyOnMap(browser, true);
  await start();
  const pages = [host, guest];
  const placed: { page: Page; kind: string; id: string }[] = [];
  const tick = (p: Page) =>
    p
      .getByTestId('callout')
      .getByRole('button', { name: /^(Place|Build) / })
      .click();
  for (let n = 0; n < 8; n += 1) {
    await expect
      .poll(
        async () => {
          for (const page of pages)
            for (const kind of ['target-vertex', 'target-edge']) {
              const spots = page.getByTestId(kind);
              const found = await spots.count();
              if (found === 0) continue;
              const spot = spots.nth((n * 7) % found);
              const id = (await spot.getAttribute('data-id')) ?? '';
              await spot.click({ force: true, timeout: 5_000 });
              await tick(page);
              placed.push({ page, kind, id });
              return true;
            }
          return false;
        },
        { timeout: 20_000 },
      )
      .toBe(true);
    for (const page of pages)
      await expect
        .poll(() =>
          page
            .getByTestId('board')
            .evaluate((el) => Number(el.dataset.roads) + Number(el.dataset.settlements)),
        )
        .toBe(n + 1);
  }
  const roll = (p: Page) => p.getByRole('button', { name: 'Roll dice' });
  await expect.poll(async () => (await roll(host).count()) + (await roll(guest).count())).toBe(1);
  const winner = (await roll(host).count()) > 0 ? host : guest;
  await roll(winner).click();
  await expect(winner.getByTestId('last-roll')).toBeAttached();
  // On a 7 the robber goes anywhere; nobody has more cards than the limit.
  const end = winner.getByRole('button', { name: 'End turn' });
  await expect
    .poll(
      async () => {
        const hex = winner.getByTestId('target-hex');
        if ((await hex.count()) > 0) {
          await hex.first().click({ force: true });
          await winner.getByTestId('callout').getByRole('button').first().click();
        }
        const steal = winner.getByRole('dialog').getByRole('button').first();
        if (await steal.isVisible()) await steal.click();
        return (await end.count()) > 0 && (await winner.getByTestId('target-edge').count()) > 0;
      },
      { timeout: 30_000, intervals: [1_000] },
    )
    .toBe(true);

  // A road on from one of the winner's own, to a corner with nobody on it or next to it.
  const { edgeVertices, vertexNeighbours } = topology(bays.tiles);
  const ends = (id: string): string[] => edgeVertices[id] ?? [];
  const taken = new Set(placed.filter((x) => x.kind === 'target-vertex').map((x) => x.id));
  const reached = new Set(
    placed.filter((x) => x.page === winner && x.kind === 'target-edge').flatMap((x) => ends(x.id)),
  );
  const free = (v: string) => [v, ...(vertexNeighbours[v] ?? [])].every((x) => !taken.has(x));
  const build = async (target: string) => {
    await winner.locator(target).first().click({ force: true });
    await tick(winner);
  };
  if (![...reached].some(free)) {
    const offered = await winner
      .getByTestId('target-edge')
      .evaluateAll((all) => all.map((el) => el.getAttribute('data-id') ?? ''));
    const road = offered.find((id) => ends(id).some((v) => !reached.has(v) && free(v)));
    expect(road).toBeDefined();
    await build(`[data-id="${road ?? ''}"]`);
  }
  await build('[data-testid="target-vertex"]');

  for (const p of pages) await expect(p.getByTestId('end')).toBeVisible({ timeout: 15_000 });
  const phones = SIZES.slice(1);
  const save = guest.getByTestId('end').getByRole('button', { name: 'Save this map' });
  const inSight = async (p: Page) => {
    for (const name of ['See summary', 'Home'])
      await expect(p.getByTestId('end').getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  };
  await inSight(guest);
  await expect(save).toBeInViewport({ ratio: 1 });
  await look(guest, 'won', phones);
  await save.click();
  await expect(guest.getByTestId('map-kept')).toHaveText('Saved to My maps');
  await inSight(guest);
  await look(guest, 'won-saved', phones);
  await expect(host.getByTestId('end').getByTestId('map-kept')).toHaveText('In My maps');
  await inSight(host);
  await expect.poll(() => count(guest, 'maps')).toBe(1);
  // The finished game counts for the map, on both phones.
  await guest.getByTestId('end').getByRole('button', { name: 'Home' }).click();
  await guest.getByRole('button', { name: 'My maps' }).click();
  await expect(card(guest, 'Two bays')).toContainText('Played once');
  await close();
});
