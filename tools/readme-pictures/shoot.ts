import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import {
  RULES_VERSION,
  applyAction,
  buildReplay,
  createGame,
  finishStats,
  makeRecord,
  recordStats,
  startStats,
  totalVp,
  type GameRecord,
  type GameState,
  type Move,
  type ReplayLog,
} from '../../src/engine';
import { addBot, createLobby } from '../../src/protocol';
import { COMPUTER_PAINT, COMPUTER_PLAYERS, COMPUTER_TOKEN } from '../../src/session/computer';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { SHAPES, drawnMap } from '../../tests/kit/map-kit';
import { gameId, gameRecord, pid } from '../../tests/kit/record-kit';
import { PAINTS, storedGame, type PlayedGame } from '../../tests/kit/replay-kit';
import { enterName, mapsCard, replaysCard } from '../../tests/e2e/support/home';
import { BOTS } from '../sim/bots';
import { playGame } from '../sim/play';
import { STANDARD } from '../sim/rules';

/**
 * Takes the pictures of the README from the app itself: `npm run readme:pictures`. By hand, when the app looks
 * different; never part of a build. The games are played by the two computer opponents, so that they look like games.
 */
const OUT = fileURLToPath(new URL('../../docs/images/readme/', import.meta.url));
const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };
const ana = pid('a');
const ben = pid('b');
const shots = new Map<string, Buffer>();

/** A whole game between the computer opponents, as if Ana had played it. */
function sensibleGame(seed: string): PlayedGame {
  const { moves } = playGame({
    seed,
    config: STANDARD.config,
    bots: { s0: { id: 'a', make: BOTS.sharp }, s1: { id: 'b', make: BOTS.relaxed } },
    turnLimit: 400,
    check: false,
  });
  const players = [
    { id: 's0', name: 'Ana', colour: 'c1' },
    { id: 's1', name: 'Ben', colour: 'c2' },
  ] as const;
  let state = createGame(STANDARD.config, seed, [...players]);
  let stats = startStats(state);
  const states = [state];
  for (const { seat, action } of moves) {
    const r = applyAction(state, action, seat);
    if (!r.ok) throw new Error(r.error);
    state = r.state;
    stats = recordStats(stats, state, r.events);
    states.push(state);
  }
  const log: ReplayLog = {
    rulesVersion: RULES_VERSION,
    setup: { config: STANDARD.config, seed, players: [...players] },
    moves: moves.map(({ seat, action }): Move => [seat, action]),
  };
  const id = gameId(1);
  const replay = buildReplay(id, log);
  if (replay === null) throw new Error('no replay');
  const record = makeRecord({
    gameId: id,
    finishedAt: Date.UTC(2026, 11, 26, 19, 30),
    durationMs: 47 * 60_000,
    state,
    stats: finishStats(stats, state),
    playerIds: { s0: ana, s1: ben },
    paints: { s0: PAINTS[0] ?? '', s1: PAINTS[1] ?? '' },
  });
  return { log, replay, record, states };
}

