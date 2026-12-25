import { describe, expect, it } from 'vitest';
import { RULES_VERSION, presetConfig } from '../../src/engine';
import {
  CLASSIC_PAINT,
  PAINT_LIMIT,
  PROTOCOL_VERSION,
  addBot,
  cancelStart,
  closeLobby,
  closePairing,
  confirmStarted,
  createLobby,
  isOccupied,
  isPaintFree,
  join,
  kick,
  leave,
  linkPlayer,
  lobbyStateSchema,
  normaliseName,
  openPairing,
  paintDistance,
  setPresence,
  setProfile,
  setReady,
  start,
  startBlockers,
  uniqueName,
  updateConfig,
} from '../../src/protocol';
import {
  SEED,
  SESSION_ID,
  fillLobby,
  hello,
  joinClient,
  must,
  newLobby,
  readyAll,
  token,
} from '../kit/lobby-kit';

const codeOf = (r: { ok: boolean; error?: { code: string } }) => (r.ok ? 'ok' : r.error?.code);

describe('createLobby', () => {
  it('puts the host in s0 with colour c1, not ready, and a seat per player', () => {
    const { lobby, tokens } = newLobby(presetConfig('standard', 4), '  Ana  ');
    expect(lobby.seats).toHaveLength(4);
    expect(lobby.seats[0]).toMatchObject({
      seat: 's0',
      name: 'Ana',
      colour: 'c1',
      state: 'connected',
      isHost: true,
      ready: false,
    });
    expect(lobby.seats.slice(1).every((s) => s.state === 'empty')).toBe(true);
    expect(lobby).toMatchObject({
      status: 'open',
      configVersion: 0,
      hostSeat: 's0',
      pairing: { open: false },
    });
    expect(tokens).toEqual({});
    expect(lobbyStateSchema.safeParse(lobby).success).toBe(true);
  });

  it('rejects a bad host name', () => {
    expect(codeOf(createLobby({ sessionId: SESSION_ID, hostName: '   ' }))).toBe('BAD_NAME');
    expect(codeOf(createLobby({ sessionId: SESSION_ID, hostName: 'x'.repeat(21) }))).toBe(
      'BAD_NAME',
    );
  });
});

describe('names', () => {
  it('trims, counts characters not bytes, and rejects control characters', () => {
    expect(normaliseName('  Sam ')).toBe('Sam');
    expect(normaliseName('')).toBeNull();
    expect(normaliseName('😀'.repeat(20))).not.toBeNull();
    expect(normaliseName('😀'.repeat(21))).toBeNull();
    expect(normaliseName('a\nb')).toBeNull();
    expect(normaliseName('a\u202eb')).toBeNull(); // bidi override
  });

  it('adds a numeric suffix and keeps the result within 20 characters', () => {
    expect(uniqueName('Sam', [])).toBe('Sam');
    expect(uniqueName('Sam', ['sam'])).toBe('Sam 2');
    expect(uniqueName('Sam', ['Sam', 'Sam 2'])).toBe('Sam 3');
    const long = 'x'.repeat(20);
    const r = uniqueName(long, [long]);
    expect(Array.from(r)).toHaveLength(20);
    expect(r.endsWith(' 2')).toBe(true);
  });
});

