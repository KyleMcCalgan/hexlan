import { beforeEach, describe, expect, it } from 'vitest';
import { presetConfig } from '../../src/engine';
import { memoryStorage, type AppStorage, type RejoinEntry } from '../../src/persistence';
import { ClientSession, type HostSession } from '../../src/session';
import { useResumeStore, useSessionStore } from '../../src/stores';
import { REJOIN_MAX_AGE_MS } from '../../src/stores/rejoin';
import { newTable, type Table } from '../kit/session-kit';
import { parsers } from '../kit/storage-kit';

/** Going on with a game after the app was closed, on both phones, through the stores (D-082). */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const session = () => useSessionStore.getState();
const resume = () => useResumeStore.getState();

/** The app opens: nothing is left but the storage. */
async function openApp(t: Table, storage: AppStorage): Promise<void> {
  useSessionStore.setState({ deps: t.deps, session: null, storage: null, rejoin: null });
  session().setStorage(storage);
  await settle();
}

async function pair(t: Table, host: HostSession, seat: 's1' | null, asRejoin: boolean) {
  const offer = seat === null ? await host.addPlayer() : await host.reconnectSeat(seat);
  if (!offer.ok) throw new Error('no offer');
  expect(await session().join(offer.handle.offerText, 'Bo', { rejoin: asRejoin })).toEqual({
    ok: true,
  });
  const client = session().session;
  if (client?.role !== 'client') throw new Error('not a client');
  await offer.handle.submitAnswer(client.answerText);
  t.network.flush();
  return client;
}

const start = async (t: Table, host: HostSession, client: ClientSession) => {
  await client.setReady(true);
  t.network.flush();
  await host.setReady(true);
  expect(await host.start()).toEqual({ ok: true });
  t.network.flush();
};

beforeEach(() => {
  useResumeStore.setState({ unfinished: [], callBack: false });
  useSessionStore.setState({ session: null, storage: null, rejoin: null, rejoining: false });
});

describe('the host', () => {
  it('finds the game after closing the app, resumes it once, and can throw it away', async () => {
    const t = await newTable();
    const storage = memoryStorage(parsers);
    await openApp(t, storage);
    expect(session().createHost('Ana').ok).toBe(true);
    const host = session().session;
    if (host?.role !== 'host') throw new Error('no host');
    await host.updateConfig({ playerCount: 2 });
    const offer = await host.addPlayer();
    if (!offer.ok) throw new Error('no offer');
    const bo = await ClientSession.join(t.deps, { offerText: offer.handle.offerText, name: 'Bo' });
    if (!bo.ok) throw new Error('no join');
    await offer.handle.submitAnswer(bo.session.answerText);
    t.network.flush();
    await start(t, host, bo.session);
    t.tick(500);
    await settle();

    await openApp(t, storage);
    expect(resume().unfinished).toMatchObject([
      { problem: null, players: [{ name: 'Ana' }, { name: 'Bo' }] },
    ]);
    const gameId = resume().unfinished[0]?.gameId ?? '';
    expect(await resume().resume(gameId)).toEqual({ ok: true });
    expect(session().session?.status.get()).toBe('paused');
    expect([resume().takeCallBack(), resume().takeCallBack()]).toEqual([true, false]);

    session().discard();
    await session().leaving;
    await settle();
    expect(resume().unfinished).toHaveLength(1);
    const undo = await resume().throwAway(gameId);
    expect(resume().unfinished).toEqual([]);
    expect(await resume().resume(gameId)).toEqual({ ok: false, reason: 'missing' });
    await undo();
    expect(resume().unfinished.map((g) => g.gameId)).toEqual([gameId]);
  });
});

describe('a player', () => {
  it('keeps the seat over a closed app and over the host closing the game', async () => {
    const t = await newTable({ config: presetConfig('standard', 2) });
    const storage = memoryStorage(parsers);
    await openApp(t, storage);
    const first = await pair(t, t.host, null, false);
    await start(t, t.host, first);
    await openApp(t, storage);
    expect(session().rejoin).toMatchObject({ seat: 's1', hostName: 'Host' });

    // The host has noticed that the phone is gone.
    (first as unknown as { link: { close(): void } }).link.close();
    t.network.flush();
    expect(t.host.status.get()).toBe('paused');
    const back = await pair(t, t.host, 's1', true);
    expect(back.status.get()).toBe('playing');
    void t.host.leave();
    t.network.flush();
    expect(back.closeReason.get()).toEqual({ kind: 'host_closed' });
    await openApp(t, storage);
    expect(session().rejoin).toMatchObject({ seat: 's1', hostName: 'Host' });

    const undo = await resume().throwAwaySeat();
    expect(session().rejoin).toBeNull();
    expect(await storage.rejoin.all()).toEqual([]);
    await undo();
    expect(session().rejoin?.seat).toBe('s1');
  });

  it('joins an open lobby as a new player even from the Rejoin button', async () => {
    const t = await newTable({ config: presetConfig('standard', 2) });
    const storage = memoryStorage(parsers);
    await openApp(t, storage);
    await session().keepSeat(seat('x', t.deps.wallClock()));
    const client = await pair(t, t.host, null, true);
    expect(client.status.get()).toBe('lobby');
  });

  it('offers the seat played last, and forgets those that are too old', async () => {
    const t = await newTable();
    const now = t.deps.wallClock();
    const storage = memoryStorage(parsers);
    await storage.rejoin.put(
      seat('a', now - 5),
      seat('b', now - 1),
      seat('c', now - REJOIN_MAX_AGE_MS - 1),
    );
    await openApp(t, storage);
    expect(session().rejoin?.sessionId).toBe('b'.repeat(22));
    expect(await storage.rejoin.all()).toHaveLength(2);
    await session().forgetSeat('b'.repeat(22));
    expect(session().rejoin?.sessionId).toBe('a'.repeat(22));
  });
});

const seat = (id: string, savedAt: number): RejoinEntry => ({
  sessionId: id.repeat(22),
  seat: 's1',
  seatToken: 't'.repeat(22),
  hostName: 'Ana',
  savedAt,
});
