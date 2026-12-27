import { expect, test, type Page } from '@playwright/test';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import {
  finishStats,
  presetConfig,
  projectFor,
  startStats,
  type GameState,
  type GameStats,
  type SeatStats,
} from '../../src/engine';
import { PAINTS, playedGame } from '../kit/replay-kit';
import { axeProblems } from './support/game';
import type { TurnTimes } from '../../src/session';
import type { ShownGame } from './support/summary-entry';

/**
 * Every page of the summary (D-075, D-115) for two, three and four players at every size: nothing to scroll and
 * nothing cut off. The summary is shown by itself, because a game of four needs four browsers; game.spec.ts opens it
 * after a real one.
 */
const SHOTS = process.env.SUMMARY_SHOTS;
const SIZES = [
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const TABS = [
  'Points',
  'Race',
  'Dice',
  'Cards',
  'Robber',
  'Dev cards',
  'Builds',
  'Trading',
  'Moments',
  'Time',
];
/** The others have their scan in game.spec.ts. */
const SCANNED = ['Trading', 'Moments', 'Time'];

const HOME = 'http://summary.test/';
const ENTRY = fileURLToPath(new URL('support/summary-entry.ts', import.meta.url));
/** What the bundled page is made of, by address. */
const files = new Map<string, string | Uint8Array>();
test.beforeAll(async () => {
  test.setTimeout(120_000);
  const styles = 'virtual:styles';
  const out = await build({
    configFile: false,
    logLevel: 'silent',
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
      // The app's styles come first, as in the app.
      {
        name: styles,
        resolveId: (id) => (id === styles ? id : null),
        load: (id) =>
          id === styles ? `import '@/app/styles.css'; import ${JSON.stringify(ENTRY)};` : null,
      },
    ],
    define: {
      __BUILD_TARGET__: '"web"',
      __APP_VERSION__: '"test"',
      __COMMIT__: '"test"',
    },
    resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
    build: { write: false, rolldownOptions: { input: styles } },
  });
  let head = '';
  for (const file of [out].flat().flatMap((o) => ('output' in o ? o.output : []))) {
    files.set(`/${file.fileName}`, file.type === 'chunk' ? file.code : file.source);
    if (file.type === 'chunk' && file.isEntry)
      head += `<script type="module" src="/${file.fileName}"></script>`;
    if (file.fileName.endsWith('.css')) head += `<link rel="stylesheet" href="/${file.fileName}">`;
  }
  files.set(
    '/',
    `<!doctype html><html lang="en"><head><title>Summary</title>${head}</head></html>`,
  );
});

interface Wish {
  players: 2 | 3 | 4;
  names: string[];
  bankOnly?: boolean;
  /** Null for a game from before the time was kept. */
  times?: TurnTimes | null;
  /** Changes the totals of the played game. */
  change?: (stats: GameStats) => void;
}

/** A game that random players finished, with the totals a test asks for. */
function gameOf({ players, names, bankOnly = false, times = {}, change }: Wish): ShownGame {
  const config = { ...presetConfig('standard', players) };
  if (bankOnly) config.tradeMode = 'bankOnly';
  const { states } = playedGame({ n: 3, players, names, config, target: 6 });
  const state = states.at(-1) as GameState;
  const stats = structuredClone(finishStats(startStats(state), state));
  for (const id of state.seatOrder)
    stats.timeline.push(
      [0, id, 2],
      [state.turn.turnNumber, id, stats.seats[id]?.points.total ?? 0],
    );
  change?.(stats);
  return {
    view: projectFor(state, 's0'),
    stats,
    paints: PAINTS as unknown as ShownGame['paints'],
    times,
    computer: names[1] === 'Relaxed' ? 's1' : null,
  };
}

