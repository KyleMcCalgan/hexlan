import { expect, test, type Page } from '@playwright/test';
import { RULES_VERSION, presetConfig, startStats, type EdgeId } from '../../src/engine';
import { topologyOf } from '../../src/engine/board/topology';
import { longestRoadLength } from '../../src/engine/scoring';
import { addBot, createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { COMPUTER_PAINT, COMPUTER_PLAYERS, COMPUTER_TOKEN } from '../../src/session/computer';
import { playedGame } from '../kit/replay-kit';
import { prefer3D } from './support/board';
import { axeProblems, layoutProblems } from './support/game';
import { enterName, playCard } from './support/home';

/** A tap on a road shows the longest route through it (PF-16). A saved game puts enough roads on the board. */
const server = `http://localhost:${process.env.E2E_PORT ?? '4173'}`;
test.beforeEach(async ({ request }) => {
  await request.get(`${server}/__switch/v3`);
});
test.afterEach(async ({ request }) => {
  await request.get(`${server}/__switch/v1`);
});

const SHOTS = process.env.ROUTE_SHOTS;
const UPRIGHT = { width: 390, height: 844 };
const SIZES = [UPRIGHT, { width: 844, height: 390 }, { width: 360, height: 640 }];

/** The player's turn, with a road of five or more and roads of both players. */
function someRoads() {
  const config = {
    ...presetConfig('twoPlayer', 2),
    tradeMode: 'bankOnly' as const,
    turnTimer: false,
  };
  for (let n = 1; n < 200; n += 1) {
    const { states, log } = playedGame({ n, config, target: 9 });
    const state = states.find(
      (s) =>
        s.turn.phase === 'MAIN' &&
        s.turn.activeSeat === 's0' &&
        longestRoadLength(s, 's0') >= 6 &&
        longestRoadLength(s, 's0') < Object.values(s.pieces.roads).filter((x) => x === 's0').length,
    );
    if (state === undefined || (state.seats.s0?.remaining.roads ?? 0) === 0) continue;
    const ready = structuredClone(state);
    // Enough for a road, so that there are spots to build on between the roads.
    for (const r of ['brick', 'lumber'] as const) {
      const hand = ready.seats.s0?.hand;
      if (hand === undefined || hand[r] > 0) continue;
      ready.bank[r] -= 1;
      hand[r] = 1;
    }
    return { state: ready, log };
  }
  throw new Error('no such game');
}

function save(playerId: string, { state, log }: ReturnType<typeof someRoads>) {
  const made = createLobby({
    sessionId: 's'.repeat(22),
    hostName: 'Ana',
    hostPlayerId: playerId,
    config: state.config,
  });
  if (!made.ok) throw new Error('no lobby');
  const seated = addBot(made.host, 's0', {
    name: 'Relaxed',
    playerId: COMPUTER_PLAYERS.relaxed,
    seatToken: COMPUTER_TOKEN,
    paint: COMPUTER_PAINT.relaxed,
  });
  if (!seated.ok) throw new Error('no seat');
  const { lobby, tokens } = seated.host;
  if (state.seats.s1 !== undefined) state.seats.s1.name = 'Relaxed';
  return packSave(
    {
      formatVersion: SAVE_FORMAT_VERSION,
      rulesVersion: RULES_VERSION,
      appVersion: 'test',
      gameId: 'g'.repeat(22),
      lobby: {
        ...lobby,
        status: 'started',
        seats: lobby.seats.map((s, i) => ({ ...s, colour: log.setup.players[i]?.colour ?? 'c1' })),
      },
      tokens,
      state,
      stats: startStats(state),
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

async function resume(page: Page, game: ReturnType<typeof someRoads>): Promise<void> {
  await prefer3D(page);
  await page.setViewportSize(UPRIGHT);
  await page.goto('./?steady-opponent');
  await expect(playCard(page)).toBeVisible();
  await enterName(page, 'Ana');
  const stored = () =>
    page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const db = indexedDB.open('app');
          db.onsuccess = () => {
            const get = db.result.transaction('profile').objectStore('profile').get('me');
            get.onsuccess = () => {
              db.result.close();
              resolve((get.result as { playerId?: string } | undefined)?.playerId ?? '');
            };
          };
        }),
    );
  await expect.poll(stored).not.toBe('');
  await page.evaluate(
    (what) =>
      new Promise<void>((resolve) => {
        const db = indexedDB.open('app');
        db.onsuccess = () => {
          const tx = db.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(what);
          tx.oncomplete = () => {
            db.result.close();
            resolve();
          };
        };
      }),
    save(await stored(), game),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

const route = (page: Page) => page.getByTestId('route');
const pill = (page: Page) => page.getByTestId('route-count');

/**
 * Where the road lies on the screen, found by tapping over the board until its route shows: the 3D picture does not
 * tell. Ends with the route of `edge` on the board.
 */
async function findRoad(page: Page, wanted: readonly EdgeId[]): Promise<{ x: number; y: number }> {
  const size = page.viewportSize() ?? UPRIGHT;
  const step = 16;
  for (let y = size.height * 0.25; y < size.height * 0.72; y += step)
    for (let x = size.width * 0.22; x < size.width * 0.72; x += step) {
      const free = await page.evaluate(
        ([px = 0, py = 0]) =>
          document.elementFromPoint(px, py)?.closest('.board-surface') !== null &&
          document.elementFromPoint(px, py)?.closest('[data-id], [data-spot]') === null,
        [x, y],
      );
      if (!free) continue;
      await page.mouse.click(x, y);
      if ((await route(page).count()) === 0) continue;
      const shown = (await route(page).getAttribute('data-edges'))?.split(' ') ?? [];
      if (wanted.some((e) => shown.includes(e))) return { x, y };
    }
  throw new Error('no road found');
}

for (const kind of ['3d', 'flat'] as const)
  test(`a tap on a road shows the longest route through it, ${kind}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'one browser is enough for this flow');
    test.setTimeout(180_000);
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    const game = someRoads();
    const { state } = game;
    const { roads } = state.pieces;
    const t = topologyOf(state.board);
    const mine = Object.keys(roads).filter((e) => roads[e] === 's0');
    await resume(page, game);
    if (kind === 'flat') {
      await page.getByRole('button', { name: 'Menu' }).click();
      await page.getByRole('radio', { name: 'Flat' }).click();
      await expect(page.getByTestId('board')).toHaveAttribute('data-renderer', 'flat');
    }

    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.waitForTimeout(700);
      const at = await findRoad(page, mine);
      const edges = ((await route(page).getAttribute('data-edges')) ?? '').split(' ');
      expect(edges.every((e) => roads[e] === 's0')).toBe(true);
      edges.slice(1).forEach((e, i) => {
        const before: readonly string[] = t.edgeVertices[edges[i] ?? ''] ?? [];
        expect((t.edgeVertices[e] ?? []).some((v) => before.includes(v))).toBe(true);
      });
      const text = edges.length === 1 ? '1 road' : `${String(edges.length)} roads`;
      await expect(pill(page)).toHaveText(text);
      await expect(
        page.getByRole('status').filter({ hasText: `Ana: longest route here, ${text}` }),
      ).toBeAttached();
      await expect(page.getByTestId('tile-info')).toHaveCount(0);
      // The line lies where the tap was.
      const box = await route(page).locator('.route-light').boundingBox();
      if (box === null) throw new Error('no line');
      expect(at.x).toBeGreaterThan(box.x - 24);
      expect(at.x).toBeLessThan(box.x + box.width + 24);
      expect(at.y).toBeGreaterThan(box.y - 24);
      expect(at.y).toBeLessThan(box.y + box.height + 24);
      expect(await layoutProblems(page), JSON.stringify(size)).toEqual([]);
      const covers = await pill(page).evaluate((el) => {
        const a = el.getBoundingClientRect();
        // Taps go through it, so it may lie over a spot of the board, but not over the controls.
        return [
          ...document.querySelectorAll('button:not(.target), .pill, [data-testid="turn-timer"]'),
        ].some((o) => {
          const b = o.getBoundingClientRect();
          return (
            o !== el &&
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0
          );
        });
      });
      expect(covers).toBe(false);
      await expect(pill(page)).toHaveCSS('pointer-events', 'none');
      if (SHOTS !== undefined) {
        await page.waitForTimeout(500);
        await page.screenshot({
          path: `${SHOTS}/route-${kind}-${String(size.width)}x${String(size.height)}.png`,
        });
      }

      // The second tap takes it away, and so do the menu and the back button.
      await page.mouse.click(at.x, at.y);
      await expect(route(page)).toHaveCount(0);
      await expect(pill(page)).toHaveCount(0);
      await page.mouse.click(at.x, at.y);
      await expect(route(page)).toHaveCount(1);
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(route(page)).toHaveCount(0);
      await page.getByTestId('menu').getByRole('button', { name: 'Resume' }).click();
      await page.mouse.click(at.x, at.y);
      await expect(route(page)).toHaveCount(1);
      await page.goBack();
      await expect(route(page)).toHaveCount(0);
      await expect(page.getByTestId('menu')).toHaveCount(0);
    }

    // The other player's roads can be asked about too.
    await page.setViewportSize(UPRIGHT);
    await page.waitForTimeout(700);
    await findRoad(
      page,
      Object.keys(roads).filter((e) => roads[e] === 's1'),
    );
    await expect(
      page.getByRole('status').filter({ hasText: 'Relaxed: longest route here' }),
    ).toBeAttached();
    expect(await axeProblems(page)).toEqual([]);
    // Choosing a spot to build on takes the route away.
    await page.getByTestId('target-edge').first().click({ force: true });
    await expect(page.getByTestId('callout')).toBeVisible();
    await expect(route(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });
