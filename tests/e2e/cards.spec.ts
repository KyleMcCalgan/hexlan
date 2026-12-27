import { expect, test, type Browser, type Page } from '@playwright/test';
import { prefer3D } from './support/board';
import { enterName, joinGame } from './support/home';
import { RULES_VERSION, presetConfig, startStats, type DevCardType } from '../../src/engine';
import { createLobby } from '../../src/protocol';
import { SAVE_FORMAT_VERSION, packSave } from '../../src/session/saved-game';
import { playedGame } from '../kit/replay-kit';
import { axeProblems, cardsHeld, layoutProblems } from './support/game';
import { pair } from './support/two-players';

/**
 * Development cards on two phones (D-101): the host goes on with a saved game in which every kind and every state of
 * card is in the hand, so nothing here depends on luck. Two browser contexts paired by pasted text; Chromium only, and
 * nothing here says anything about phones (AGENTS.md rule 2).
 */
test.beforeEach(async ({ request }) => {
  await request.get(`http://localhost:${process.env.E2E_PORT ?? '4173'}/__switch/v1`);
});

const SIZES = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
];
const UPRIGHT = { width: 390, height: 844 };
const NAME: Record<DevCardType, string> = {
  knight: 'Knight',
  road_building: 'Road Building',
  year_of_plenty: 'Year of Plenty',
  monopoly: 'Monopoly',
  victory_point: 'Victory Point',
};
const FACES = Object.keys(NAME) as DevCardType[];

/** The host's turn after the roll: one of every card, a new and a used Knight, and enough for `spare` more. */
function save(spare = 1) {
  const config = { ...presetConfig('standard', 2), turnTimer: false };
  for (let n = 1; n < 60; n += 1) {
    const { log, states } = playedGame({ n, config, target: 6 });
    const at = states.findIndex(
      (s) =>
        s.turn.phase === 'MAIN' &&
        s.turn.activeSeat === 's0' &&
        s.turn.turnNumber > 4 &&
        s.pendingTrade === null &&
        s.devDeck.length === 25,
    );
    const found = states[at];
    if (found === undefined) continue;
    const state = structuredClone(found);
    const me = state.seats.s0;
    if (me === undefined) continue;
    const draw = (type: DevCardType) => {
      state.devDeck.splice(state.devDeck.indexOf(type), 1);
      return type;
    };
    const now = state.turn.turnNumber;
    me.devCards = [
      ...FACES.map((type) => ({ type: draw(type), boughtOnTurn: 1, played: false })),
      { type: draw('knight'), boughtOnTurn: now, played: false },
      { type: draw('knight'), boughtOnTurn: 1, played: true },
    ];
    state.devDiscard = ['knight'];
    me.playedKnights = 1;
    // The next card that is bought.
    state.devDeck.push(draw('year_of_plenty'));
    for (const r of ['wool', 'grain', 'ore'] as const) {
      me.hand[r] += spare;
      state.bank[r] -= spare;
    }
    const made = createLobby({ sessionId: 's'.repeat(22), hostName: 'Ana', config: state.config });
    if (!made.ok) throw new Error('no lobby');
    const { players } = log.setup;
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
            name: players[i]?.name ?? '',
            colour: players[i]?.colour ?? 'c1',
            state: 'connected',
          })),
        },
        tokens: { s1: 't'.repeat(22) },
        state,
        stats: startStats(state),
        log: { players, moves: log.moves.slice(0, at) },
        playedMs: 0,
        turnLeftMs: null,
      },
      'A',
      Date.now(),
    );
  }
  throw new Error('no such game');
}

async function resumed(browser: Browser, spare = 1) {
  const contexts = [
    await browser.newContext({ viewport: UPRIGHT }),
    await browser.newContext({ viewport: UPRIGHT }),
  ];
  for (const c of contexts) await prefer3D(c);
  const [host, guest] = await Promise.all(contexts.map((c) => c.newPage()));
  if (host === undefined || guest === undefined) throw new Error('two pages');
  await host.goto('./');
  await enterName(host, 'Ana');
  await expect
    .poll(() => host.evaluate(async () => (await indexedDB.databases()).map((d) => d.name)))
    .toContain('app');
  await host.evaluate(
    (what) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('app');
        open.onsuccess = () => {
          const tx = open.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(what);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    save(spare),
  );
  await host.reload();
  await host.getByRole('button', { name: 'Resume' }).click();
  await expect(host.getByRole('heading', { name: 'Call Ben back' })).toBeVisible();
  await guest.goto('./');
  await joinGame(guest, 'Ben');
  await pair(host, guest);
  for (const p of [host, guest])
    await expect(p.getByTestId('board')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  return { host, guest, close: () => Promise.all(contexts.map((c) => c.close())) };
}

/** Pictures that did not load, and names that do not fit on their plate. */
const cardProblems = (page: Page) =>
  page.locator('.dev-card').evaluateAll((cards) =>
    cards.flatMap((card) => {
      const kind = card.getAttribute('data-card') ?? '';
      const out = [...card.querySelectorAll('img')]
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => `${kind}: ${img.src} is not there`);
      const name = card.querySelector('.dev-card-name');
      if (name === null) return [...out, `${kind}: no name`];
      const range = document.createRange();
      range.selectNodeContents(name);
      const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      // Sizes before any zoom or movement of the card.
      const high = lines * Number.parseFloat(getComputedStyle(name).lineHeight);
      if (name.scrollWidth > name.clientWidth || high > name.clientHeight)
        out.push(`${kind}: the name does not fit`);
      return out;
    }),
  );

const openHand = async (page: Page) => {
  await page.getByRole('button', { name: /^Your development cards/ }).click();
  await expect(page.getByTestId('dev-cards')).toBeVisible();
  // A tap this soon after the last one counts as its second half (Foot.tsx).
  await page.waitForTimeout(500);
};

test('every card shows its face, its name and its state at every size', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(120_000);
  const { host, close } = await resumed(browser);
  for (const size of SIZES) {
    await host.setViewportSize(size);
    if ((await host.getByTestId('dev-cards').count()) === 0) await openHand(host);
    const cards = host.getByTestId('dev-cards').locator('label');
    await expect(cards).toHaveCount(7);
    for (const type of FACES)
      await expect(cards.locator(`[data-card="${type}"]`).first()).toContainText(NAME[type]);
    expect(await cardProblems(host), `${size.width}x${size.height}`).toEqual([]);
    // A sheet moves into its place after a change of size.
    await expect.poll(() => layoutProblems(host), `${size.width}x${size.height}`).toEqual([]);
    // Each state has a sign and words of its own, so nobody needs the colour.
    for (const [state, words, sign] of [
      ['playable', 'Playable', 0],
      ['new', 'Bought this turn', 1],
      ['point', 'Hidden point', 0],
      ['played', 'Played', 1],
    ] as const) {
      const card = cards.and(host.locator(`[data-state="${state}"]`)).first();
      await expect(card).toContainText(words);
      await expect(card.locator('.dev-card-mark')).toHaveCount(sign);
      // Also the cards of a second row can be reached.
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator('.dev-card')).toBeInViewport({ ratio: 0.9 });
    }
  }
  expect(await axeProblems(host)).toEqual([]);
  await host.setViewportSize(UPRIGHT);
  expect(await axeProblems(host)).toEqual([]);
  await close();
});