/** Trades by pair: s0 with s1 is 1, s2 with s3 is 11. */
const ROUTES: Record<number, number> = { 1: 6, 2: 2, 3: 0, 5: 3, 7: 12, 11: 1 };
const ids = ['s0', 's1', 's2', 's3'] as const;
/** A long game in which everything happened, with numbers of two digits. */
function busy(stats: GameStats): void {
  const seats = ids.flatMap((id) => stats.seats[id] ?? []);
  seats.forEach((s: SeatStats, i) => {
    ids.slice(0, seats.length).forEach((other, k) => {
      if (k !== i) s.trades[other] = ROUTES[i * k + i + k] ?? 0;
    });
    s.bank = { trades: 11 - 3 * i, given: 34 - 8 * i, taken: 11 - 3 * i };
    s.offers = { made: 14 - i, accepted: 3 + 4 * i, declined: 12 - 2 * i };
    s.rolls = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
    s.produced = { brick: 12, lumber: 10, wool: 14, grain: 9, ore: 11 };
    s.expected = 50.5;
    s.bestRoll = { cards: i === 1 ? 6 : 4, total: i === 1 ? 8 : 5, turn: 20 + i };
    s.monopoly = { gained: i === 0 ? 7 : 0, lost: i };
    s.plenty = i === 0 ? 2 : 0;
    s.longestRoad = i === 2 ? 11 : 9;
    s.knights = i < 2 ? 4 : 1;
    for (const by of ids.slice(0, seats.length))
      if (by !== ids[i]) {
        s.blockedBy[by] = { brick: 2, lumber: 1, wool: 3, grain: 1, ore: 2 };
        s.robbedBy[by] = { seven: 2, knight: 1 };
      }
    s.discarded = { cards: 9, times: 2 };
  });
  stats.awards = { longestRoad: 3, largestArmy: 2 };
  stats.shortages = { ore: 2, brick: 1 };
  stats.turns = 64;
  stats.timeline = [];
  for (const [turn, points] of [
    [0, [2, 2, 2, 2]],
    [11, [3, 2, 2, 2]],
    [20, [3, 5, 2, 3]],
    [35, [4, 9, 4, 3]],
    [52, [8, 9, 6, 7]],
    [64, [10, 9, 6, 7]],
  ] as const)
    seats.forEach((_, i) => stats.timeline.push([turn, ids[i] ?? 's0', points[i] ?? 0]));
}

const min = 60_000;
const pace = (rollMs: number, playMs: number, turns: number, ms: number, turn: number) => ({
  openingMs: 40_000,
  rollMs,
  playMs,
  turns,
  longest: { ms, turn },
});
const TIMES: TurnTimes = {
  s0: pace(2.6 * min, 11.4 * min, 16, 3.17 * min, 41),
  s1: pace(0.9 * min, 5.1 * min, 16, 62_000, 22),
  s2: pace(5.2 * min, 6.3 * min, 16, 2 * min, 7),
  s3: pace(1.1 * min, 7.7 * min, 16, 1.6 * min, 60),
};
/** Over an hour each: the longest texts there are. */
const SLOW: TurnTimes = {
  s0: pace(38.6 * min, 95.4 * min, 28, 12.9 * min, 101),
  s1: pace(32.9 * min, 55.1 * min, 28, 10.7 * min, 122),
  s2: pace(25.2 * min, 76.3 * min, 28, 11.6 * min, 107),
  s3: pace(61.1 * min, 77.7 * min, 28, 13.6 * min, 110),
};

const LONG = ['Maximiliana Rose', 'Bartholomew Finch', 'Wilhelmina Grace', 'Christopherson'];
const GAMES: Record<string, () => ShownGame> = {
  'two players': () => gameOf({ players: 2, names: ['Ana', 'Ben'], times: TIMES, change: busy }),
  'three players': () =>
    gameOf({ players: 3, names: ['Ana', 'Ben', 'Cat'], times: TIMES, change: busy }),
  'four players': () =>
    gameOf({ players: 4, names: ['Ana', 'Ben', 'Cat', 'Dan'], times: TIMES, change: busy }),
  'four long names': () => gameOf({ players: 4, names: LONG, times: SLOW, change: busy }),
  'only the bank': () =>
    gameOf({ players: 2, names: ['Ana', 'Relaxed'], bankOnly: true, times: TIMES, change: busy }),
  'nothing happened': () =>
    gameOf({
      players: 3,
      names: ['Ana', 'Ben', 'Cat'],
      times: null,
      change: (stats) => {
        stats.timeline = [];
        for (const s of Object.values(stats.seats)) {
          s.knights = 0;
          s.longestRoad = 1;
        }
      },
    }),
};

const TYPES: Record<string, string> = {
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff2: 'font/woff2',
};

