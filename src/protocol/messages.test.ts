import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createGame, presetConfig, projectFor, splitView, type GameRecord } from '../engine';
import { MAX_MESSAGE_BYTES } from './constants';
import {
  decode,
  encode,
  envelope,
  MESSAGE_TYPES,
  type Message,
  type MessageBody,
} from './messages';
import { PROTOCOL_VERSION } from './version';

const ID = 'AAAAAAAAAAAAAAAAAAAAAA';
const game = createGame(presetConfig('standard', 2), 'protocol-test-seed', [
  { id: 's0', name: 'Ana', colour: 'c1' },
  { id: 's1', name: 'Ben', colour: 'c2' },
]);
const view = projectFor(game, 's0');
const { dyn } = splitView(view);
const UUID = '123e4567-e89b-42d3-a456-426614174000';
const lobby = {
  schema: 1 as const,
  sessionId: ID,
  status: 'open' as const,
  config: presetConfig('standard', 2),
  configVersion: 0,
  seats: [
    {
      seat: 's0' as const,
      name: 'Ana',
      colour: 'c1' as const,
      state: 'connected' as const,
      ready: false,
      isHost: true,
    },
    {
      seat: 's1' as const,
      name: '',
      colour: null,
      state: 'empty' as const,
      ready: false,
      isHost: false,
    },
  ],
  hostSeat: 's0' as const,
  pairing: { open: false },
};

/** One valid example per message type, with the side that sends it. */
const RECORD: GameRecord = {
  schema: 1,
  gameId: 'g'.repeat(22),
  finishedAt: 1_800_000_000_000,
  durationMs: 60_000,
  turns: 40,
  winner: 's0',
  players: (['s0', 's1'] as const).map((seat, i) => ({
    seat,
    playerId: i === 0 ? 'p'.repeat(22) : null,
    name: `P${i}`,
    colour: i === 0 ? 'c1' : 'c2',
    points: 15 - i,
    settlements: 3,
    cities: 4,
    longestRoad: i === 0,
    largestArmy: false,
    hiddenCards: 2,
    roadLength: 7,
    knights: 1,
    produced: 80,
    expected: 78.4,
    sevens: 6,
    stolen: 5,
    trades: 2,
    bankTrades: 9,
  })),
  rules: { ...presetConfig('standard', 2) },
};

const LIVE_SEAT = {
  cards: 14,
  expected: 12.6,
  blocked: 2,
  stolen: 1,
  stole: 3,
  discarded: 4,
  trades: 2,
  bankTrades: 1,
};