/** The game in the middle of Ana's turn, saved as a game against the computer. */
function savedGame(game: PlayedGame) {
  const state = structuredClone(
    game.states.findLast(
      (s) =>
        s.turn.phase === 'MAIN' &&
        s.turn.activeSeat === 's0' &&
        s.seats.s0 !== undefined &&
        s.seats.s1 !== undefined &&
        totalVp(s, s.seats.s0) <= 11,
    ),
  );
  if (state?.seats.s0 === undefined || state.seats.s1 === undefined) throw new Error('no state');
  // Something to trade with.
  const wanted: GameState['bank'] = { brick: 8, lumber: 2, wool: 4, grain: 1, ore: 0 };
  for (const r of ['brick', 'lumber', 'wool', 'grain', 'ore'] as const) {
    state.bank[r] += state.seats.s0.hand[r] - wanted[r];
    state.seats.s0.hand[r] = wanted[r];
  }
  state.seats.s1.name = 'Relaxed';
  const made = createLobby({
    sessionId: 's'.repeat(22),
    hostName: 'Ana',
    hostPlayerId: ana,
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
  return packSave(
    {
      formatVersion: SAVE_FORMAT_VERSION,
      rulesVersion: RULES_VERSION,
      appVersion: 'readme',
      gameId: 'h'.repeat(22),
      lobby: { ...seated.host.lobby, status: 'started' },
      tokens: seated.host.tokens,
      state,
      stats: startStats(state),
      playedMs: 0,
      turnLeftMs: null,
    },
    'A',
    Date.now(),
  );
}

/** A finished game that counts for badges, with whatever Ana did in it. */
function forBadges(n: number, over: Record<string, number>, winner = 0): GameRecord {
  const base = gameRecord(n, [ana, ben], winner);
  const seat = {
    ownTurns: 30,
    bestRoll: 3,
    blocked: 2,
    discarded: 3,
    fourForOne: 1,
    tradeTurns: 1,
    refusedTurns: 0,
    taken: 1,
    halfway: 5,
    timeouts: 0,
  };
  const notes = Object.fromEntries(Object.entries(over).filter(([key]) => key in seat));
  const rest = Object.fromEntries(Object.entries(over).filter(([key]) => !(key in seat)));
  return {
    ...base,
    rules: { ...STANDARD.config },
    players: base.players.map((p, i) => (i === 0 ? { ...p, ...rest } : p)),
    badges: {
      host: 's0',
      ownMap: n % 2 === 0,
      timed: true,
      seats: { s0: { ...seat, ...notes }, s1: seat },
    },
  };
}
const BADGE_GAMES = [
  forBadges(1, { roadLength: 15, sevens: 7, stolen: 9, taken: 4 }),
  forBadges(2, { roadLength: 11, bestRoll: 8, knights: 7, tradeTurns: 9 }),
  forBadges(3, { sevens: 9, hiddenCards: 3, cities: 4, blocked: 22, fourForOne: 9 }),
  forBadges(4, { produced: 30, expected: 45, discarded: 14, halfway: 2 }),
  forBadges(5, { points: 14, refusedTurns: 5 }, 1),
  forBadges(6, { ownTurns: 20, stolen: 12, bestRoll: 6 }),
];

const MAPS = [
  drawnMap('b', 'Two bays', SHAPES.islands, 7, { tags: ['islands'] }),
  drawnMap('d', 'Continent', SHAPES.large, 14, { tags: ['long evening'] }),
];

async function put(page: Page, stores: Record<string, unknown[]>): Promise<void> {
  await page.goto('./');
  await enterName(page, 'Ana');
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    .toContain('app');
  const all = {
    profile: [{ key: 'me', playerId: ana, name: 'Ana', colour: null }],
    ...stores,
  };
  await page.evaluate(
    (what) =>
      new Promise<void>((done) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction(Object.keys(what), 'readwrite');
          for (const [store, list] of Object.entries(what))
            for (const entry of list) tx.objectStore(store).put(entry);
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
        };
      }),
    all,
  );
  await page.reload();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
}

async function shoot(page: Page, name: string, wait = 1200): Promise<void> {
  await page.waitForTimeout(wait);
  shots.set(name, await page.screenshot());
}

/** The first of these games that Ana wins with something to look at. */
const game = Array.from({ length: 30 }, (_, i) => `readme-${String(i)}`)
  .values()
  .map(sensibleGame)
  .find(({ record }) => record.winner === 's0' && (record.players[0]?.roadLength ?? 0) >= 6);
if (game === undefined) throw new Error('no such game');

test('the home screen, badges, maps and a replay', async ({ page }) => {
  await page.setViewportSize(UPRIGHT);
  const { head, data } = storedGame(game);
  await put(page, {
    records: BADGE_GAMES,
    replays: [head],
    replayData: [data],
    maps: MAPS.map((map, i) => ({
      map,
      id: map.id,
      favourite: i === 0,
      received: false,
      createdAt: i,
      updatedAt: i,
    })),
  });
  await shoot(page, 'home');

  await page.getByTestId('badges-button').click();
  await expect(page.getByTestId('badge-long-way-home')).toBeVisible();
  await shoot(page, 'badges', 2500);
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await replaysCard(page).click();
  await page.getByRole('button', { name: /^Watch:/ }).click();
  await page.setViewportSize(SIDEWAYS);
  await page.getByRole('slider').fill(String(Math.round(game.log.moves.length * 0.8)));
  await shoot(page, 'replay', 3000);
});

