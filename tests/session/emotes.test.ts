import { describe, expect, it } from 'vitest';
import { presetConfig, type SeatId } from '../../src/engine';
import {
  EMOTE_GAP_MS,
  EMOTE_GAP_SLACK_MS,
  EMOTE_IDS,
  PROTOCOL_VERSION,
  decode,
  type Emote,
  type MessageBody,
} from '../../src/protocol';
import {
  createLocalTable,
  type ClientSession,
  type GameSession,
  type SessionStatus,
} from '../../src/session';
import { SessionClock, makeDepsFactory } from '../kit/session-kit';

/** Emotes (D-117) between the phones, through the real sessions over the in-memory network. */
const GOAT: Emote = { kind: 'emote', id: 'goat' };
const CRAB: Emote = { kind: 'emote', id: 'crab' };
const BADGE: Emote = { kind: 'badge', badge: { id: 'long-way-home', grade: 3, count: 2 } };

async function table(begin = true) {
  const clock = new SessionClock();
  const t = await createLocalTable({
    players: ['Bo', 'Cy'],
    config: { ...presetConfig('standard', 3), seatOrderMode: 'lobby', turnTimer: false },
    makeDeps: makeDepsFactory(clock),
  });
  const [bo, cy] = t.clients;
  if (bo === undefined || cy === undefined) throw new Error('no clients');
  const tick = (ms: number) => {
    for (let at = 0; at < ms; at += 100)
      clock.advance(100, () => {
        t.network.flush();
      });
    t.network.flush();
  };
  if (begin) {
    for (const c of t.clients) await c.setReady(true);
    t.network.flush();
    await t.host.setReady(true);
    expect(await t.host.start()).toEqual({ ok: true });
    tick(1_000);
    expect(bo.status.get()).toBe('playing');
  }
  return {
    host: t.host,
    bo,
    cy,
    tick,
    flush: () => {
      t.network.flush();
    },
  };
}

/** Every emote a session has told its screen about. */
function shown(session: GameSession): { seat: SeatId; emote: Emote }[] {
  const got: { seat: SeatId; emote: Emote }[] = [];
  session.emoteNews.subscribe(() => {
    const news = session.emoteNews.get();
    if (news !== null) got.push(news);
  });
  return got;
}

/** As a changed app would send it: past every check on the player's own phone. */
const force = (client: ClientSession, emote: unknown) =>
  (client as unknown as { sendBody(b: MessageBody): boolean }).sendBody({
    t: 'EMOTE',
    d: { emote },
  } as MessageBody);
const setStatus = (session: GameSession, status: SessionStatus) => {
  (session.status as unknown as { set(s: SessionStatus): void }).set(status);
};

