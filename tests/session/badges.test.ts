import { describe, expect, it } from 'vitest';
import {
  badgeNotesSchema,
  gameRecordSchema,
  presetConfig,
  type BadgeLog,
  type GameState,
  type SeatId,
} from '../../src/engine';
import { Rng, seedToState } from '../../src/engine/rng';
import { boost, randomMove } from '../../src/engine/testing/bot';
import { memoryStorage } from '../../src/persistence';
import { PROTOCOL_VERSION, decode, type MessageBody, type ShownBadge } from '../../src/protocol';
import {
  ClientSession,
  HostSession,
  createLocalTable,
  type GameSession,
  type SessionDeps,
} from '../../src/session';
import {
  SAVE_FORMAT_VERSION,
  listSavedGames,
  loadSavedGame,
  packSave,
  unpackSave,
} from '../../src/session/saved-game';
import { SessionClock, makeDepsFactory, newTable } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/** Badges (D-111) between the phones, through the real sessions over the in-memory network. */
const ROAD: ShownBadge = { id: 'long-way-home', grade: 4, count: 1 };
const SEVEN: ShownBadge = { id: 'lucky-seven', grade: 2, count: 3 };
interface Inner {
  engine: GameState;
  badgeLog: BadgeLog | null;
}
const inner = (host: HostSession) => host as unknown as Inner;

async function started(turnTimer = false) {
  const storage = memoryStorage(parsers);
  const clock = new SessionClock();
  let deps: SessionDeps | undefined;
  const t = await createLocalTable({
    players: ['Bo', 'Cy'],
    config: {
      ...presetConfig('standard', 3),
      seatOrderMode: 'lobby',
      victoryTarget: 4,
      turnTimer,
    },
    saves: () => storage.saves,
    makeDeps: (hub) => (deps = makeDepsFactory(clock)(hub)),
  });
  if (deps === undefined) throw new Error('no deps');
  for (const c of t.clients) await c.setReady(true);
  t.network.flush();
  await t.host.setReady(true);
  expect(await t.host.start()).toEqual({ ok: true });
  t.network.flush();
  const tick = (ms: number) => {
    for (let at = 0; at < ms; at += 100)
      clock.advance(100, () => {
        t.network.flush();
      });
    t.network.flush();
  };
  return { ...t, deps, storage, tick };
}
type Started = Awaited<ReturnType<typeof started>>;

async function playToTheEnd(t: Started, seed = 'badges'): Promise<void> {
  const rng = new Rng(seedToState(seed));
  for (let i = 0; i < 8_000 && t.host.status.get() !== 'ended'; i += 1) {
    if (inner(t.host).engine.turn.phase === 'PRE_ROLL')
      inner(t.host).engine = boost(inner(t.host).engine, rng);
    const move = randomMove(inner(t.host).engine, rng);
    const who: GameSession | undefined =
      move.seat === 's0' ? t.host : t.clients.find((c) => c.mySeat.get() === move.seat);
    const answer = who?.act(move.action);
    t.tick(100);
    await answer;
  }
  expect(t.host.status.get()).toBe('ended');
}

function listen(client: ClientSession): MessageBody[] {
  const got: MessageBody[] = [];
  const { link } = client as unknown as { link: { onMessage(cb: (t: string) => void): void } };
  link.onMessage((text) => {
    const m = decode(text, 'host');
    if (m.ok) got.push(m.value);
  });
  return got;
}

describe('badges in the lobby', () => {
  const shownBy = (s: GameSession, seat: SeatId) =>
    s.lobby.get()?.seats.find((x) => x.seat === seat)?.badges;

  it('are brought along by the host and by whoever joins, and everybody sees them', async () => {
    const t = await newTable();
    const made = HostSession.create(t.deps, { hostName: 'Ann', badges: [ROAD] });
    if (!made.ok) throw new Error('no host');
    expect(shownBy(made.session, 's0')).toEqual([ROAD]);
    const pairing = await made.session.addPlayer();
    if (!pairing.ok) throw new Error('no code');
    const joined = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Bo',
      badges: [SEVEN, ROAD],
    });
    if (!joined.ok) throw new Error('no answer');
    await pairing.handle.submitAnswer(joined.session.answerText);
    t.network.flush();
    for (const s of [made.session, joined.session]) {
      expect(shownBy(s, 's0')).toEqual([ROAD]);
      expect(shownBy(s, 's1')).toEqual([SEVEN, ROAD]);
    }
  });

  it('change with setProfile, keep the name, and only the player can change them', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'] });
    await t.clients[0]?.setProfile({ badges: [SEVEN] });
    t.network.flush();
    await t.host.setProfile({ badges: [ROAD] });
    t.network.flush();
    for (const s of [t.host, ...t.clients]) {
      expect(shownBy(s, 's1')).toEqual([SEVEN]);
      expect(shownBy(s, 's0')).toEqual([ROAD]);
    }
    const name = t.host.lobby.get()?.seats[1]?.name;
    expect((await t.host.setSeatProfile('s1', { badges: [ROAD] })).ok).toBe(false);
    expect(t.host.lobby.get()?.seats[1]).toMatchObject({ name, badges: [SEVEN] });
    await t.clients[0]?.setProfile({ badges: [] });
    t.network.flush();
    expect(shownBy(t.host, 's1')).toEqual([]);
  });

  it('leave with the player who had them', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'] });
    await t.clients[0]?.setProfile({ badges: [SEVEN] });
    t.network.flush();
    await t.clients[0]?.leave();
    t.network.flush();
    expect(shownBy(t.host, 's1')).toBeUndefined();
  });

  it('are refused in any other form', () => {
    const read = (badges: unknown) =>
      decode(
        JSON.stringify({ v: PROTOCOL_VERSION, n: 1, t: 'SET_PROFILE', d: { badges } }),
        'client',
      ).ok;
    expect(read([SEVEN])).toBe(true);
    expect(read([{ id: 'one-from-the-future', grade: 1, count: 1 }])).toBe(true);
    expect(read([SEVEN, SEVEN, SEVEN, SEVEN])).toBe(false);
    expect(read([{ ...SEVEN, grade: 5 }])).toBe(false);
    expect(read([{ ...SEVEN, count: 0 }])).toBe(false);
    expect(read([{ ...SEVEN, id: '<b>' }])).toBe(false);
    expect(read([{ ...SEVEN, more: 1 }])).toBe(false);
  });
});

