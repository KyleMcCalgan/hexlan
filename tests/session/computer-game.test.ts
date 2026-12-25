import { describe, expect, it } from 'vitest';
import * as realBot from '../../src/bot';
import type { BotEvent, BotLevel, BotModule, BotView } from '../../src/bot';
import {
  createGame,
  startStats,
  RULES_VERSION,
  presetConfig,
  totalVp,
  type Action,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { edit, giveHand, players } from '../../src/engine/testing/kit';
import { memoryStorage, type StoredSave } from '../../src/persistence';
import type { MemoryLinkHub } from '../../src/transport';
import {
  CLASSIC_PAINT,
  COMPUTER_PAINT,
  COMPUTER_PLAYERS,
  isPaintFree,
  HostSession,
  loadOpponent,
  type Pace,
  type SessionDeps,
} from '../../src/session';
import {
  MAX_UNFINISHED,
  listSavedGames,
  loadSavedGame,
  packSave,
  type SavedGame,
} from '../../src/session/saved-game';
import { forcedAction } from '../../src/session/turn-clock';
import { useResumeStore, useSessionStore } from '../../src/stores';
import { SessionClock, makeDepsFactory, newTable } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/**
 * A game against the computer through the real host session, with a clock moved by hand (ADR-012). What the opponents
 * choose is theirs: no test here depends on a particular move.
 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const PERSON = 'person-000000000000000';

function world(bot: BotModule = realBot) {
  const clock = new SessionClock();
  // Nothing is sent to anybody: a computer game that asked for a link would fail here.
  const hub = {
    createLink: () => {
      throw new Error('a computer game needs no link');
    },
  } as unknown as MemoryLinkHub;
  const deps: SessionDeps = { ...makeDepsFactory(clock)(hub), loadBot: () => Promise.resolve(bot) };
  const storage = memoryStorage(parsers);
  return { clock, deps, storage, saves: () => storage.saves };
}
type World = ReturnType<typeof world>;

async function lobbyOf(w: World, level: BotLevel = 'relaxed', pace?: Pace): Promise<HostSession> {
  const made = await HostSession.createComputerGame(w.deps, {
    hostName: 'Ana',
    playerId: PERSON,
    level,
    botName: level,
    saves: w.saves,
    ...(pace === undefined ? {} : { pace }),
  });
  if (!made.ok) throw new Error(JSON.stringify(made.error));
  return made.session;
}

/** Started with the person first, so that a test knows whose move it is. */
async function started(w: World, level: BotLevel = 'relaxed', pace?: Pace): Promise<HostSession> {
  const host = await lobbyOf(w, level, pace);
  expect(await host.updateConfig({ seatOrderMode: 'lobby' })).toEqual({ ok: true });
  expect(await host.start()).toEqual({ ok: true });
  return host;
}

const inner = (host: HostSession) => host as unknown as { engine: GameState; played(): number };
const stateOf = (host: HostSession) => inner(host).engine;
const version = (host: HostSession) => stateOf(host).stateVersion;

const waitedFor = (state: GameState, seat: SeatId) =>
  state.turn.phase === 'DISCARD'
    ? (state.turn.discardsOwed[seat] ?? 0) > 0
    : state.turn.activeSeat === seat;

/** The person's next move: what the simple player would do, or else the simplest there is. */
function personMove(host: HostSession): Action {
  const view = host.game.get();
  if (view === null) throw new Error('no game');
  const person = realBot.createBot('relaxed', 's0', () => 0.5);
  const chosen = person.decide(realBot.botViewOf(view));
  if (chosen !== null) return chosen;
  const state = stateOf(host);
  const forced = forcedAction(
    { ...state, turn: { ...state.turn, discardsOwed: mine(state) } },
    () => 7,
  );
  if (forced === null) throw new Error(`nothing to do in ${state.turn.phase}`);
  return forced.action;
}
const mine = (state: GameState) => ({ s0: state.turn.discardsOwed.s0 ?? 0 });

/** Plays the person's moves and lets the time pass for the computer's. */
async function playUntil(w: World, host: HostSession, until: (s: GameState) => boolean) {
  for (let i = 0; i < 40_000; i += 1) {
    const state = stateOf(host);
    if (until(state)) return;
    if (state.winner === null && waitedFor(state, 's0')) {
      expect(await host.act(personMove(host))).toMatchObject({ ok: true });
    } else w.clock.advance(200);
  }
  throw new Error(`never got there: ${stateOf(host).turn.phase}`);
}

const opened = (s: GameState) => s.turn.phase !== 'SETUP';
const computerMoves = (s: GameState) => s.turn.phase !== 'DISCARD' && s.turn.activeSeat === 's1';

const opponentOf = (w: World, bot: BotModule) =>
  loadOpponent({ ...w.deps, loadBot: () => Promise.resolve(bot) });

async function reopen(w: World, host: HostSession, bot: BotModule = realBot) {
  await host.leave();
  await settle();
  const [game] = await listSavedGames(w.storage.saves);
  const loaded = await loadSavedGame(w.storage.saves, game?.gameId ?? '');
  if (!loaded.ok) throw new Error(loaded.reason);
  return HostSession.resume(w.deps, loaded, w.saves, { opponent: await opponentOf(w, bot) });
}

describe('the lobby of a computer game', () => {
  it('has the opponent seated and ready, and starts without the person ticking Ready', async () => {
    const host = await lobbyOf(world(), 'sharp');
    const lobby = host.lobby.get();
    expect(lobby?.seats[1]).toMatchObject({
      name: 'sharp',
      isBot: true,
      ready: true,
      state: 'connected',
      playerId: COMPUTER_PLAYERS.sharp,
    });
    expect(lobby?.config).toMatchObject({ tradeMode: 'bankOnly', turnTimer: false });
    expect(host.startBlockers()).toEqual([]);
  });

  it('keeps the opponent ready after a change of rules, so that Start still works', async () => {
    const host = await lobbyOf(world());
    expect(await host.updateConfig({ victoryTarget: 8 })).toEqual({ ok: true });
    expect(host.lobby.get()?.seats[1]?.ready).toBe(true);
    expect(await host.start()).toEqual({ ok: true });
    expect(host.game.get()?.config.victoryTarget).toBe(8);
  });

  it('refuses what is not offered, and applies a preset without trading or a timer', async () => {
    const host = await lobbyOf(world());
    const before = host.lobby.get()?.config;
    for (const r of [
      await host.updateConfig({ tradeMode: 'standard' }),
      await host.updateConfig({ turnTimer: true }),
      await host.setPlayerCount(3),
    ])
      expect(r).toMatchObject({ ok: false, error: { reason: 'NOT_OFFERED' } });
    expect(host.lobby.get()?.config).toEqual(before);
    expect(await host.applyPreset('twoPlayer')).toEqual({ ok: true });
    expect(host.lobby.get()?.config).toMatchObject({ tradeMode: 'bankOnly', turnTimer: false });
  });

  it('refuses to remove, rename into a person, or call the computer', async () => {
    const host = await lobbyOf(world());
    expect(await host.kick('s1')).toMatchObject({ ok: false });
    expect(host.linkPlayer('s1', 'somebody-0000000000000')).toMatchObject({ ok: false });
    expect((await host.addPlayer()).ok).toBe(false);
    expect((await host.reconnectSeat('s1')).ok).toBe(false);
    await host.start();
    expect((await host.reconnectSeat('s1')).ok).toBe(false);
  });

  it('lets no phone or person pass for the computer', async () => {
    const t = await newTable({ players: ['Bo'], playerIds: [PERSON, COMPUTER_PLAYERS.sharp] });
    expect(t.host.lobby.get()?.seats[1]?.playerId).toBeUndefined();
    expect(t.host.linkPlayer('s1', COMPUTER_PLAYERS.relaxed)).toMatchObject({ ok: false });
  });

  it('gives no session when the opponent cannot be loaded', async () => {
    const w = world();
    w.deps.loadBot = () => Promise.reject(new Error('offline'));
    const made = await HostSession.createComputerGame(w.deps, {
      hostName: 'Ana',
      level: 'sharp',
      botName: 'Sharp',
    });
    expect(made).toMatchObject({ ok: false, error: { reason: 'OPPONENT_UNAVAILABLE' } });
  });
});

describe('the computer in a running game', () => {
  /** Both pieces of the person, so that the computer is next. */
  const place = async (host: HostSession) => {
    for (let i = 0; i < 2; i += 1) await host.act(personMove(host));
  };

  it('waits for the piece to be seen before it moves, less at the fast pace', async () => {
    for (const [pace, ms] of [
      ['normal', 1000],
      ['fast', 500],
    ] as const) {
      const w = world();
      const host = await started(w, 'relaxed', pace);
      await place(host);
      expect(version(host)).toBe(2);
      w.clock.advance(ms - 1);
      expect(version(host)).toBe(2);
      w.clock.advance(1);
      expect(version(host)).toBe(3);
    }
  });

  it.each(['relaxed', 'sharp'] as const)(
    'plays a whole game to the end against %s',
    async (level) => {
      const w = world();
      const host = await started(w, level);
      await playUntil(w, host, (s) => s.winner !== null);
      await settle();
      expect(host.status.get()).toBe('ended');
      const record = host.summary.get()?.record;
      expect(record?.players.map((p) => p.playerId).sort()).toEqual(
        [COMPUTER_PLAYERS[level], PERSON].sort(),
      );
      const winner = stateOf(host).winner as SeatId;
      const seat = stateOf(host).seats[winner];
      expect(seat && totalVp(stateOf(host), seat)).toBeGreaterThanOrEqual(15);
      expect(await listSavedGames(w.storage.saves)).toEqual([]);
      const before = version(host);
      w.clock.advance(60_000);
      expect(version(host)).toBe(before);
    },
  );

  it('keeps the public totals, also after the game was opened again, and starts anew in a new game', async () => {
    const w = world();
    const host = await started(w);
    await playUntil(w, host, (s) => s.turn.turnNumber > 6);
    const before = host.stats.get();
    expect(before?.turns).toBe(7);
    expect(before?.rolls.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(6);
    const again = await reopen(w, host);
    expect(again.stats.get()).toEqual(before);
    const next = await started(w);
    expect(next.stats.get()).toMatchObject({ turns: 0, seats: { s0: { cards: 0 } } });
    // The old session keeps its own.
    expect(host.stats.get()).toEqual(before);
  });

  it('neither moves nor counts time while the app is hidden', async () => {
    const w = world();
    const host = await started(w);
    await place(host);
    w.clock.advance(400);
    host.setHidden(true);
    const played = inner(host).played();
    w.clock.advance(3_600_000);
    expect(version(host)).toBe(2);
    expect(inner(host).played()).toBe(played);
    host.setHidden(false);
    w.clock.advance(999);
    expect(version(host)).toBe(2);
    w.clock.advance(1);
    expect(version(host)).toBe(3);
    expect(inner(host).played()).toBe(played + 1000);
  });

  it('writes the time played when it is hidden', async () => {
    const w = world();
    const host = await started(w);
    w.clock.advance(5_000);
    host.setHidden(true);
    w.clock.advance(3_600_000);
    await settle();
    const [game] = await listSavedGames(w.storage.saves);
    const loaded = await loadSavedGame(w.storage.saves, game?.gameId ?? '');
    expect(loaded.ok && loaded.game.playedMs).toBe(5_000);
  });

  it('changes nothing for a game with people when the app is hidden', async () => {
    const t = await newTable({ players: ['Bo'], config: presetConfig('twoPlayer') });
    for (const c of t.clients) await c.setReady(true);
    t.network.flush();
    await t.host.setReady(true);
    await t.host.start();
    t.network.flush();
    const played = inner(t.host).played();
    t.host.setHidden(true);
    t.tick(60_000);
    expect(inner(t.host).played()).toBe(played + 60_000);
    // The turn timer goes on playing for whoever does nothing.
    expect(version(t.host)).toBeGreaterThan(0);
  });

  it('stops for good on leaving', async () => {
    const w = world();
    const host = await started(w);
    await place(host);
    await host.leave();
    w.clock.advance(60_000);
    expect(version(host)).toBe(2);
  });

  const broken: [string, BotModule['createBot']][] = [
    [
      'throws',
      () => ({
        notice: () => {
          throw new Error('no');
        },
        decide: () => {
          throw new Error('no');
        },
      }),
    ],
    ['says nothing', () => ({ notice: () => undefined, decide: () => null })],
    [
      'asks for what is refused',
      () => ({
        notice: () => undefined,
        decide: () => ({ type: 'BUILD_CITY', vertex: 'nowhere' }),
      }),
    ],
  ];

  it.each(broken)('goes on when the opponent %s', async (_, createBot) => {
    const w = world({ ...realBot, createBot });
    const host = await started(w);
    await playUntil(w, host, (s) => s.turn.turnNumber >= 8);
    expect(stateOf(host).seats.s1).toBeDefined();
    expect(
      Object.values(stateOf(host).pieces.buildings).filter((b) => b.seat === 's1'),
    ).toHaveLength(2);
  });

  it.each(broken)(
    'never chooses the cards of the person after a 7, when the opponent %s',
    async (_, createBot) => {
      for (const order of [
        ['s0', 's1'],
        ['s1', 's0'],
      ] as SeatId[][])
        for (const personFirst of [false, true]) {
          const w = world({ ...realBot, createBot });
          const host = await started(w);
          await playUntil(w, host, opened);
          let staged = giveHand(stateOf(host), 's0', { brick: 6, ore: 6 });
          staged = giveHand(staged, 's1', { wool: 6, grain: 6 });
          inner(host).engine = edit(staged, (d) => {
            d.seatOrder = order;
            d.turn.activeSeat = 's0';
            d.turn.phase = 'DISCARD';
            d.turn.resumePhase = 'MAIN';
            d.turn.diceRolled = true;
            d.turn.discardsOwed = { s0: 6, s1: 6 };
          });
          const hand = { ...stateOf(host).seats.s0?.hand };
          const discard = () => host.act({ type: 'DISCARD', cards: { brick: 3, ore: 3 } });
          if (personFirst) {
            expect(await discard()).toMatchObject({ ok: true });
            w.clock.advance(10_000);
          } else {
            // The computer's own wait is started by the person's next accepted action, or here by coming back.
            host.setHidden(true);
            host.setHidden(false);
            w.clock.advance(10_000);
            expect(stateOf(host).turn.discardsOwed).toEqual({ s0: 6 });
            expect(stateOf(host).seats.s0?.hand).toEqual(hand);
            expect(await discard()).toMatchObject({ ok: true });
          }
          expect(stateOf(host).seats.s0?.hand).toMatchObject({ brick: 3, ore: 3 });
          expect(stateOf(host).turn.phase).toBe('ROBBER_MOVE');
          expect(Object.values(stateOf(host).seats.s1?.hand ?? {}).reduce((a, b) => a + b)).toBe(6);
        }
    },
  );
});

describe('leaving and resuming a computer game', () => {
  const phases: [string, (s: GameState) => boolean, ((s: GameState) => GameState)?][] = [
    ['the opening, the person to move', (s) => s.stateVersion === 0],
    ['the opening, the computer to move', (s) => s.stateVersion === 2],
    ['before the roll', (s) => opened(s) && s.turn.phase === 'PRE_ROLL' && computerMoves(s)],
    ['the middle of a turn', (s) => s.turn.phase === 'MAIN' && computerMoves(s)],
    [
      'discarding',
      opened,
      (s) =>
        edit(giveHand(giveHand(s, 's0', { ore: 10 }), 's1', { wool: 10 }), (d) => {
          d.turn.phase = 'DISCARD';
          d.turn.resumePhase = 'MAIN';
          d.turn.diceRolled = true;
          d.turn.discardsOwed = { s0: 5, s1: 5 };
        }),
    ],
    [
      'the robber',
      (s) => opened(s) && s.turn.phase === 'PRE_ROLL' && computerMoves(s),
      (s) =>
        edit(s, (d) => {
          d.turn.phase = 'ROBBER_MOVE';
          d.turn.resumePhase = 'MAIN';
          d.turn.diceRolled = true;
        }),
    ],
  ];

  it.each(phases)('goes on at once in %s', async (_, until, stage) => {
    const w = world();
    const first = await started(w);
    await playUntil(w, first, until);
    if (stage !== undefined) {
      inner(first).engine = stage(stateOf(first));
      // Staged by hand, so the version is the same: the later time tells the slots apart.
      w.clock.advance(1);
    }
    const state = stateOf(first);
    const host = await reopen(w, first);
    expect(host.status.get()).toBe('playing');
    expect(host.pausedSeats.get()).toEqual([]);
    expect(host.lobby.get()?.seats[1]?.state).toBe('connected');
    expect(stateOf(host)).toEqual(state);
    const turn = state.turn.turnNumber;
    await playUntil(w, host, (s) => opened(s) && s.turn.turnNumber >= turn + 3);
  });

  /** An opponent that writes down everything it is shown. */
  function recorder() {
    const seen: { events: readonly BotEvent[]; view: BotView }[][] = [];
    const module: BotModule = {
      ...realBot,
      createBot: (level, seat, random) => {
        const bot = realBot.createBot(level, seat, random);
        const log: (typeof seen)[number] = [];
        seen.push(log);
        return {
          notice: (events, view) => {
            log.push(structuredClone({ events, view }));
            bot.notice(events, view);
          },
          decide: (view) => bot.decide(view),
        };
      },
    };
    return { module, seen };
  }

  it('shows the new opponent the whole game again, as its seat saw it, without the seed', async () => {
    const { module, seen } = recorder();
    const w = world(module);
    const first = await started(w, 'sharp');
    await playUntil(w, first, (s) => s.turn.turnNumber >= 6);
    const host = await reopen(w, first, module);
    const [live, again] = seen;
    expect(again).toEqual(live);
    expect(live?.[0]?.events).toEqual([{ type: 'GAME_STARTED', version: 0, order: ['s0', 's1'] }]);
    expect(live?.length).toBe(stateOf(host).stateVersion + 1);
    expect(JSON.stringify(live)).not.toContain(stateOf(host).seed);
  });

  it('starts without a memory when the save has no moves', async () => {
    const { module, seen } = recorder();
    const w = world(module);
    const first = await started(w);
    await playUntil(w, first, opened);
    await first.leave();
    await settle();
    const [game] = await listSavedGames(w.storage.saves);
    const loaded = await loadSavedGame(w.storage.saves, game?.gameId ?? '');
    if (!loaded.ok) throw new Error(loaded.reason);
    const without = { ...loaded.game };
    delete without.log;
    const host = HostSession.resume(w.deps, { game: without, slot: loaded.slot }, w.saves, {
      opponent: await opponentOf(w, module),
    });
    expect(seen[1]).toEqual([]);
    await playUntil(w, host, (s) => s.turn.turnNumber >= 3);
  });

  it('keeps the save and says so when the opponent cannot be loaded', async () => {
    const w = world();
    await (await started(w)).leave();
    await settle();
    const [game] = await listSavedGames(w.storage.saves);
    const gameId = game?.gameId ?? '';
    w.deps.loadBot = () => Promise.reject(new Error('gone'));
    useSessionStore.setState({ deps: w.deps, storage: w.storage, session: null });
    expect(await useResumeStore.getState().resume(gameId)).toEqual({
      ok: false,
      reason: 'opponent',
    });
    expect(useSessionStore.getState().session).toBeNull();
    expect(await listSavedGames(w.storage.saves)).toHaveLength(1);
    w.deps.loadBot = () => Promise.resolve(realBot);
    expect(await useResumeStore.getState().resume(gameId)).toEqual({ ok: true });
    expect(useSessionStore.getState().session?.status.get()).toBe('playing');
    // Nobody is to be called back.
    expect(useResumeStore.getState().takeCallBack()).toBe(false);
    await useSessionStore.getState().session?.leave();
    useSessionStore.setState({ deps: null, storage: null, session: null });
  });

  it('is started at once from the store', async () => {
    const w = world();
    useSessionStore.setState({ deps: w.deps, storage: w.storage, session: null });
    const r = await useSessionStore.getState().playComputer('sharp', 'Ana', 'Sharp');
    expect(r).toEqual({ ok: true });
    const session = useSessionStore.getState().session;
    expect(session?.status.get()).toBe('playing');
    await session?.leave();
    useSessionStore.setState({ deps: null, storage: null, session: null });
  });
});

/** A two-player save in the first form of the format, written out by hand: no computer seat and no moves. */
function oldSave(n: number): SavedGame {
  const gameId = `old-game-${String(n).padStart(14, '0')}`;
  const state = createGame(presetConfig('twoPlayer'), `old-seed-${String(n)}`, players(2));
  const seat = { state: 'connected', ready: true } as const;
  return {
    formatVersion: 1,
    rulesVersion: RULES_VERSION,
    appVersion: '0.0.0',
    gameId,
    lobby: {
      schema: 1,
      sessionId: 'o'.repeat(22),
      status: 'started',
      config: state.config,
      configVersion: 0,
      seats: [
        { ...seat, seat: 's0', name: 'Ana', colour: 'c1', isHost: true },
        { ...seat, seat: 's1', name: 'Bo', colour: 'c2', isHost: false },
      ],
      hostSeat: 's0',
      pairing: { open: false },
    },
    tokens: { s1: 't'.repeat(22) },
    state,
    stats: startStats(state),
    playedMs: 0,
    turnLeftMs: null,
  };
}

describe('saved games', () => {
  it('still opens an older save of two people, paused until the other is back', async () => {
    const w = world();
    await w.storage.saves.put(packSave(oldSave(1), 'A', 1));
    const loaded = await loadSavedGame(w.storage.saves, oldSave(1).gameId);
    if (!loaded.ok) throw new Error(loaded.reason);
    const resumed = HostSession.resume(w.deps, loaded, w.saves);
    expect(resumed.status.get()).toBe('paused');
    expect(resumed.pausedSeats.get()).toEqual(['s1']);
    await resumed.leave();
  });

  it('keeps two games against the computer and five with people, counted apart', async () => {
    const w = world();
    const withPeople: StoredSave[] = Array.from({ length: MAX_UNFINISHED }, (_, i) =>
      packSave(oldSave(i), 'A', i + 1),
    );
    await w.storage.saves.put(...withPeople);
    const computer = async () =>
      (await listSavedGames(w.storage.saves)).filter((g) => !g.gameId.startsWith('old-'));
    for (let i = 0; i < 4; i += 1) {
      w.clock.advance(1_000);
      await (await started(w)).leave();
      await settle();
    }
    expect(await computer()).toHaveLength(2);
    expect(await listSavedGames(w.storage.saves)).toHaveLength(MAX_UNFINISHED + 2);
  });
});

describe('the colour and the change of the opponent', () => {
  const its = (host: HostSession) => host.lobby.get()?.seats[1];

  it('gives each its own colour, and changes name, id and colour together', async () => {
    const host = await lobbyOf(world(), 'relaxed');
    expect(its(host)?.paint).toBe(COMPUTER_PAINT.relaxed);
    const token = its(host)?.colour;
    expect(host.setOpponent('sharp', 'Sharp')).toEqual({ ok: true });
    expect(its(host)).toMatchObject({
      name: 'Sharp',
      playerId: COMPUTER_PLAYERS.sharp,
      paint: COMPUTER_PAINT.sharp,
      colour: token,
      isBot: true,
      ready: true,
    });
    expect(await host.start()).toEqual({ ok: true });
    expect(host.game.get()?.seats.s1?.name).toBe('Sharp');
    // Not in a running game.
    expect(host.setOpponent('relaxed', 'Relaxed')).toMatchObject({ ok: false });
  });

  it('refuses a name or a colour given to the computer by hand', async () => {
    const host = await lobbyOf(world());
    const before = its(host);
    for (const patch of [{ name: 'Bo' }, { paint: '#ff9600' }])
      expect(await host.setSeatProfile('s1', patch)).toMatchObject({
        ok: false,
        error: { reason: 'CANNOT_TARGET_BOT' },
      });
    expect(its(host)).toEqual(before);
  });

  it('gives way to the colour of the person, also when the opponent is changed', async () => {
    const host = await lobbyOf(world());
    expect(await host.setProfile({ paint: COMPUTER_PAINT.sharp })).toEqual({ ok: true });
    expect(host.setOpponent('sharp', 'Sharp')).toEqual({ ok: true });
    const paint = its(host)?.paint ?? '';
    expect(paint).not.toBe(COMPUTER_PAINT.sharp);
    expect(isPaintFree(paint, [COMPUTER_PAINT.sharp])).toBe(true);
  });

  it('has colours that the four ready ones accept', () => {
    for (const paint of Object.values(COMPUTER_PAINT))
      expect(isPaintFree(paint, Object.values(CLASSIC_PAINT))).toBe(true);
  });
});

describe('ending a wait of the computer', () => {
  const place = async (host: HostSession) => {
    for (let i = 0; i < 2; i += 1) await host.act(personMove(host));
  };

  it('moves at once when the computer is waited for, and only then', async () => {
    const w = world();
    const host = await started(w);
    // The person's turn: nothing is waited for.
    expect(host.skipWait()).toBe(false);
    await host.act(personMove(host));
    expect(host.skipWait()).toBe(false);
    expect(version(host)).toBe(1);
    await host.act(personMove(host));
    expect(host.skipWait()).toBe(true);
    expect(version(host)).toBe(3);
  });

  it('does not end a wait in the turn of the person, nor while the app is hidden', async () => {
    const w = world();
    const host = await started(w);
    await place(host);
    host.setHidden(true);
    expect(host.skipWait()).toBe(false);
    host.setHidden(false);
    await playUntil(w, host, (s) => opened(s) && s.turn.activeSeat === 's0');
    const before = version(host);
    expect(host.skipWait()).toBe(false);
    expect(version(host)).toBe(before);
  });

  it('changes a running wait with the pace', async () => {
    const w = world();
    const host = await started(w);
    await place(host);
    w.clock.advance(100);
    host.setPace('fast');
    w.clock.advance(399);
    expect(version(host)).toBe(2);
    w.clock.advance(1);
    expect(version(host)).toBe(3);
  });

  it('takes the fast waits with reduced motion', async () => {
    const w = world();
    w.deps.calm = () => true;
    const host = await started(w, 'relaxed', 'normal');
    await place(host);
    w.clock.advance(499);
    expect(version(host)).toBe(2);
    w.clock.advance(1);
    expect(version(host)).toBe(3);
  });
});

describe('opening computer games from the store', () => {
  const reset = () => {
    useSessionStore.setState({ deps: null, storage: null, session: null });
  };

  it('starts one game for two taps', async () => {
    const w = world();
    useSessionStore.setState({ deps: w.deps, storage: w.storage, session: null });
    const { playComputer } = useSessionStore.getState();
    const both = await Promise.all([
      playComputer('relaxed', 'Ana', 'Relaxed'),
      playComputer('relaxed', 'Ana', 'Relaxed'),
    ]);
    expect(both).toEqual([{ ok: true }, { ok: true }]);
    await useSessionStore.getState().session?.leave();
    await settle();
    expect(await listSavedGames(w.storage.saves)).toHaveLength(1);
    reset();
  });

  it('opens nothing when it is not wanted any more, and only the lobby when asked', async () => {
    const w = world();
    useSessionStore.setState({ deps: w.deps, storage: w.storage, session: null });
    await useSessionStore.getState().playComputer('sharp', 'Ana', 'Sharp', { wanted: () => false });
    expect(useSessionStore.getState().session).toBeNull();
    await useSessionStore.getState().playComputer('sharp', 'Ana', 'Sharp', { lobby: true });
    expect(useSessionStore.getState().session?.status.get()).toBe('lobby');
    await useSessionStore.getState().session?.leave();
    reset();
  });

  it('plays again with the same opponent, rules and seats', async () => {
    const w = world();
    useSessionStore.setState({ deps: w.deps, storage: w.storage, session: null });
    await useSessionStore.getState().playComputer('sharp', 'Ana', 'Sharp', { lobby: true });
    const first = useSessionStore.getState().session as HostSession;
    await first.updateConfig({ victoryTarget: 8 });
    await first.setProfile({ paint: '#ff9600' });
    await first.start();
    expect(await useSessionStore.getState().playAgain()).toEqual({ ok: true });
    const next = useSessionStore.getState().session as HostSession;
    expect(next).not.toBe(first);
    expect(first.status.get()).toBe('closed');
    expect(next.status.get()).toBe('playing');
    expect(next.lobby.get()?.config).toEqual(first.lobby.get()?.config);
    const seats = (s: HostSession) =>
      s.lobby.get()?.seats.map(({ seat, name, paint, playerId }) => [seat, name, paint, playerId]);
    expect(seats(next)).toEqual(seats(first));
    // A new game, not the old one once more.
    expect(stateOf(next).seed).not.toBe(stateOf(first).seed);
    await next.leave();
    reset();
  });

  it('says which player of an unfinished game is the computer', async () => {
    const w = world();
    await (await started(w, 'sharp')).leave();
    await settle();
    const [game] = await listSavedGames(w.storage.saves);
    expect(game?.players.map((p) => p.computer)).toEqual([undefined, 'sharp']);
  });
});