describe('pairing and join', () => {
  it('reserves one seat at a time and binds the client to it', () => {
    const host = newLobby();
    const opened = must(openPairing(host, 's0'));
    expect(opened.value).toBe('s1');
    expect(opened.host.lobby.pairing).toEqual({ open: true, seatHint: 's1' });
    expect(opened.host.lobby.seats[1]?.state).toBe('reserved');
    expect(codeOf(openPairing(opened.host, 's0'))).toBe('PAIRING_OPEN');

    const joined = must(join(opened.host, hello('Bo'), token(1)));
    expect(joined.value).toBe('s1');
    expect(joined.host.lobby.seats[1]).toMatchObject({
      name: 'Bo',
      colour: 'c2',
      state: 'connected',
      ready: false,
    });
    expect(joined.host.lobby.pairing).toEqual({ open: false });
    expect(joined.host.tokens).toEqual({ s1: token(1) });
  });

  it('keeps seat tokens out of the public lobby', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    expect(JSON.stringify(host.lobby)).not.toContain(token(1));
  });

  it('only the host may open a pairing, with a valid seat hint', () => {
    const host = newLobby();
    expect(codeOf(openPairing(host, 's1'))).toBe('NOT_HOST');
    expect(codeOf(openPairing(host, 's0', 's0'))).toBe('SEAT_TAKEN');
    expect(codeOf(openPairing(host, 's0', 's3'))).toBe('NO_SUCH_SEAT'); // only 3 seats
    expect(must(openPairing(host, 's0', 's2')).value).toBe('s2');
  });

  it('refuses a pairing when every seat is taken', () => {
    expect(codeOf(openPairing(fillLobby(newLobby()), 's0'))).toBe('NO_FREE_SEAT');
  });

  it('closing a pairing frees the reserved seat', () => {
    const opened = must(openPairing(newLobby(), 's0'));
    const closed = must(closePairing(opened.host));
    expect(closed.host.lobby.pairing).toEqual({ open: false });
    expect(closed.host.lobby.seats[1]?.state).toBe('empty');
  });

  it('gives each client a unique name and a free colour', () => {
    let host = newLobby(presetConfig('standard', 4), 'Sam');
    host = joinClient(host, 'Sam', 1).host;
    host = joinClient(host, 'sam', 2).host;
    host = joinClient(host, 'Sam', 3).host;
    expect(host.lobby.seats.map((s) => s.name)).toEqual(['Sam', 'Sam 2', 'sam 3', 'Sam 4']);
    expect(host.lobby.seats.map((s) => s.colour)).toEqual(['c1', 'c2', 'c3', 'c4']);
  });

  describe('HELLO checks', () => {
    const opened = () => must(openPairing(newLobby(), 's0')).host;

    it('rejects a protocol or rules mismatch before assigning the seat', () => {
      const h = opened();
      expect(
        codeOf(join(h, hello('Bo', { protocolVersion: PROTOCOL_VERSION + 1 }), token(1))),
      ).toBe('VERSION_MISMATCH');
      expect(codeOf(join(h, hello('Bo', { rulesVersion: RULES_VERSION + 1 }), token(1)))).toBe(
        'RULES_MISMATCH',
      );
      expect(h.lobby.seats[1]?.state).toBe('reserved');
    });

    it('rejects a session id that does not match, but ignores a seat token in the lobby', () => {
      const h = opened();
      expect(codeOf(join(h, hello('Bo', { sessionId: 'BBBBBBBBBBBBBBBBBBBBBB' }), token(1)))).toBe(
        'SESSION_MISMATCH',
      );
      expect(codeOf(join(h, hello('Bo', { sessionId: SESSION_ID }), token(1)))).toBe('ok');
    });

    it('rejects a bad name as MALFORMED', () => {
      expect(codeOf(join(opened(), hello('  '), token(1)))).toBe('MALFORMED');
    });

    it('rejects when no pairing is open, or the lobby is full, starting or started', () => {
      const idle = newLobby();
      expect(codeOf(join(idle, hello('Bo'), token(1)))).toBe('HOST_BUSY');
      const full = fillLobby(newLobby());
      expect(codeOf(join(full, hello('Bo'), token(9)))).toBe('SESSION_FULL');
      const starting = must(start(readyAll(full), 's0', SEED)).host;
      expect(codeOf(join(starting, hello('Bo'), token(9)))).toBe('HOST_BUSY');
      const started = must(confirmStarted(starting)).host;
      expect(codeOf(join(started, hello('Bo'), token(9)))).toBe('GAME_IN_PROGRESS');
    });
  });
});