const EXAMPLES: { from: 'client' | 'host'; body: MessageBody }[] = [
  {
    from: 'client',
    body: {
      t: 'HELLO',
      d: { appVersion: '1.0.0', rulesVersion: 1, protocolVersion: 1, name: 'Ana' },
    },
  },
  {
    from: 'client',
    body: {
      t: 'HELLO',
      d: {
        appVersion: '1.0.0',
        rulesVersion: 1,
        protocolVersion: 1,
        name: 'Ana',
        sessionId: ID,
        seatToken: ID,
      },
    },
  },
  { from: 'host', body: { t: 'WELCOME', d: { sessionId: ID, seat: 's1', seatToken: ID, lobby } } },
  {
    from: 'host',
    body: {
      t: 'WELCOME',
      d: { sessionId: ID, seat: 's1', seatToken: ID, snapshot: projectFor(game, 's1') },
    },
  },
  { from: 'host', body: { t: 'REJECT', d: { reason: 'SESSION_FULL', detail: 'no seats' } } },
  { from: 'host', body: { t: 'LOBBY_UPDATE', d: { lobby } } },
  {
    from: 'host',
    body: { t: 'LOBBY_REJECT', d: { request: 'SET_PROFILE', code: 'COLOUR_TAKEN' } },
  },
  { from: 'client', body: { t: 'SET_PROFILE', d: { name: 'Bo' } } },
  { from: 'client', body: { t: 'SET_PROFILE', d: { paint: '#20a060' } } },
  {
    from: 'client',
    body: { t: 'SET_PROFILE', d: { badges: [{ id: 'four-sheep', grade: 1, count: 2 }] } },
  },
  { from: 'client', body: { t: 'SET_READY', d: { ready: true, configVersion: 3 } } },
  {
    from: 'host',
    body: {
      t: 'START_GAME',
      d: { config: presetConfig('standard', 2), seed: 'abcdefgh12345678', seatOrder: ['s0', 's1'] },
    },
  },
  { from: 'client', body: { t: 'GOODBYE', d: { reason: 'leave' } } },
  { from: 'host', body: { t: 'GOODBYE', d: { reason: 'kicked' } } },
  { from: 'host', body: { t: 'STATE', d: { version: 0, view } } },
  {
    from: 'host',
    body: {
      t: 'STATE_UPDATE',
      d: {
        version: 4,
        dyn,
        events: [{ type: 'TURN_ENDED', version: 4, seat: 's0' }],
        viewHash: 'abc',
      },
    },
  },
  {
    from: 'client',
    body: { t: 'ACTION', d: { actionId: UUID, baseVersion: 3, action: { type: 'ROLL_DICE' } } },
  },
  { from: 'host', body: { t: 'ACTION_ACK', d: { actionId: UUID, version: 4 } } },
  {
    from: 'host',
    body: { t: 'ACTION_REJECT', d: { actionId: UUID, reason: 'NOT_YOUR_TURN', version: 4 } },
  },
  { from: 'client', body: { t: 'RESYNC_REQUEST', d: { haveVersion: 2 } } },
  { from: 'host', body: { t: 'PAUSE', d: { reason: 'seat_lost', seats: ['s1'] } } },
  { from: 'host', body: { t: 'RESUME', d: { reason: 'seat_back' } } },
  {
    from: 'host',
    body: {
      t: 'GAME_STATS',
      d: {
        turns: 12,
        rolls: [0, 1, 0, 2, 1, 3, 2, 1, 1, 0, 1],
        seats: { s0: LIVE_SEAT, s1: { ...LIVE_SEAT, expected: 0, stole: 0 } },
      },
    },
  },
  {
    from: 'host',
    body: {
      t: 'GAME_SUMMARY',
      d: {
        record: RECORD,
        durationMs: 60_000,
        times: {
          s0: {
            openingMs: 9_000,
            rollMs: 4_000,
            playMs: 31_000,
            turns: 1,
            longest: { ms: 35_000, turn: 1 },
          },
        },
        stats: {
          turns: 1,
          seats: {},
          timeline: [[1, 's0', 3]],
          awards: { longestRoad: 0, largestArmy: 0 },
          shortages: {},
        },
      },
    },
  },
  { from: 'client', body: { t: 'HISTORY_HAVE', d: { ids: ['g'.repeat(22)], last: true } } },
  { from: 'host', body: { t: 'HISTORY_RECORDS', d: { records: [RECORD] } } },
  {
    from: 'host',
    body: {
      t: 'REPLAY',
      d: {
        gameId: 'g'.repeat(22),
        rulesVersion: 1,
        part: 0,
        parts: 2,
        setup: {
          config: presetConfig('standard', 2),
          seed: 'protocol-test-seed',
          players: [
            { id: 's0', name: 'Ana', colour: 'c1' },
            { id: 's1', name: 'Ben', colour: 'c2' },
          ],
        },
        moves: [['s0', { type: 'END_TURN' }]],
      },
    },
  },
  {
    from: 'client',
    body: { t: 'BADGE_EARNED', d: { badge: { id: 'long-way-home', grade: 4, count: 1 } } },
  },
  {
    from: 'host',
    body: {
      t: 'BADGE_NEWS',
      d: { seat: 's1', badge: { id: 'long-way-home', grade: 4, count: 1 } },
    },
  },
  { from: 'client', body: { t: 'ROBBER_HOVER', d: { hex: 'h1,-1' } } },
  { from: 'host', body: { t: 'ROBBER_HOVER_NEWS', d: { seat: 's1', hex: null } } },
  { from: 'client', body: { t: 'EMOTE', d: { emote: { kind: 'emote', id: 'goat' } } } },
  {
    from: 'host',
    body: {
      t: 'EMOTE_NEWS',
      d: {
        seat: 's1',
        emote: { kind: 'badge', badge: { id: 'long-way-home', grade: 4, count: 1 } },
      },
    },
  },
  { from: 'host', body: { t: 'CLOCK', d: { leftMs: 42_000, totalMs: 60_000 } } },
  { from: 'host', body: { t: 'PRESENCE', d: { seats: { s0: 'online', s1: 'unstable' } } } },
  { from: 'client', body: { t: 'PING', d: { t: 1234 } } },
  { from: 'host', body: { t: 'PONG', d: { t: 1300, echo: 1234 } } },
  { from: 'client', body: { t: 'ERROR', d: { code: 'BAD', message: 'oops' } } },
];