test('the map editor', async ({ page }) => {
  await page.setViewportSize(SIDEWAYS);
  await put(page, {
    maps: MAPS.map((map) => ({
      map,
      id: map.id,
      favourite: false,
      received: false,
      createdAt: 1,
      updatedAt: 1,
    })),
  });
  await mapsCard(page).click();
  await page
    .getByRole('button', { name: /Two bays/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByTestId('map-editor')).toBeVisible();
  await shoot(page, 'maps', 2500);
});

test('a game on both boards, and a trade with the bank', async ({ page }) => {
  await page.setViewportSize(SIDEWAYS);
  await put(page, { saves: [savedGame(game)] });
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByTestId('board')).toBeVisible();
  await shoot(page, 'flat', 4000);
  await page.setViewportSize(UPRIGHT);
  await shoot(page, 'upright', 2500);
  await page.setViewportSize(SIDEWAYS);

  await page
    .getByRole('button', { name: /^Trade/ })
    .first()
    .click();
  const bank = page.getByTestId('trade');
  await bank.getByTestId('give-brick').click();
  await bank.getByTestId('give-brick').click();
  await bank.getByTestId('get-grain').click();
  await bank.getByTestId('get-ore').click();
  await shoot(page, 'trade');
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: '3D board' }).click();
  await expect(page.getByTestId('board')).toHaveAttribute('data-renderer', '3d');
  await expect(page.getByTestId('board')).toHaveAttribute('data-ready', 'true', {
    timeout: 60_000,
  });
  await page.keyboard.press('Escape');
  await shoot(page, '3d', 5000);
});

interface Phone {
  name: string;
  x: number;
  y: number;
  /** Width on the picture; the height follows. */
  w: number;
}
interface Picture {
  file: string;
  width: number;
  height: number;
  sea?: boolean;
  phones: Phone[];
}

/** One screenshot by itself, as wide as it is shown at most. */
const single = (name: string, width: number, height: number): Picture => ({
  file: name,
  width,
  height,
  phones: [{ name, x: 0, y: 0, w: width }],
});
const PICTURES: Picture[] = [
  {
    file: 'hero',
    width: 1600,
    height: 760,
    sea: true,
    phones: [
      { name: 'flat', x: 260, y: 130, w: 1080 },
      { name: 'home', x: 56, y: 60, w: 290 },
      { name: 'badges', x: 1254, y: 60, w: 290 },
    ],
  },
  ...['flat', '3d', 'trade', 'replay', 'maps', 'trading', 'time'].map((name) =>
    single(name, 1000, 462),
  ),
];

test('the pictures', async ({ page }) => {
  // The pages of statistics need four players: `SUMMARY_SHOTS=<folder> npm run test:e2e -- summary` takes them.
  const stats = process.env.README_STATS;
  if (stats !== undefined)
    for (const tab of ['Trading', 'Time'])
      shots.set(tab.toLowerCase(), readFileSync(`${stats}/four players-${tab}-844x390.png`));
  const raw = process.env.README_RAW;
  if (raw !== undefined) for (const [name, png] of shots) writeFileSync(`${raw}/${name}.png`, png);
  mkdirSync(OUT, { recursive: true });
  for (const picture of PICTURES) {
    if (!picture.phones.every(({ name }) => shots.has(name))) continue;
    const images = Object.fromEntries(
      picture.phones.map(({ name }) => [name, shots.get(name)?.toString('base64') ?? '']),
    );
    const url = await page.evaluate(
      async ({ width, height, sea, phones, images }) => {
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const g = canvas.getContext('2d');
        if (g === null) throw new Error('no canvas');
        g.imageSmoothingQuality = 'high';
        if (sea === true) {
          const fill = g.createRadialGradient(800, 330, 60, 800, 330, 1000);
          fill.addColorStop(0, '#2b8fdd');
          fill.addColorStop(1, '#0d4f9e');
          g.fillStyle = fill;
          g.beginPath();
          g.roundRect(0, 0, width, height, 36);
          g.fill();
        }
        for (const { name, x, y, w } of phones) {
          const image = new Image();
          image.src = `data:image/png;base64,${images[name] ?? ''}`;
          await image.decode();
          const h = (w * image.height) / image.width;
          const round = sea === true ? 30 : 24;
          if (sea === true) {
            // The phone round the screen.
            g.save();
            g.shadowColor = 'rgb(3 25 60 / 55%)';
            g.shadowBlur = 40;
            g.shadowOffsetY = 16;
            g.fillStyle = '#0b2230';
            g.beginPath();
            g.roundRect(x - 9, y - 9, w + 18, h + 18, round + 9);
            g.fill();
            g.restore();
          }
          g.save();
          g.beginPath();
          g.roundRect(x, y, w, h, round);
          g.clip();
          g.drawImage(image, x, y, w, h);
          g.restore();
        }
        return canvas.toDataURL('image/webp', 0.86);
      },
      { ...picture, images },
    );
    writeFileSync(
      `${OUT}/${picture.file}.webp`,
      Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'),
    );
  }
});