describe('linkPlayer', () => {
  const two = () => joinClient(newLobby(), 'Bo', 1).host;
  const [ann, bo] = ['a'.repeat(22), 'b'.repeat(22)];
  it('lets only the host say who sits in a taken seat of an open lobby', () => {
    const linked = must(linkPlayer(two(), 's0', 's1', bo)).host;
    expect(linked.lobby.seats[1]?.playerId).toBe(bo);
    expect(codeOf(linkPlayer(two(), 's1', 's1', bo))).toBe('NOT_HOST');
    expect(codeOf(linkPlayer(two(), 's0', 's0', ann))).toBe('CANNOT_TARGET_HOST');
    expect(codeOf(linkPlayer(two(), 's0', 's2', ann))).toBe('SEAT_NOT_OCCUPIED');
    const closed = { ...linked, lobby: { ...linked.lobby, status: 'started' as const } };
    expect(codeOf(linkPlayer(closed, 's0', 's1', ann))).toBe('NOT_OPEN');
  });
  it('never puts one player in two seats', () => {
    const { lobby } = two();
    const seats = lobby.seats.map((s) => (s.isHost ? { ...s, playerId: ann } : s));
    expect(codeOf(linkPlayer({ ...two(), lobby: { ...lobby, seats } }, 's0', 's1', ann))).toBe(
      'PLAYER_SEATED',
    );
  });
});

describe('setProfile', () => {
  const two = () => joinClient(newLobby(), 'Bo', 1).host;

  it('gives a joining player the colour they would like, or the nearest free one', () => {
    const asks = (paint: string) => {
      const open = must(openPairing(newLobby(), 's0')).host;
      return must(join(open, { ...hello('Bo'), paint }, token(1))).host.lobby.seats[1];
    };
    expect(asks('#8a2fb0')).toMatchObject({ colour: 'c2', paint: '#8a2fb0' });
    const near = asks(CLASSIC_PAINT.c1)?.paint ?? '';
    expect(isPaintFree(near, [CLASSIC_PAINT.c1])).toBe(true);
    expect(paintDistance(near, CLASSIC_PAINT.c1)).toBeLessThan(PAINT_LIMIT + 0.03);
  });

  it('lets a seat change its own name and colour, and the host change anyone', () => {
    const a = must(setProfile(two(), 's1', 's1', { name: 'Bobby', paint: '#8a2fb0' }));
    expect(a.host.lobby.seats[1]).toMatchObject({
      name: 'Bobby',
      colour: 'c2',
      paint: '#8a2fb0',
    });
    const b = must(setProfile(two(), 's0', 's1', { name: 'Renamed' }));
    expect(b.host.lobby.seats[1]?.name).toBe('Renamed');
  });

  it('does not let a client change another seat or an empty seat', () => {
    expect(codeOf(setProfile(two(), 's1', 's0', { name: 'Hax' }))).toBe('NOT_OWNER');
    expect(codeOf(setProfile(two(), 's0', 's2', { name: 'Nobody' }))).toBe('SEAT_NOT_OCCUPIED');
    expect(codeOf(setProfile(two(), 's0', 's3', { name: 'x' }))).toBe('NO_SUCH_SEAT');
  });

  it('rejects a taken colour and a bad name, leaving the lobby unchanged', () => {
    const h = two();
    expect(codeOf(setProfile(h, 's1', 's1', { paint: CLASSIC_PAINT.c1 }))).toBe('COLOUR_TAKEN');
    // Not the same, but nobody could tell them apart.
    expect(codeOf(setProfile(h, 's1', 's1', { paint: '#2050c8' }))).toBe('COLOUR_TAKEN');
    expect(codeOf(setProfile(h, 's1', 's1', { name: '' }))).toBe('BAD_NAME');
    const same = must(setProfile(h, 's1', 's1', { paint: CLASSIC_PAINT.c2 }));
    expect(same.effects).toEqual([]);
  });

  it('de-duplicates a renamed seat against the others', () => {
    const h = must(setProfile(two(), 's1', 's1', { name: 'host' })).host;
    expect(h.lobby.seats[1]?.name).toBe('host 2');
  });

  it('resolves two simultaneous colour picks: the first processed wins', () => {
    let h = fillLobby(newLobby(presetConfig('standard', 3)));
    h = must(setProfile(h, 's1', 's1', { paint: '#20a060' })).host;
    expect(codeOf(setProfile(h, 's2', 's2', { paint: '#20a868' }))).toBe('COLOUR_TAKEN');
  });
});