function example(t: MessageBody['t']): MessageBody {
  const found = EXAMPLES.find((e) => e.body.t === t);
  if (found === undefined) throw new Error(`no example for ${t}`);
  return found.body;
}

function wire(body: MessageBody, n = 1): string {
  const r = encode(envelope(body, n));
  if (!r.ok) throw new Error(`encode failed: ${JSON.stringify(r.error)}`);
  return r.value;
}

describe('message catalogue', () => {
  it('has an example for every message type', () => {
    const covered = new Set(EXAMPLES.map((e) => e.body.t));
    expect([...covered].sort()).toEqual([...MESSAGE_TYPES].sort());
  });

  it.each(EXAMPLES.map((e, i) => [`${i} ${e.body.t}`, e] as const))('round-trips %s', (_n, e) => {
    const decoded = decode(wire(e.body, 7), e.from);
    expect(decoded).toEqual({ ok: true, value: { v: PROTOCOL_VERSION, n: 7, ...e.body } });
  });
});

describe('decode rejects bad input', () => {
  const hello = { appVersion: '1', rulesVersion: 1, protocolVersion: 1, name: 'A' };
  const raw = (o: Record<string, unknown>) =>
    JSON.stringify({ v: PROTOCOL_VERSION, t: 'HELLO', n: 1, d: hello, ...o });

  it('rejects text that is not JSON', () => {
    expect(decode('{nope', 'client')).toEqual({ ok: false, error: { kind: 'invalid_json' } });
  });

  it('rejects oversize messages before parsing', () => {
    const big = raw({ d: { ...hello, name: 'x'.repeat(MAX_MESSAGE_BYTES) } });
    const r = decode(big, 'client');
    expect(!r.ok && r.error.kind).toBe('too_large');
  });

  it('counts UTF-8 bytes, not characters', () => {
    const text = JSON.stringify({
      v: PROTOCOL_VERSION,
      t: 'PING',
      n: 1,
      d: { t: 1 },
      pad: '€'.repeat(6000),
    });
    expect(text.length).toBeLessThan(MAX_MESSAGE_BYTES);
    const r = decode(text, 'client');
    expect(!r.ok && r.error.kind).toBe('too_large');
  });

  it.each([
    ['an array', '[]'],
    ['a string', '"hi"'],
    ['null', 'null'],
    ['a missing t', JSON.stringify({ v: PROTOCOL_VERSION, n: 1, d: {} })],
    ['a missing n', JSON.stringify({ v: PROTOCOL_VERSION, t: 'PING', d: { t: 1 } })],
    ['n = 0', raw({ n: 0 })],
    ['a fractional n', raw({ n: 1.5 })],
    ['a non-object d', raw({ d: 5 })],
    ['an array d', raw({ d: [] })],
    ['an extra envelope key', raw({ extra: true })],
  ])('rejects %s as a bad envelope', (_n, text) => {
    const r = decode(text, 'client');
    expect(!r.ok && r.error.kind).toBe('bad_envelope');
  });

  it('rejects another protocol version', () => {
    const r = decode(raw({ v: PROTOCOL_VERSION + 1 }), 'client');
    expect(r).toEqual({
      ok: false,
      error: { kind: 'unsupported_version', version: PROTOCOL_VERSION + 1 },
    });
  });

  it('reports an unknown type so it can be ignored', () => {
    const r = decode(raw({ t: 'TELEPORT' }), 'client');
    expect(r).toEqual({ ok: false, error: { kind: 'unknown_type', t: 'TELEPORT' } });
    // Inherited object keys are not message types.
    const proto = decode(raw({ t: 'toString' }), 'client');
    expect(!proto.ok && proto.error.kind).toBe('unknown_type');
  });

  it('rejects a message sent in the wrong direction', () => {
    const welcome = wire(example('WELCOME'));
    const r = decode(welcome, 'client');
    expect(!r.ok && r.error.kind).toBe('wrong_direction');
    const action = wire(example('ACTION'));
    expect(decode(action, 'host').ok).toBe(false);
  });

  it.each([
    ['a missing field', { appVersion: '1', rulesVersion: 1, protocolVersion: 1 }],
    ['an extra field', { ...hello, admin: true }],
    ['a wrong type', { ...hello, rulesVersion: '1' }],
    ['a fractional version', { ...hello, protocolVersion: 1.5 }],
    ['an empty app version', { ...hello, appVersion: '' }],
    ['a malformed session id', { ...hello, sessionId: 'short' }],
  ])('rejects HELLO with %s', (_n, d) => {
    const r = decode(raw({ d }), 'client');
    expect(!r.ok && r.error.kind).toBe('bad_data');
  });

  it('rejects SET_PROFILE with neither name nor colour, and an unknown colour', () => {
    expect(
      decode(JSON.stringify({ v: PROTOCOL_VERSION, t: 'SET_PROFILE', n: 1, d: {} }), 'client').ok,
    ).toBe(false);
    expect(
      decode(
        JSON.stringify({ v: PROTOCOL_VERSION, t: 'SET_PROFILE', n: 1, d: { colour: 'red' } }),
        'client',
      ).ok,
    ).toBe(false);
  });

  it('rejects SET_READY without a config version, and ACTION with a bad action id', () => {
    expect(
      decode(
        JSON.stringify({ v: PROTOCOL_VERSION, t: 'SET_READY', n: 1, d: { ready: true } }),
        'client',
      ).ok,
    ).toBe(false);
    expect(
      decode(
        JSON.stringify({
          v: PROTOCOL_VERSION,
          t: 'ACTION',
          n: 1,
          d: { actionId: 'x', baseVersion: 0, action: {} },
        }),
        'client',
      ).ok,
    ).toBe(false);
  });

  it('rejects WELCOME with both or neither of lobby and snapshot', () => {
    const base = { sessionId: ID, seat: 's1', seatToken: ID };
    const none = JSON.stringify({ v: PROTOCOL_VERSION, t: 'WELCOME', n: 1, d: base });
    const both = JSON.stringify({
      v: PROTOCOL_VERSION,
      t: 'WELCOME',
      n: 1,
      d: { ...base, lobby, snapshot: {} },
    });
    expect(decode(none, 'host').ok).toBe(false);
    expect(decode(both, 'host').ok).toBe(false);
  });

  it('rejects a lobby whose seat count does not match the config', () => {
    const bad = { ...lobby, seats: [lobby.seats[0]] };
    const r = decode(
      JSON.stringify({ v: PROTOCOL_VERSION, t: 'LOBBY_UPDATE', n: 1, d: { lobby: bad } }),
      'host',
    );
    expect(r.ok).toBe(false);
  });

  it('rejects START_GAME with an invalid config or seed', () => {
    const config = { ...presetConfig('standard', 2), victoryTarget: 99 };
    const good = {
      config: presetConfig('standard', 2),
      seed: 'abcdefgh12345678',
      seatOrder: ['s0', 's1'],
    };
    for (const d of [
      { ...good, config },
      { ...good, seed: 'x' },
      { ...good, seatOrder: ['s0'] },
    ]) {
      expect(
        decode(JSON.stringify({ v: PROTOCOL_VERSION, t: 'START_GAME', n: 1, d }), 'host').ok,
      ).toBe(false);
    }
  });
});