describe('badges after the end', () => {
  it('puts what they need into the record that every phone gets', async () => {
    const t = await started();
    await playToTheEnd(t);
    const record = t.host.summary.get()?.record;
    expect(gameRecordSchema.safeParse(record).success).toBe(true);
    const notes = badgeNotesSchema.parse(record?.badges);
    expect(notes).toMatchObject({ host: 's0', ownMap: false, timed: false });
    expect(Object.keys(notes.seats)).toEqual(['s0', 's1', 's2']);
    for (const c of t.clients) expect(c.summary.get()?.record).toEqual(record);
  });

  it('tells everybody but the player about a badge, once and only then', async () => {
    const t = await started();
    const [bo, cy] = t.clients;
    if (bo === undefined || cy === undefined) throw new Error('no clients');
    const heard = listen(cy);
    bo.tellBadge(ROAD);
    t.host.tellBadge(ROAD);
    // Not even a changed app gets it through before the end.
    (bo as unknown as { sendBody(b: MessageBody): boolean }).sendBody({
      t: 'BADGE_EARNED',
      d: { badge: ROAD },
    });
    t.network.flush();
    expect(heard.some((m) => m.t === 'BADGE_NEWS')).toBe(false);

    await playToTheEnd(t);
    bo.tellBadge(ROAD);
    t.network.flush();
    const news = { seat: 's1', badge: ROAD };
    expect(t.host.badgeNews.get()).toEqual(news);
    expect(cy.badgeNews.get()).toEqual(news);
    expect(bo.badgeNews.get()).toBeNull();

    bo.tellBadge(SEVEN);
    t.host.tellBadge(SEVEN);
    t.network.flush();
    expect(t.host.badgeNews.get()).toEqual(news);
    for (const c of t.clients) expect(c.badgeNews.get()).toEqual({ seat: 's0', badge: SEVEN });
  });
});

describe('what the badges need, while the game runs', () => {
  it('counts a player whose time runs out once for each time', async () => {
    const t = await started(true);
    // Nobody touches a phone: the opening has six turns of one minute, two for each.
    t.tick(6 * 60_000);
    const log = inner(t.host).badgeLog;
    expect(log?.seats.s0?.timeouts).toBe(2);
    expect(log?.seats.s1?.timeouts).toBe(2);
    expect(log?.seats.s2?.timeouts).toBe(2);
  });

  it('is saved with the game and goes on after a resume', async () => {
    const t = await started(true);
    t.tick(7 * 60_000);
    await t.host.leave();
    const before = inner(t.host).badgeLog;
    const [info] = await listSavedGames(t.storage.saves);
    if (info === undefined) throw new Error('nothing saved');
    const saved = await loadSavedGame(t.storage.saves, info.gameId);
    if (!saved.ok) throw new Error('not readable');
    expect(saved.game.formatVersion).toBe(SAVE_FORMAT_VERSION);
    const host = HostSession.resume(t.deps, saved);
    expect(inner(host).badgeLog).toEqual(before);
  });

  it('opens a game that was saved before there were badges, which then counts for none', async () => {
    const t = await started();
    t.tick(5_000);
    await t.host.saveNow();
    const [info] = await listSavedGames(t.storage.saves);
    if (info === undefined) throw new Error('nothing saved');
    const saved = await loadSavedGame(t.storage.saves, info.gameId);
    if (!saved.ok) throw new Error('not readable');
    const old = { ...saved.game, formatVersion: 2 as const };
    delete old.badges;
    const read = unpackSave(packSave(old, 'A', 1));
    if (!read.ok) throw new Error(read.reason);
    expect(inner(HostSession.resume(t.deps, { game: read.game, slot: 'A' })).badgeLog).toBeNull();
    // One that is broken costs the badges, not the game.
    const broken = { ...saved.game, badges: { seats: 1 } } as unknown as typeof saved.game;
    const still = unpackSave(packSave(broken, 'A', 1));
    expect(still.ok && still.game.badges === undefined).toBe(true);
  });
});