describe('setReady', () => {
  it('readies with the current config version, and unreadies freely', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    const r = must(setReady(host, 's1', true, 0)).host;
    expect(r.lobby.seats[1]?.ready).toBe(true);
    expect(must(setReady(r, 's1', false, 999)).host.lobby.seats[1]?.ready).toBe(false);
  });

  it('ignores a ready request that predates a config change', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    const changed = must(updateConfig(host, 's0', { victoryTarget: 12 })).host;
    expect(codeOf(setReady(changed, 's1', true, 0))).toBe('STALE_CONFIG');
    expect(changed.lobby.seats[1]?.ready).toBe(false);
  });

  it('refuses empty and unknown seats and a closed lobby', () => {
    const h = newLobby();
    expect(codeOf(setReady(h, 's1', true, 0))).toBe('SEAT_NOT_OCCUPIED');
    expect(codeOf(setReady(h, 's3', true, 0))).toBe('NO_SUCH_SEAT');
    const starting = must(start(readyAll(fillLobby(h)), 's0', SEED)).host;
    expect(codeOf(setReady(starting, 's1', false, 0))).toBe('NOT_OPEN');
  });
});

describe('updateConfig', () => {
  it('is host only, validated, and unreadies everyone', () => {
    const ready = readyAll(fillLobby(newLobby()));
    expect(ready.lobby.seats.every((s) => s.ready)).toBe(true);
    expect(codeOf(updateConfig(ready, 's1', { victoryTarget: 12 }))).toBe('NOT_HOST');
    const bad = updateConfig(ready, 's0', { victoryTarget: 99 });
    expect(codeOf(bad)).toBe('INVALID_CONFIG');
    expect(!bad.ok && bad.error.issues?.[0]?.path).toBe('victoryTarget');
    const ok = must(updateConfig(ready, 's0', { victoryTarget: 12 }));
    expect(ok.host.lobby.config.victoryTarget).toBe(12);
    expect(ok.host.lobby.configVersion).toBe(1);
    expect(ok.host.lobby.seats.every((s) => !s.ready)).toBe(true);
  });

  it('accepts an edit that changes nothing without bumping the version', () => {
    const h = readyAll(fillLobby(newLobby()));
    const r = must(updateConfig(h, 's0', { victoryTarget: 10 }));
    expect(r.host).toBe(h);
    expect(r.effects).toEqual([]);
  });

  it('resizes the seats with the player count, but not below an occupied seat', () => {
    const h = newLobby(presetConfig('standard', 3));
    const four = must(updateConfig(h, 's0', { playerCount: 4 })).host;
    expect(four.lobby.seats).toHaveLength(4);
    expect(lobbyStateSchema.safeParse(four.lobby).success).toBe(true);
    const full = fillLobby(four);
    expect(codeOf(updateConfig(full, 's0', { playerCount: 2 }))).toBe('SEATS_OCCUPIED');
    const reserved = must(openPairing(four, 's0', 's3')).host;
    expect(codeOf(updateConfig(reserved, 's0', { playerCount: 3 }))).toBe('SEATS_OCCUPIED');
    const two = must(updateConfig(h, 's0', { playerCount: 2 })).host;
    expect(two.lobby.config.twoPlayer).toEqual({ neutralSeats: false, bankRate: 4 });
    expect(two.lobby.seats).toHaveLength(2);
  });

  it('is refused once the game is starting', () => {
    const starting = must(start(readyAll(fillLobby(newLobby())), 's0', SEED)).host;
    expect(codeOf(updateConfig(starting, 's0', { victoryTarget: 12 }))).toBe('NOT_OPEN');
  });
});

