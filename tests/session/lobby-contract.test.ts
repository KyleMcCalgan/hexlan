import { describe, expect, it } from 'vitest';
import { presetConfig, seasConfig } from '../../src/engine';
import { CLASSIC_PAINT, type GameSession } from '../../src/session';
import { newTable, type Table } from '../kit/session-kit';

/**
 * The session contract: what the UI may rely on, whichever side it runs on. Each case drives one
 * `GameSession` and checks both devices through the in-memory network (S1-M3).
 */
const sides = [
  { name: 'the host seat', pick: (t: Table): GameSession => t.host },
  { name: 'a client seat', pick: (t: Table): GameSession => t.clients[0] as GameSession },
] as const;

describe('lobby contract for both session roles', () => {
  it.each(sides)(
    '$name starts in the lobby with a seat and a lobby both devices agree on',
    async ({ pick }) => {
      const t = await newTable({ players: ['Bo'], config: presetConfig('standard', 3) });
      const s = pick(t);
      expect(s.status.get()).toBe('lobby');
      expect(s.mySeat.get()).toBe(s.role === 'host' ? 's0' : 's1');
      expect(s.connection.get()).toBe('ok');
      expect(s.closeReason.get()).toBeNull();
      expect(t.host.lobby.get()).toEqual(t.clients[0]?.lobby.get());
      expect(s.lobby.get()?.seats.map((x) => x.name)).toEqual(['Host', 'Bo', '']);
    },
  );

  it.each(sides)(
    '$name can change its own name and colour, and the other device sees it',
    async ({ pick }) => {
      const t = await newTable({ players: ['Bo'] });
      const s = pick(t);
      expect(await s.setProfile({ name: 'Renamed', paint: '#20a060' })).toEqual({ ok: true });
      t.network.flush();
      const seat = s.mySeat.get();
      for (const view of [t.host.lobby.get(), t.clients[0]?.lobby.get()]) {
        expect(view?.seats.find((x) => x.seat === seat)).toMatchObject({
          name: 'Renamed',
          paint: '#20a060',
        });
      }
    },
  );

  it.each(sides)('$name gets COLOUR_TAKEN when it asks for a colour in use', async ({ pick }) => {
    const t = await newTable({ players: ['Bo'] });
    const s = pick(t);
    const taken = s.role === 'host' ? CLASSIC_PAINT.c2 : CLASSIC_PAINT.c1;
    const r = await s.setProfile({ paint: taken });
    t.network.flush();
    expect(s.lastRejection.get()).toBe('COLOUR_TAKEN');
    if (s.role === 'host') expect(r.ok).toBe(false);
    s.clearRejection();
    expect(s.lastRejection.get()).toBeNull();
  });

  it.each(sides)('$name gets BAD_NAME for an empty name, and nothing changes', async ({ pick }) => {
    const t = await newTable({ players: ['Bo'] });
    const s = pick(t);
    const before = JSON.stringify(t.host.lobby.get());
    await s.setProfile({ name: '   ' });
    t.network.flush();
    expect(s.lastRejection.get()).toBe('BAD_NAME');
    expect(JSON.stringify(t.host.lobby.get())).toBe(before);
  });

  it.each(sides)('$name can ready and unready, visible on both devices', async ({ pick }) => {
    const t = await newTable({ players: ['Bo'] });
    const s = pick(t);
    await s.setReady(true);
    t.network.flush();
    const seat = s.mySeat.get();
    expect(t.clients[0]?.lobby.get()?.seats.find((x) => x.seat === seat)?.ready).toBe(true);
    await s.setReady(false);
    t.network.flush();
    expect(t.host.lobby.get()?.seats.find((x) => x.seat === seat)?.ready).toBe(false);
  });

  it('a ready sent before the client saw a config change is refused as stale, and the host unreadies everyone', async () => {
    const t = await newTable({ players: ['Bo'] });
    await t.host.setReady(true);
    await t.host.updateConfig({ victoryTarget: 12 });
    // The client has not received the new config yet: its ready carries the old version.
    await t.clients[0]?.setReady(true);
    t.network.flush();
    expect(t.clients[0]?.lastRejection.get()).toBe('STALE_CONFIG');
    const lobby = t.host.lobby.get();
    expect(lobby?.config.victoryTarget).toBe(12);
    expect(lobby?.seats.every((x) => !x.ready)).toBe(true);
    // With the fresh lobby the client can ready.
    await t.clients[0]?.setReady(true);
    t.network.flush();
    expect(t.host.lobby.get()?.seats[1]?.ready).toBe(true);
  });

  it.each(sides)('$name sees every config change the host makes', async ({ pick }) => {
    const t = await newTable({ players: ['Bo'] });
    expect(await t.host.updateConfig({ victoryTarget: 12, friendlyRobber: true })).toEqual({
      ok: true,
    });
    t.network.flush();
    expect(pick(t).lobby.get()?.config).toMatchObject({ victoryTarget: 12, friendlyRobber: true });
    const bad = await t.host.updateConfig({ victoryTarget: 99 });
    expect(bad).toMatchObject({ ok: false, error: { code: 'REFUSED', reason: 'INVALID_CONFIG' } });
  });

  it('a new lobby is for two players, with their rules', async () => {
    const t = await newTable({ config: undefined });
    expect(t.host.lobby.get()?.config).toEqual(presetConfig('twoPlayer'));
    expect(t.host.lobby.get()?.seats).toHaveLength(2);
  });

  it('a preset sets the turn timer too, and the next preset puts it back', async () => {
    const t = await newTable({ config: presetConfig('standard', 3) });
    await t.host.updateConfig({ turnTimer: false, turnSeconds: 90 });
    for (const id of ['twoPlayer', 'quick', 'busyPorts', 'long'] as const) {
      expect(await t.host.applyPreset(id)).toEqual({ ok: true });
      // Two players from the first preset on: only the host changes the number.
      expect(t.host.lobby.get()?.config).toEqual(presetConfig(id, 2));
    }
    expect(t.host.lobby.get()?.config).toMatchObject({ turnTimer: true, turnSeconds: 60 });
  });

  it('a scenario brings its published rules, and leaving it the ordinary ones', async () => {
    const t = await newTable({ config: presetConfig('standard', 3) });
    const config = () => t.host.lobby.get()?.config;
    await t.host.updateConfig({ turnSeconds: 90 });
    expect(await t.host.applyScenario('shores')).toEqual({ ok: true });
    const timer = { turnTimer: true, turnSeconds: 90 };
    expect(config()).toEqual(seasConfig('shores', 3, timer));
    await t.host.setPlayerCount(2);
    expect(config()).toEqual(seasConfig('shores', 2, timer));
    expect(await t.host.applyScenario(null)).toEqual({ ok: true });
    expect(config()).toEqual(presetConfig('twoPlayer', 2));
  });

  it('another number of players brings its own rules, unless the host has changed some', async () => {
    const t = await newTable({ config: presetConfig('twoPlayer') });
    const config = () => t.host.lobby.get()?.config;
    expect(await t.host.setPlayerCount(4)).toEqual({ ok: true });
    expect(config()).toEqual(presetConfig('standard', 4));
    await t.host.setPlayerCount(2);
    expect(config()).toEqual(presetConfig('twoPlayer'));

    await t.host.updateConfig({ victoryTarget: 12 });
    await t.host.setPlayerCount(3);
    expect(config()).toMatchObject({ playerCount: 3, victoryTarget: 12, discardLimit: 9 });
    expect(config()?.turnSeconds).toBe(30);
  });

  it('two players cannot be chosen while a third is at the table', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'], config: presetConfig('standard', 3) });
    const refused = { ok: false, error: { code: 'REFUSED', reason: 'SEATS_OCCUPIED' } };
    expect(await t.host.setPlayerCount(2)).toEqual(refused);
    expect(t.host.lobby.get()?.config).toEqual(presetConfig('standard', 3));
  });

  it('start is blocked with a reason until everyone is ready, then both devices enter the game with the same plan', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'], config: presetConfig('standard', 3) });
    expect(t.host.startBlockers()).toEqual([
      { code: 'WAITING_READY', seat: 's0' },
      { code: 'WAITING_READY', seat: 's1' },
      { code: 'WAITING_READY', seat: 's2' },
    ]);
    const early = await t.host.start();
    expect(early).toMatchObject({ ok: false, error: { code: 'REFUSED', reason: 'START_BLOCKED' } });
    expect(t.host.status.get()).toBe('lobby');

    await t.host.setReady(true);
    await t.clients[0]?.setReady(true);
    await t.clients[1]?.setReady(true);
    t.network.flush();
    expect(t.host.startBlockers()).toEqual([]);
    expect(await t.host.start()).toEqual({ ok: true });
    t.network.flush();

    const plan = t.host.startPlan.get();
    expect(plan).not.toBeNull();
    expect(plan?.seatOrder).toEqual(['s0', 's1', 's2']);
    for (const s of [t.host, ...t.clients]) {
      expect(s.status.get()).toBe('playing');
      expect(s.startPlan.get()).toEqual(plan);
    }
    expect(t.host.lobby.get()?.status).toBe('started');
    // The lobby is closed for business once the game runs.
    expect(await t.host.addPlayer()).toMatchObject({ ok: false });
    expect(await t.host.setProfile({ name: 'Late' })).toMatchObject({ ok: false });
  });

  it('a client cannot start the game or edit the rules: it has no such controls', async () => {
    const t = await newTable({ players: ['Bo'] });
    const client = t.clients[0] as unknown as Record<string, unknown>;
    for (const name of [
      'start',
      'updateConfig',
      'setPlayerCount',
      'kick',
      'addPlayer',
      'setSeatProfile',
    ]) {
      expect(client[name]).toBeUndefined();
    }
  });

  it('the host kicks a client: it is told, closes, and the seat is free again', async () => {
    const t = await newTable({ players: ['Bo'] });
    expect(await t.host.kick('s1')).toEqual({ ok: true });
    t.network.flush();
    const c = t.clients[0];
    expect(c?.status.get()).toBe('closed');
    expect(c?.closeReason.get()).toEqual({ kind: 'kicked' });
    expect(t.host.lobby.get()?.seats[1]).toMatchObject({ state: 'empty', name: '' });
    expect(await t.host.kick('s0')).toMatchObject({ ok: false });
  });

  it('a client leaves: the host sees the seat freed and the client closes', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'], config: presetConfig('standard', 3) });
    await t.clients[0]?.leave();
    t.network.flush();
    expect(t.clients[0]?.closeReason.get()).toEqual({ kind: 'left' });
    expect(t.host.lobby.get()?.seats[1]?.state).toBe('empty');
    expect(t.clients[1]?.lobby.get()?.seats[1]?.state).toBe('empty');
    expect(await t.clients[0]?.setReady(true)).toMatchObject({ ok: false });
  });

  it('the host closes the lobby: every client is told and closes', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'], config: presetConfig('standard', 3) });
    await t.host.leave();
    t.network.flush();
    expect(t.host.status.get()).toBe('closed');
    for (const c of t.clients) {
      expect(c.status.get()).toBe('closed');
      expect(c.closeReason.get()).toEqual({ kind: 'host_closed' });
    }
  });

  it('a late joiner can take a freed seat, and names stay unique', async () => {
    const t = await newTable({ players: ['Bo', 'Cy'], config: presetConfig('standard', 3) });
    await t.clients[0]?.leave();
    t.network.flush();
    const { ClientSession } = await import('../../src/session');
    const pairing = await t.host.addPlayer();
    if (!pairing.ok) throw new Error('no pairing');
    const joined = await ClientSession.join(t.deps, {
      offerText: pairing.handle.offerText,
      name: 'Cy',
    });
    if (!joined.ok) throw new Error('join failed');
    await pairing.handle.submitAnswer(joined.session.answerText);
    t.network.flush();
    expect(joined.session.mySeat.get()).toBe('s1');
    expect(t.host.lobby.get()?.seats.map((x) => x.name)).toEqual(['Host', 'Cy 2', 'Cy']);
  });
});