describe('game payloads', () => {
  const wire = (t: string, d: unknown, from: 'client' | 'host') =>
    decode(JSON.stringify({ v: PROTOCOL_VERSION, t, n: 1, d }), from);

  it('refuses an ACTION that is not a known action, and a STATE whose view is invalid', () => {
    expect(
      wire('ACTION', { actionId: UUID, baseVersion: 0, action: { type: 'CHEAT' } }, 'client').ok,
    ).toBe(false);
    expect(
      wire('ACTION', { actionId: UUID, baseVersion: 0, action: { type: 'BUILD_ROAD' } }, 'client')
        .ok,
    ).toBe(false);
    expect(wire('STATE', { version: 0, view: { board: [] } }, 'host').ok).toBe(false);
    expect(wire('STATE', { version: 0, view: { ...view, extra: 1 } }, 'host').ok).toBe(false);
  });

  it('accepts engine reasons and session reasons in ACTION_REJECT, nothing else', () => {
    for (const reason of ['NOT_YOUR_TURN', 'GAME_PAUSED', 'NOT_PLAYING']) {
      expect(wire('ACTION_REJECT', { actionId: UUID, reason, version: 1 }, 'host').ok).toBe(true);
    }
    expect(
      wire('ACTION_REJECT', { actionId: UUID, reason: 'because', version: 1 }, 'host').ok,
    ).toBe(false);
  });

  it('takes GAME_STATS from the host only, and no more in it than the public totals', () => {
    const { d } = example('GAME_STATS');
    expect(wire('GAME_STATS', d, 'host').ok).toBe(true);
    expect(wire('GAME_STATS', d, 'client').ok).toBe(false);
    for (const extra of [{ cards: [] }, { hiddenCards: 1 }, { robbedBy: {} }])
      expect(
        wire('GAME_STATS', { ...d, seats: { s0: { ...LIVE_SEAT, ...extra } } }, 'host').ok,
      ).toBe(false);
    expect(wire('GAME_STATS', { ...d, timeline: [] }, 'host').ok).toBe(false);
  });

  it("carries a seat's snapshot in WELCOME instead of a lobby", () => {
    const d = { sessionId: ID, seat: 's1', seatToken: ID, snapshot: projectFor(game, 's1') };
    expect(wire('WELCOME', d, 'host').ok).toBe(true);
  });

  it('keeps a full STATE and a STATE_UPDATE of a fresh game well under the 16 KiB limit', () => {
    const state = encode(envelope({ t: 'STATE', d: { version: 0, view } }, 1));
    const update = encode(
      envelope({ t: 'STATE_UPDATE', d: { version: 1, dyn, events: [], viewHash: 'h' } }, 2),
    );
    expect(state.ok && state.value.length).toBeLessThan(10_000);
    expect(update.ok && update.value.length).toBeLessThan(4_000);
  });
});