test('a bought card shows to its owner alone, a played one to everybody', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(120_000);
  const { host, guest, close } = await resumed(browser);
  // Notes every face that ever appears on the other phone.
  await guest.evaluate(() => {
    const seen: string[] = [];
    Reflect.set(window, 'facesSeen', seen);
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('[data-card]'))
        seen.push(el.getAttribute('data-card') ?? '');
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
  });
  const facesSeen = () =>
    guest.evaluate(() => [...new Set(Reflect.get(window, 'facesSeen') as string[])]);

  await openHand(host);
  await host.getByRole('button', { name: 'Buy card' }).click();
  const bought = host.getByTestId('bought');
  await expect(bought.locator('[data-card="year_of_plenty"]')).toBeInViewport({ ratio: 1 });
  await expect(bought.locator('[data-card-back]')).toHaveCount(1);
  expect(await cardProblems(host)).toEqual([]);
  await expect(guest.getByTestId('news')).toContainText('bought');
  await expect(bought).toHaveCount(0, { timeout: 10_000 });
  expect(await facesSeen()).toEqual([]);

  await openHand(host);
  await host.locator('[data-state="playable"] [data-card="monopoly"]').click({ force: true });
  await host.getByRole('button', { name: 'Play', exact: true }).click();
  await host.getByRole('radio', { name: 'Wool' }).check({ force: true });
  await host.getByRole('button', { name: 'Take all wool' }).click();
  for (const p of [host, guest])
    await expect(p.getByTestId('played').locator('[data-card="monopoly"]')).toBeInViewport({
      ratio: 1,
    });
  expect(await cardProblems(guest)).toEqual([]);
  expect(await facesSeen()).toEqual(['monopoly']);
  await close();
});

test('with reduced motion a bought card is simply there', async ({ browser }, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(120_000);
  const { host, close } = await resumed(browser);
  await host.emulateMedia({ reducedMotion: 'reduce' });
  await openHand(host);
  await host.getByRole('button', { name: 'Buy card' }).click();
  const card = host.getByTestId('bought').locator('.dev-card');
  await expect(card).toBeInViewport({ ratio: 1 });
  const moving = await host
    .getByTestId('bought')
    .evaluate((el) => el.getAnimations({ subtree: true }).length);
  expect(moving).toBe(0);
  await close();
});

test('one tap on the plus buys a card, a double tap only one (D-109)', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'two-context WebRTC pairing is Chromium-only');
  test.setTimeout(120_000);
  const { host, close } = await resumed(browser, 4);
  const stack = (n: number) => host.getByRole('button', { name: `Your development cards: ${n}` });
  const plus = host.getByRole('button', { name: 'Buy a development card' });
  const mine = host.getByTestId('my-stats');
  // Longer than the guard against a double tap (GameScreen.tsx).
  const later = () => host.waitForTimeout(800);
  const held = await cardsHeld(host);
  await expect(mine).toContainText(`Cards ${held}`);
  await expect(mine.locator('.quick-over')).toHaveCount(1);
  await expect(mine).toContainText('Knights 1');
  await expect(stack(6)).toBeVisible();

  await plus.click();
  await expect(stack(7)).toBeVisible();
  await expect.poll(() => cardsHeld(host)).toBe(held - 3);
  await later();
  await plus.dblclick();
  await expect(stack(8)).toBeVisible();
  await later();
  await expect(stack(8)).toBeVisible();
  expect(await cardsHeld(host)).toBe(held - 6);

  // Sideways too, and a later tap buys again.
  await host.setViewportSize({ width: 640, height: 360 });
  await plus.dblclick();
  await expect(stack(9)).toBeVisible();
  await later();
  expect(await cardsHeld(host)).toBe(held - 9);
  await plus.click();
  await expect(stack(10)).toBeVisible();
  await close();
});