describe('kick, leave, close', () => {
  it('kicks a client: seat freed, token forgotten, client told', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    const r = must(kick(host, 's0', 's1'));
    expect(r.host.lobby.seats[1]).toMatchObject({
      state: 'empty',
      name: '',
      colour: null,
      ready: false,
    });
    expect(r.host.tokens).toEqual({});
    expect(r.effects).toContainEqual({ kind: 'goodbye', seat: 's1', reason: 'kicked' });
  });

  it('only the host kicks, never itself, never an empty seat', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    expect(codeOf(kick(host, 's1', 's0'))).toBe('NOT_HOST');
    expect(codeOf(kick(host, 's0', 's0'))).toBe('CANNOT_TARGET_HOST');
    expect(codeOf(kick(host, 's0', 's2'))).toBe('SEAT_NOT_OCCUPIED');
  });

  it('a leaving client frees its seat and the host cannot leave this way', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    const r = must(leave(host, 's1'));
    expect(r.host.lobby.seats[1]?.state).toBe('empty');
    // Nothing of the player stays behind, or the next one would inherit it.
    expect(r.host.lobby.seats[1]).not.toHaveProperty('paint');
    expect(r.host.lobby.seats[1]).not.toHaveProperty('playerId');
    expect(codeOf(leave(r.host, 's1'))).toBe('SEAT_NOT_OCCUPIED');
    expect(codeOf(leave(host, 's0'))).toBe('CANNOT_TARGET_HOST');
  });

  it('a departure during starting cancels the start and reopens the lobby', () => {
    const starting = must(start(readyAll(fillLobby(newLobby())), 's0', SEED)).host;
    const r = must(leave(starting, 's2'));
    expect(r.host.lobby.status).toBe('open');
    expect(r.effects).toContainEqual({ kind: 'start_cancelled' });
  });

  it('closing tells every joined client host_closed, and only the host may close', () => {
    const h = fillLobby(newLobby());
    expect(codeOf(closeLobby(h, 's1'))).toBe('NOT_HOST');
    const r = must(closeLobby(h, 's0'));
    expect(r.effects).toEqual([
      { kind: 'goodbye', seat: 's1', reason: 'host_closed' },
      { kind: 'goodbye', seat: 's2', reason: 'host_closed' },
    ]);
  });

  it('presence updates a seat and clamps latency', () => {
    const { host } = joinClient(newLobby(), 'Bo', 1);
    const r = must(setPresence(host, 's1', 'unstable', 9_999_999)).host;
    expect(r.lobby.seats[1]).toMatchObject({ state: 'unstable', latencyMs: 60_000 });
    expect(codeOf(setPresence(host, 's2', 'connected'))).toBe('SEAT_NOT_OCCUPIED');
  });
});

describe('start', () => {
  it('lists why Start is disabled, in display order', () => {
    const h = newLobby(presetConfig('standard', 4));
    expect(startBlockers(h)).toEqual([
      { code: 'NEED_PLAYERS', missing: 3 },
      { code: 'WAITING_READY', seat: 's0' },
    ]);
    const joined = joinClient(h, 'Bo', 1).host;
    expect(startBlockers(joined)[0]).toEqual({ code: 'NEED_PLAYERS', missing: 2 });
    const opened = must(openPairing(joined, 's0')).host;
    expect(startBlockers(opened)).toContainEqual({ code: 'PAIRING_OPEN' });
    const unstable = must(setPresence(readyAll(fillLobby(newLobby())), 's1', 'unstable')).host;
    expect(startBlockers(unstable)).toEqual([{ code: 'SEAT_NOT_CONNECTED', seat: 's1' }]);
  });

  it('starts only when every precondition holds, and hands back the plan', () => {
    const h = readyAll(fillLobby(newLobby()));
    expect(startBlockers(h)).toEqual([]);
    const r = must(start(h, 's0', SEED));
    expect(r.host.lobby.status).toBe('starting');
    expect(r.value).toEqual({ config: h.lobby.config, seed: SEED, seatOrder: ['s0', 's1', 's2'] });
    expect(codeOf(start(r.host, 's0', SEED))).toBe('START_BLOCKED'); // not open any more
  });

  it('is host only, needs a valid seed, and reports the blockers', () => {
    const h = readyAll(fillLobby(newLobby()));
    expect(codeOf(start(h, 's1', SEED))).toBe('NOT_HOST');
    expect(codeOf(start(h, 's0', 'x'))).toBe('BAD_SEED');
    const waiting = joinClient(newLobby(), 'Bo', 1).host;
    const blocked = start(waiting, 's0', SEED);
    expect(!blocked.ok && blocked.error.blockers?.length).toBeGreaterThan(0);
  });

  it('can start a 2-player game with the experimental preset', () => {
    const h = readyAll(fillLobby(newLobby(presetConfig('twoPlayer'))));
    expect(must(start(h, 's0', SEED)).value.config.playerCount).toBe(2);
  });

  it('moves starting to started, or back to open when cancelled', () => {
    const starting = must(start(readyAll(fillLobby(newLobby())), 's0', SEED)).host;
    expect(must(confirmStarted(starting)).host.lobby.status).toBe('started');
    expect(must(cancelStart(starting)).host.lobby.status).toBe('open');
    expect(codeOf(confirmStarted(newLobby()))).toBe('NOT_OPEN');
  });

  it('never leaves an unoccupied seat in the plan', () => {
    const h = readyAll(fillLobby(newLobby()));
    const plan = must(start(h, 's0', SEED)).value;
    expect(
      plan.seatOrder.every((id) => h.lobby.seats.some((s) => s.seat === id && isOccupied(s))),
    ).toBe(true);
  });
});