describe('an emote', () => {
  it('reaches everybody but the player it is from, whoever that is', async () => {
    const { host, bo, cy, flush } = await table();
    const [atHost, atBo, atCy] = [shown(host), shown(bo), shown(cy)];
    expect(bo.sendEmote(GOAT)).toBe(true);
    flush();
    expect(host.sendEmote(BADGE)).toBe(true);
    flush();
    expect(atHost).toEqual([{ seat: 's1', emote: GOAT }]);
    expect(atBo).toEqual([{ seat: 's0', emote: BADGE }]);
    expect(atCy).toEqual([
      { seat: 's1', emote: GOAT },
      { seat: 's0', emote: BADGE },
    ]);
  });

  it('is told again when a player shows the same one twice', async () => {
    const { host, bo, tick, flush } = await table();
    const atHost = shown(host);
    bo.sendEmote(GOAT);
    flush();
    tick(EMOTE_GAP_MS);
    bo.sendEmote(GOAT);
    flush();
    expect(atHost).toHaveLength(2);
  });

  it('is held back on the own phone until the time is up, for the host as for the others', async () => {
    const { host, bo, tick } = await table();
    for (const s of [host, bo]) {
      expect(s.sendEmote(GOAT)).toBe(true);
      expect(s.sendEmote(CRAB)).toBe(false);
    }
    tick(EMOTE_GAP_MS - 200);
    for (const s of [host, bo]) expect(s.sendEmote(CRAB)).toBe(false);
    tick(200);
    for (const s of [host, bo]) expect(s.sendEmote(CRAB)).toBe(true);
  });

  it('is dropped by the host when a changed app sends too many, for each player apart', async () => {
    const { host, bo, cy, tick, flush } = await table();
    const [atHost, atCy] = [shown(host), shown(cy)];
    for (let i = 0; i < 5; i += 1) force(bo, GOAT);
    flush();
    expect(atHost).toHaveLength(1);
    cy.sendEmote(CRAB);
    flush();
    expect(atHost).toHaveLength(2);
    // A little early is fine: the way there does not always take equally long.
    tick(EMOTE_GAP_MS - EMOTE_GAP_SLACK_MS);
    force(bo, CRAB);
    flush();
    expect(atHost).toHaveLength(3);
    expect(atCy.map((n) => n.seat)).toEqual(['s1', 's1']);
  });

  it('goes nowhere in the lobby', async () => {
    const { host, bo, cy, flush } = await table(false);
    const [atHost, atCy] = [shown(host), shown(cy)];
    expect(bo.sendEmote(GOAT)).toBe(false);
    expect(host.sendEmote(GOAT)).toBe(false);
    force(bo, GOAT);
    flush();
    expect(atHost).toEqual([]);
    expect(atCy).toEqual([]);
  });

  it('goes nowhere while the game is paused, and works again after the end', async () => {
    const { host, bo, cy, tick, flush } = await table();
    const [atHost, atCy] = [shown(host), shown(cy)];
    for (const s of [host, bo, cy]) setStatus(s, 'paused');
    expect(bo.sendEmote(GOAT)).toBe(false);
    expect(host.sendEmote(GOAT)).toBe(false);
    force(bo, GOAT);
    flush();
    expect(atHost).toEqual([]);
    for (const s of [host, bo, cy]) setStatus(s, 'ended');
    tick(100);
    expect(bo.sendEmote(CRAB)).toBe(true);
    flush();
    expect(atHost).toEqual([{ seat: 's1', emote: CRAB }]);
    expect(atCy).toEqual(atHost);
  });

  it('leaves the game as it was', async () => {
    const { host, bo, cy, flush } = await table();
    const look = () =>
      [host, bo, cy].map((s) => [s.game.get()?.stateVersion, s.events.get().length, s.stats.get()]);
    const before = look();
    bo.sendEmote(GOAT);
    host.sendEmote(BADGE);
    flush();
    expect(look()).toEqual(before);
  });
});

describe('the message', () => {
  const read = (emote: unknown) =>
    decode(JSON.stringify({ v: PROTOCOL_VERSION, n: 1, t: 'EMOTE', d: { emote } }), 'client').ok;

  it('takes our own emotes and a badge, and nothing else', () => {
    for (const id of EMOTE_IDS) expect(read({ kind: 'emote', id })).toBe(true);
    expect(read(BADGE)).toBe(true);
    expect(read({ kind: 'emote', id: 'rude' })).toBe(false);
    expect(read({ kind: 'emote', id: 'goat', text: 'hello' })).toBe(false);
    expect(read({ kind: 'text', text: 'hello' })).toBe(false);
    expect(read({ kind: 'badge', badge: { id: '<b>', grade: 1, count: 1 } })).toBe(false);
    expect(read({ kind: 'badge', badge: { id: 'dawn', grade: 5, count: 1 } })).toBe(false);
    expect(read(undefined)).toBe(false);
  });

  it('cannot name the sender, and a player cannot send the news of the host', () => {
    const raw = (t: string, d: unknown) =>
      decode(JSON.stringify({ v: PROTOCOL_VERSION, n: 1, t, d }), 'client').ok;
    expect(raw('EMOTE', { emote: GOAT, seat: 's2' })).toBe(false);
    expect(raw('EMOTE_NEWS', { seat: 's2', emote: GOAT })).toBe(false);
  });
});