async function show(page: Page, game: ShownGame): Promise<void> {
  await page.route(`${HOME}**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = files.get(path);
    return body === undefined
      ? route.fulfill({ status: 404 })
      : route.fulfill({
          contentType: TYPES[path.split('.').at(-1) ?? ''] ?? 'text/html',
          body: typeof body === 'string' ? body : Buffer.from(body),
        });
  });
  await page.goto(HOME);
  await page.waitForFunction(() => 'showSummary' in window);
  await page.evaluate((g) => {
    (window as unknown as { showSummary: (g: unknown) => void }).showSummary(g);
  }, game);
  await expect(page.getByTestId('summary')).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => null));
}

/** Text that is wider or higher than its place, tiles that spill over, and pages that scroll. */
const cutOff = (page: Page) =>
  page.getByTestId('summary').evaluate((dialog) => {
    const out: string[] = [];
    const body = dialog.querySelector('.dialog-body');
    if (body === null) return ['no page'];
    if (body.scrollHeight > body.clientHeight + 1)
      out.push(`scrolls down by ${String(body.scrollHeight - body.clientHeight)}`);
    if (body.scrollWidth > body.clientWidth + 1)
      out.push(`scrolls sideways by ${String(body.scrollWidth - body.clientWidth)}`);
    for (const box of dialog.querySelectorAll(
      '.ledger, .trade-routes, .recap-row, .loss, .time-alone, .moment',
    )) {
      const outer = box.getBoundingClientRect();
      for (const el of box.querySelectorAll('*')) {
        if (el.closest('.sr-only, .truncate, svg') !== null) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (
          r.left < outer.left - 1 ||
          r.right > outer.right + 1 ||
          r.bottom > outer.bottom + 1 ||
          r.top < outer.top - 1
        )
          out.push(
            `${String(el.getAttribute('class'))} leaves ${box.className}: ${el.textContent}`,
          );
      }
    }
    for (const word of dialog.querySelectorAll('.recap-rail .pill > span'))
      if (word.scrollWidth > (word.parentElement?.clientWidth ?? 0))
        out.push(`tab ${word.textContent}`);
    for (const label of dialog.querySelectorAll('.recap-rail > label')) {
      const r = label.getBoundingClientRect();
      if (
        r.width < 44 ||
        r.height < 44 ||
        r.left < 0 ||
        r.right > innerWidth ||
        r.top < 0 ||
        r.bottom > innerHeight
      )
        out.push(`target ${label.textContent} ${String(r.width)} x ${String(r.height)}`);
    }
    return out;
  });

for (const [name, game] of Object.entries(GAMES))
  test(`every page fits: ${name}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 640, height: 360 });
    const shown = game();
    await show(page, shown);
    const tabs = shown.times === null ? TABS.slice(0, -1) : TABS;
    await expect(page.getByRole('radio', { name: 'Time', exact: true })).toHaveCount(
      shown.times === null ? 0 : 1,
    );
    const found: string[] = [];
    for (const size of SIZES) {
      await page.setViewportSize(size);
      for (const tab of tabs) {
        await page.getByRole('radio', { name: tab, exact: true }).check();
        const at = `${tab} ${String(size.width)}x${String(size.height)}`;
        found.push(...(await cutOff(page)).map((x) => `${at}: ${x}`));
        if (SHOTS !== undefined)
          await page.screenshot({
            path: `${SHOTS}/${name}-${tab}-${String(size.width)}x${String(size.height)}.png`,
          });
        if (info.project.name === 'chromium' && size.width === 360 && SCANNED.includes(tab))
          found.push(...(await axeProblems(page)).map((x) => `${at}: ${x}`));
      }
    }
    expect(found).toEqual([]);
  });

test('the arrow keys and a swipe turn the pages', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'WebKit on a computer has no touches to make');
  await page.setViewportSize({ width: 640, height: 360 });
  await show(page, gameOf({ players: 2, names: ['Ana', 'Ben'], times: TIMES, change: busy }));
  const tab = (name: string) => page.getByRole('radio', { name, exact: true });
  await tab('Builds').focus();
  await page.keyboard.press('ArrowDown');
  await expect(tab('Trading')).toBeChecked();
  const swipe = (by: number) =>
    page.locator('.recap-page').evaluate((el, dx) => {
      for (const [type, x] of [
        ['touchstart', 300],
        ['touchend', 300 + dx],
      ] as const) {
        const finger = new Touch({ identifier: 1, target: el, clientX: x, clientY: 200 });
        const touches = type === 'touchstart' ? [finger] : [];
        el.dispatchEvent(
          new TouchEvent(type, { bubbles: true, touches, changedTouches: [finger] }),
        );
      }
    }, by);
  await swipe(-120);
  await expect(page.getByTestId('moments')).toBeVisible();
  await swipe(-120);
  await expect(page.getByTestId('times')).toBeVisible();
  // The last page stays.
  await swipe(-120);
  await expect(tab('Time')).toBeChecked();
  await swipe(120);
  await expect(tab('Moments')).toBeChecked();
});
