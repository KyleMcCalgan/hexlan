import { expect, type Page } from '@playwright/test';
import {
  RULES_VERSION,
  presetConfig,
  startStats,
  totalVp,
  type GameConfig,
} from '../../../src/engine';
import { addBot, createLobby } from '../../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../../src/session/saved-game';
import { COMPUTER_PAINT, COMPUTER_PLAYERS, COMPUTER_TOKEN } from '../../../src/session/computer';
import { playedGame } from '../../kit/replay-kit';
import { prefer3D } from './board';
import { playCard } from './home';

export const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
  // Tablets, less what the browser takes for itself.
  { width: 1024, height: 640 },
  { width: 820, height: 1080 },
];
export const UPRIGHT = { width: 390, height: 844 };

export const problemsOf = (page: Page) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  return problems;
};

export async function open(page: Page, size = UPRIGHT): Promise<void> {
  await page.setViewportSize(size);
  await prefer3D(page);
  await page.goto('./?steady-opponent');
  await expect(playCard(page)).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

export const play = (page: Page) => page.getByTestId('play');
export const boardReady = (page: Page) =>
  expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });

export const pieces = (page: Page) =>
  page
    .getByTestId('board')
    .evaluate((el) => Number(el.dataset.roads) + Number(el.dataset.settlements));

/** One of the player's two pieces of an opening round: a tap on a spot, then the callout. */
export async function place(page: Page): Promise<void> {
  const spots = page.locator('[data-testid="target-vertex"], [data-testid="target-edge"]');
  await expect(spots.first()).toBeAttached({ timeout: 20_000 });
  await spots.first().click({ force: true });
  await page
    .getByRole('button', { name: /^Place (a|the) /i })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /^Place (a|the) /i })).toHaveCount(0);
}

export const NEARLY_WON = 'g'.repeat(22);
/** A game against Relaxed in which one more city wins. */
function nearlyWon(playerId: string) {
  const config: GameConfig = {
    ...presetConfig('twoPlayer', 2),
    tradeMode: 'bankOnly',
    turnTimer: false,
  };
  for (let n = 1; n < 80; n += 1) {
    const { states, log } = playedGame({ n, config, target: 8 });
    const found = states.find(
      (s) =>
        s.turn.phase === 'MAIN' &&
        s.turn.activeSeat === 's0' &&
        s.turn.turnNumber > 6 &&
        (s.seats.s0?.remaining.cities ?? 0) > 0 &&
        Object.values(s.pieces.buildings).some((b) => b.seat === 's0' && b.kind === 'settlement'),
    );
    if (found === undefined) continue;
    const state = structuredClone(found);
    const me = state.seats.s0;
    const bot = state.seats.s1;
    if (me === undefined || bot === undefined) continue;
    for (const [r, need] of [
      ['grain', 2],
      ['ore', 3],
    ] as const) {
      state.bank[r] -= need - me.hand[r];
      me.hand[r] = need;
    }
    state.config.victoryTarget = totalVp(state, me) + 1;
    bot.name = 'Relaxed';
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
    return packSave(
      {
        formatVersion: SAVE_FORMAT_VERSION,
        rulesVersion: RULES_VERSION,
        appVersion: 'test',
        gameId: NEARLY_WON,
        lobby: {
          ...lobby,
          status: 'started',
          seats: lobby.seats.map((s, i) => ({
            ...s,
            colour: log.setup.players[i]?.colour ?? 'c1',
          })),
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
  throw new Error('no such game');
}

/** Puts entries into the app's storage, as if they had been kept earlier. */
export async function putStored(page: Page, store: string, what: unknown): Promise<void> {
  await page.evaluate(
    ([name, value]) =>
      new Promise<void>((resolve) => {
        const db = indexedDB.open('app');
        db.onsuccess = () => {
          const tx = db.result.transaction(name, 'readwrite');
          tx.objectStore(name).put(value);
          tx.oncomplete = () => {
            db.result.close();
            resolve();
          };
        };
      }),
    [store, what] as const,
  );
}

/** Saves a game of this player in which one more city wins. The home screen shows it after a reload. */
export async function putNearlyWon(page: Page): Promise<void> {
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
  await putStored(page, 'saves', nearlyWon(await stored()));
}

/** A settlement of the player's becomes a city: the winning point. */
export async function buildLastCity(page: Page): Promise<void> {
  const spots = page.getByTestId('target-vertex');
  await expect(spots.first()).toBeAttached({ timeout: 20_000 });
  const build = page.getByRole('button', { name: /^Build (a )?city/i });
  for (let i = 0; i < (await spots.count()); i += 1) {
    await spots.nth(i).click({ force: true });
    if (await build.count()) break;
  }
  await build.click();
}
