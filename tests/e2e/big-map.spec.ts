import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { produce } from 'immer';
import { RULES_VERSION, maxVictoryTarget, startStats, type GameState } from '../../src/engine';
import { createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { SHAPES, builtGame, type ShapeName } from '../kit/board-map-kit';
import { prefer3D } from './support/board';
import { enterName, hostGame, joinGame } from './support/home';

/**
 * Both boards on drawn maps (D-084), and the supplies in the rules. A saved game on the map is put into the host's
 * storage and resumed; the other player comes back by pasted text, so this is Chromium only.
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const PORTRAIT = { width: 360, height: 640 };
const LANDSCAPE = { width: 844, height: 390 };
const SHOTS = process.env.BIGMAP_SHOTS;

async function shot(page: Page, name: string, sizes: [number, number][]): Promise<void> {
  if (SHOTS === undefined) return;
  const before = page.viewportSize();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}/${name}-${width}x${height}.png` });
  }
  if (before !== null) await page.setViewportSize(before);
  await page.waitForTimeout(300);
}
const WIDE: [number, number][] = [
  [640, 360],
  [844, 390],
  [1280, 800],
];

async function healthy(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html ?? ''}`)).toEqual([]);
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(wide).toBeLessThanOrEqual(0);
}

/** The host's own turn with cards for everything, and a lot built by both. */
function game(shape: ShapeName): GameState {
  // On the strip the host still has room for a road with this seed.
  const seed = shape === 'strip' ? 'map-kit-seed-4' : 'map-kit-seed-1';
  const built = builtGame(SHAPES[shape], { playerCount: 2, houses: 26, roads: 80, seed });
  return produce(built, (d) => {
    d.config.victoryTarget = maxVictoryTarget(d.config.supplies);
    d.config.turnTimer = false;
    d.turn.activeSeat = 's0';
    const me = d.seats.s0;
    if (me === undefined) throw new Error('no host');
    for (const r of ['brick', 'lumber', 'wool', 'grain', 'ore'] as const) {
      d.bank[r] -= 4;
      me.hand[r] += 4;
    }
  });
}

function saveOf(state: GameState) {
  const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'Ana', config: state.config });
  if (!made.ok) throw new Error('no lobby');
  const names = ['Ana', 'Ben'];
  return packSave(
    {
      formatVersion: SAVE_FORMAT_VERSION,
      rulesVersion: RULES_VERSION,
      appVersion: 'test',
      gameId: 'g'.repeat(22),
      lobby: {
        ...made.host.lobby,
        seats: made.host.lobby.seats.map((s, i) => ({
          ...s,
          name: names[i] ?? '',
          colour: (['c1', 'c2'] as const)[i] ?? 'c1',
          state: 'connected',
        })),
      },
      tokens: { s1: 't'.repeat(22) },
      state: produce(state, (d) => {
        names.forEach((name, i) => {
          const seat = d.seats[(['s0', 's1'] as const)[i] ?? 's0'];
          if (seat !== undefined) seat.name = name;
        });
      }),
      stats: startStats(state),
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

/** Puts something into the storage of the app and opens the app again. */
async function store(page: Page, name: string, value: object): Promise<void> {
  await page.evaluate(
    ([where, what]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('app');
        open.onerror = () => {
          reject(new Error('no database'));
        };
        open.onsuccess = () => {
          const tx = open.result.transaction(where, 'readwrite');
          tx.objectStore(where).put(what);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    [name, value] as const,
  );
  await page.reload();
}

/** A game on this map, on the screens of both players. */
async function resumed(browser: Browser, shape: ShapeName) {
  const contexts = [
    await browser.newContext({ viewport: PORTRAIT }),
    await browser.newContext({ viewport: PORTRAIT }),
  ];
  for (const c of contexts) await prefer3D(c);
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  const problems: string[] = [];
  for (const p of [host, guest]) p.on('pageerror', (e) => problems.push(e.message));
  await host.goto('./');
  await enterName(host, 'Ana');
  await expect
    .poll(() => host.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    .toContain('app');
  await store(host, 'saves', saveOf(game(shape)));
  await host.getByRole('button', { name: 'Resume' }).click();
  await expect(host.getByRole('heading', { name: 'Call Ben back' })).toBeVisible();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  const paste = async (page: Page, id: string, text: string) => {
    const box = page.getByTestId(id);
    if (!(await box.isVisible())) await page.getByText('Use text instead').click();
    await box.fill(text);
  };
  await paste(guest, 'offer-input', await host.getByTestId('code-text').inputValue());
  await paste(host, 'answer-input', await guest.getByTestId('code-text').inputValue());
  for (const p of [host, guest]) {
    await p.setViewportSize(LANDSCAPE);
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(p.getByTestId('pause')).toHaveCount(0);
  }
  const close = async () => {
    expect(problems).toEqual([]);
    for (const c of contexts) await c.close();
  };
  return { host, guest, close };
}

const targetBoxes = (page: Page) =>
  page.locator('.target').evaluateAll((all) =>
    all.map((el) => {
      const b = el.getBoundingClientRect();
      const id = el.getAttribute('data-id') ?? '';
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2, wide: b.width };
    }),
  );

test('a game on sixty tiles: everything in sight, zoom, and a road where it was tapped', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(150_000);
  const { host, guest, close } = await resumed(browser, 'full');
  const board = host.getByTestId('board');
  await expect(board).toHaveAttribute('aria-label', /60 tiles/);
  await healthy(host);
  await shot(host, 'game-full', WIDE);

  // The whole map is on the screen, so every spot is too.
  const spots = await targetBoxes(host);
  expect(spots.length).toBeGreaterThan(10);
  for (const s of spots) {
    expect(s.x).toBeGreaterThan(0);
    expect(s.x).toBeLessThan(LANDSCAPE.width);
    expect(s.y).toBeGreaterThan(0);
    expect(s.y).toBeLessThan(LANDSCAPE.height);
  }

  // Zoom in on one road: it stays under the pointer and gets much larger.
  const edge = host.getByTestId('target-edge').first();
  const id = (await edge.getAttribute('data-id')) ?? '';
  const place = async () => (await targetBoxes(host)).find((s) => s.id === id);
  const before = await place();
  if (before === undefined) throw new Error('no road spot');
  await host.mouse.move(before.x, before.y);
  for (let i = 0; i < 12; i += 1) await host.mouse.wheel(0, -240);
  await expect.poll(async () => (await place())?.wide ?? 0).toBeGreaterThan(before.wide * 2);
  await host.waitForTimeout(600);
  await shot(host, 'game-full-near', [[844, 390]]);
  const near = await place();
  if (near === undefined) throw new Error('the road spot is gone');
  await host.mouse.click(near.x, near.y);
  await expect(host.locator('.target[data-chosen="true"]')).toHaveAttribute('data-id', id);
  const roads = Number(await board.getAttribute('data-roads'));
  await host
    .getByTestId('callout')
    .getByRole('button', { name: /^Build / })
    .click();
  for (const p of [host, guest])
    await expect(p.getByTestId('board')).toHaveAttribute('data-roads', String(roads + 1));

  // Back to the whole map.
  await host.getByRole('button', { name: 'Reset the view' }).click();
  await expect
    .poll(async () => Math.max(...(await targetBoxes(host)).map((s) => s.x)))
    .toBeLessThan(LANDSCAPE.width);
  await expect(host.getByRole('button', { name: 'Reset the view' })).toHaveCount(0);

  // The flat board shows the same, and a tap beside a small spot means that spot.
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('radio', { name: 'Flat' }).click();
  const flat = host.locator('[data-renderer="flat"]');
  await expect(flat.locator('[data-hex]')).toHaveCount(60);
  await expect(flat.getByTestId('road')).toHaveCount(roads + 1);
  await shot(host, 'flat-full', WIDE);
  const corner = await flat.getByTestId('target-edge').first().boundingBox();
  if (corner === null) throw new Error('no flat spot');
  await host.mouse.move(corner.x, corner.y);
  for (let i = 0; i < 12; i += 1) await host.mouse.wheel(0, -240);
  const token = flat.locator('[data-hex]').first();
  await expect.poll(async () => (await token.boundingBox())?.width ?? 0).toBeGreaterThan(200);
  await close();
});

test('islands and lakes on both boards', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(200_000);
  for (const shape of ['wide', 'islands', 'lakes'] as const) {
    const { host, close } = await resumed(browser, shape);
    const { tiles, ports } = SHAPES[shape];
    await expect(host.getByTestId('board')).toHaveAttribute(
      'aria-label',
      new RegExp(` ${tiles.length} tiles`),
    );
    await shot(host, `game-${shape}`, WIDE);
    await host.getByRole('button', { name: 'Menu' }).click();
    await host.getByRole('radio', { name: 'Flat' }).click();
    const flat = host.locator('[data-renderer="flat"]');
    await expect(flat.getByTestId('harbour')).toHaveCount(ports.length);
    await shot(host, `flat-${shape}`, [[844, 390]]);
    await close();
  }
});

test('upright, a long map is turned on the flat board and a first tap on its tiny tiles comes closer', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(150_000);
  const { host, close } = await resumed(browser, 'strip');
  await host.setViewportSize(PORTRAIT);
  await host.getByRole('button', { name: 'Menu' }).click();
  await host.getByRole('radio', { name: 'Flat' }).click();
  const flat = host.locator('[data-renderer="flat"]');
  await expect(flat).toHaveAttribute('data-turned', 'true');
  const tile = flat.locator('[data-hex] polygon').first();
  const wide = async () => (await tile.boundingBox())?.width ?? 0;
  await host.waitForTimeout(600);
  const before = await wide();
  expect(before).toBeLessThan(56);

  // The first tap only comes closer; the second one chooses.
  const spot = async () => {
    const box = await host.getByTestId('target-edge').first().boundingBox();
    if (box === null) throw new Error('no spot');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const first = await spot();
  await host.mouse.click(first.x, first.y);
  await expect.poll(wide).toBeGreaterThan(before * 1.3);
  await expect(host.getByTestId('callout')).toHaveCount(0);
  await host.waitForTimeout(600);
  await shot(host, 'flat-near', [[390, 844]]);
  await host.getByTestId('target-edge').first().click({ force: true });
  await expect(host.getByTestId('callout')).toBeVisible();
  await close();
});

test('the host sets the supplies, and the target follows them', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize(PORTRAIT);
  await page.goto('./');
  await hostGame(page, 'Ana');
  await page.getByRole('button', { name: 'Rules and options' }).click();
  await page.getByTestId('rules-supplies').click();
  const supplies = page.getByTestId('supplies');
  const amount = (name: string) => supplies.getByRole('group', { name });
  const target = page.getByRole('group', { name: 'Points to win' }).locator('output');
  await expect(supplies.getByRole('radio', { name: 'Standard amounts' })).toBeChecked();
  await expect(supplies.getByRole('radio', { name: /Fit to this map/ })).toHaveCount(0);
  await expect(supplies.getByRole('button', { name: 'Keep with this map' })).toHaveCount(0);
  await expect(target).toHaveText('15');

  await amount('Roads for each player').getByRole('button', { name: 'Increase' }).click();
  await expect(amount('Roads for each player').locator('output')).toHaveText('16');
  await expect(supplies.getByRole('radio', { name: 'Standard amounts' })).not.toBeChecked();

  // Fewer houses and cities bring fewer points: the target cannot stay out of reach.
  const fewer = async (name: string, to: number) => {
    const output = amount(name).locator('output');
    while (Number(await output.textContent()) > to) {
      const now = Number(await output.textContent());
      await amount(name).getByRole('button', { name: 'Decrease' }).click();
      await expect(output).toHaveText(String(now - 1));
    }
  };
  await fewer('Settlements for each player', 3);
  await fewer('Cities for each player', 2);
  await expect(target).toHaveText('14');
  await expect(page.getByTestId('supplies-target')).toContainText('from 15 to 14');
  await healthy(page);
  for (const [width, height] of [
    [360, 640],
    [640, 360],
    [844, 390],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await supplies.scrollIntoViewIfNeeded();
    await healthy(page);
    if (SHOTS !== undefined)
      await page.screenshot({ path: `${SHOTS}/supplies-${width}x${height}.png` });
  }

  await supplies.getByRole('radio', { name: 'Standard amounts' }).check();
  await expect(amount('Roads for each player').locator('output')).toHaveText('15');
  await expect(amount('Cities for each player').locator('output')).toHaveText('4');
});