describe('encode', () => {
  it('refuses to send an invalid or oversize message', () => {
    const bad = { v: PROTOCOL_VERSION, n: 1, t: 'PING', d: { t: 'x' } } as unknown as Message;
    expect(encode(bad).ok).toBe(false);
    const events = Array.from({ length: 1500 }, () => ({
      type: 'TURN_ENDED' as const,
      version: 1,
      seat: 's0' as const,
    }));
    const huge: Message = envelope(
      { t: 'STATE_UPDATE', d: { version: 1, dyn, events, viewHash: 'h' } },
      1,
    );
    const r = encode(huge);
    expect(!r.ok && r.error.kind).toBe('too_large');
  });
});

describe('decode fuzzing', () => {
  it('never throws, whatever the text', async () => {
    await fc.assert(
      fc.property(
        fc.string({ maxLength: 400 }),
        fc.constantFrom('client', 'host'),
        (text, from) => {
          const r = decode(text, from);
          expect(typeof r.ok).toBe('boolean');
        },
      ),
    );
  });

  it('never throws for arbitrary JSON values, and only accepts valid envelopes', async () => {
    await fc.assert(
      fc.property(fc.jsonValue(), fc.constantFrom('client', 'host'), (value, from) => {
        const r = decode(JSON.stringify(value), from);
        if (r.ok) {
          expect(r.value.v).toBe(PROTOCOL_VERSION);
          expect(MESSAGE_TYPES).toContain(r.value.t);
        }
      }),
    );
  });

  it('never throws for envelopes with random data of every type', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...MESSAGE_TYPES),
        fc.dictionary(fc.string({ maxLength: 8 }), fc.jsonValue(), { maxKeys: 6 }),
        fc.constantFrom('client', 'host'),
        (t, d, from) => {
          const r = decode(JSON.stringify({ v: PROTOCOL_VERSION, t, n: 1, d }), from);
          expect(typeof r.ok).toBe('boolean');
        },
      ),
    );
  });
});