describe('a computer player (ADR-012)', () => {
  const bot = { name: 'Sharp', playerId: 'computer-sharp-0000001', seatToken: token(9) };
  const withBot = () => {
    const made = createLobby({
      sessionId: SESSION_ID,
      hostName: 'Ana',
      config: presetConfig('twoPlayer'),
    });
    return must(addBot(must(made).host, 's0', bot)).host;
  };
  const paints = (host: ReturnType<typeof withBot>) => host.lobby.seats.map((s) => s.paint ?? '');

  it('takes the empty seat, ready, with a colour of its own and a token', () => {
    const host = withBot();
    expect(host.lobby.seats[1]).toMatchObject({
      name: 'Sharp',
      isBot: true,
      ready: true,
      state: 'connected',
      playerId: bot.playerId,
    });
    expect(host.tokens.s1).toBe(bot.seatToken);
    expect(lobbyStateSchema.safeParse(host.lobby).success).toBe(true);
    const [mine = '', its = ''] = paints(host);
    expect(isPaintFree(its, [mine])).toBe(true);
    expect(addBot(host, 's0', bot)).toMatchObject({ ok: false, error: { code: 'NO_FREE_SEAT' } });
    expect(addBot(host, 's1', bot)).toMatchObject({ ok: false, error: { code: 'NOT_HOST' } });
  });

  it('keeps clear of the colour the host has chosen', () => {
    const made = createLobby({
      sessionId: SESSION_ID,
      hostName: 'Sharp',
      hostPaint: CLASSIC_PAINT.c2,
      config: presetConfig('twoPlayer'),
    });
    const host = must(addBot(must(made).host, 's0', bot)).host;
    const [mine = '', its = ''] = paints(host);
    expect(isPaintFree(its, [mine])).toBe(true);
    expect(host.lobby.seats[1]?.name).toBe('Sharp 2');
  });

  it('moves to another colour when the player takes its', () => {
    const host = withBot();
    const [, its = ''] = paints(host);
    const next = must(setProfile(host, 's0', 's0', { paint: its })).host;
    const [mine = '', moved = ''] = paints(next);
    expect(mine).toBe(its);
    expect(isPaintFree(moved, [mine])).toBe(true);
  });

  it('cannot be removed or said to be somebody, and stays ready after a change of rules', () => {
    const host = withBot();
    const refused = { ok: false, error: { code: 'CANNOT_TARGET_BOT' } };
    expect(kick(host, 's0', 's1')).toMatchObject(refused);
    expect(linkPlayer(host, 's0', 's1', 'somebody-0000000000000')).toMatchObject(refused);
    const changed = must(updateConfig(host, 's0', { victoryTarget: 8 })).host;
    expect(changed.lobby.seats.map((s) => s.ready)).toEqual([false, true]);
    expect(startBlockers(changed)).toEqual([]);
    expect(must(start(changed, 's0', SEED)).value.seatOrder).toEqual(['s0', 's1']);
  });
});
