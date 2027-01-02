import { hasFog, type SeatId, type SecretId } from '../../engine';
import type { LobbyRejectCode, MessageBody, RejectCode } from '../messages';
import { REJECT_CODES } from '../messages';
import {
  join,
  leave,
  setProfile,
  setReady,
  type HostLobby,
  type LobbyEffect,
  type LobbyErrorCode,
  type StartPlan,
} from './lobby-machine';

/**
 * The host's reaction to client messages while the game is in the lobby. Pure: the session passes in
 * the clock reading and the freshly generated seat token, and sends what comes back.
 * Specification: docs/04-networking/message-protocol.md (handshake) and lobby-synchronisation.md.
 */

/** A message to send. `sender` is the connection the request came from; `all` is every joined client. */
export interface Outgoing {
  to: SeatId | 'sender' | 'all';
  /** With `all`: skip this seat (it has already been told). */
  except?: SeatId;
  body: MessageBody;
}

export interface HandleResult {
  host: HostLobby;
  out: Outgoing[];
  /** After a successful HELLO: bind the connection to this seat. */
  bindSeat?: SeatId;
  /** Close the connection after sending `out`. */
  close?: boolean;
}

export interface HandleContext {
  /** Fresh 128-bit seat token for a joining client (secure RNG, session layer). */
  seatToken: SecretId;
  /** The host's clock reading, for PONG. */
  nowMs: number;
}

export function lobbyUpdate(host: HostLobby): MessageBody {
  return { t: 'LOBBY_UPDATE', d: { lobby: host.lobby } };
}

export function startGameMessage(plan: StartPlan): MessageBody {
  return {
    t: 'START_GAME',
    d: {
      config: plan.config,
      // In fog nobody may work out what has not been found, and the seed would tell.
      ...(hasFog(plan.config.board) ? {} : { seed: plan.seed }),
      seatOrder: plan.seatOrder,
    },
  };
}

/** Turns the effects of a host-side operation into messages. Seat connections are looked up by the session. */
export function outgoingFor(host: HostLobby, effects: readonly LobbyEffect[]): Outgoing[] {
  const out: Outgoing[] = [];
  let broadcast = false;
  for (const e of effects) {
    if (e.kind === 'goodbye')
      out.push({ to: e.seat, body: { t: 'GOODBYE', d: { reason: e.reason } } });
    else if (e.kind === 'lobby_changed') broadcast = true;
  }
  if (broadcast) out.push({ to: 'all', body: lobbyUpdate(host) });
  return out;
}

const REJECT_SET: ReadonlySet<string> = new Set(REJECT_CODES);

function toRejectCode(code: LobbyErrorCode): RejectCode {
  return REJECT_SET.has(code) ? (code as RejectCode) : 'MALFORMED';
}

function toLobbyReject(code: LobbyErrorCode): LobbyRejectCode {
  switch (code) {
    case 'NOT_OPEN':
    case 'BAD_NAME':
    case 'COLOUR_TAKEN':
    case 'STALE_CONFIG':
      return code;
    case 'NOT_OWNER':
    case 'NOT_HOST':
      return 'NOT_ALLOWED';
    default:
      return 'NOT_IN_LOBBY';
  }
}

const protocolError = (code: string): Outgoing => ({
  to: 'sender',
  body: { t: 'ERROR', d: { code } },
});

/**
 * Handles one decoded message from a client. `from` is the seat the connection is bound to, or null
 * before HELLO. The seat is the host's record of the connection and is never read from the message.
 */
export function handleClientMessage(
  host: HostLobby,
  from: SeatId | null,
  body: MessageBody,
  ctx: HandleContext,
): HandleResult {
  if (from === null) {
    if (body.t !== 'HELLO') return { host, out: [protocolError('HELLO_REQUIRED')], close: true };
    const joined = join(host, body.d, ctx.seatToken);
    if (!joined.ok) {
      const reason = toRejectCode(joined.error.code);
      return { host, out: [{ to: 'sender', body: { t: 'REJECT', d: { reason } } }], close: true };
    }
    const seat = joined.value;
    return {
      host: joined.host,
      bindSeat: seat,
      out: [
        {
          to: 'sender',
          body: {
            t: 'WELCOME',
            d: {
              sessionId: joined.host.lobby.sessionId,
              seat,
              seatToken: ctx.seatToken,
              lobby: joined.host.lobby,
            },
          },
        },
        { to: 'all', except: seat, body: lobbyUpdate(joined.host) },
      ],
    };
  }

  switch (body.t) {
    case 'SET_PROFILE': {
      const r = setProfile(host, from, from, {
        name: body.d.name,
        paint: body.d.paint,
        badges: body.d.badges,
      });
      if (!r.ok) return refused(host, 'SET_PROFILE', r.error.code);
      return { host: r.host, out: outgoingFor(r.host, r.effects) };
    }
    case 'SET_READY': {
      const r = setReady(host, from, body.d.ready, body.d.configVersion);
      if (!r.ok) return refused(host, 'SET_READY', r.error.code);
      return { host: r.host, out: outgoingFor(r.host, r.effects) };
    }
    case 'GOODBYE': {
      const r = leave(host, from);
      if (!r.ok) return { host, out: [], close: true };
      return { host: r.host, out: outgoingFor(r.host, r.effects), close: true };
    }
    case 'PING':
      return {
        host,
        out: [{ to: 'sender', body: { t: 'PONG', d: { t: ctx.nowMs, echo: body.d.t } } }],
      };
    case 'PONG':
    case 'ERROR':
      return { host, out: [] };
    case 'HELLO':
      return { host, out: [protocolError('ALREADY_JOINED')] };
    default:
      // ACTION, RESYNC_REQUEST and anything else a client may send: there is no game yet.
      return { host, out: [protocolError('NOT_IN_GAME')] };
  }
}

/** A refused request: tell the sender why, and resend the lobby so its screen matches the host's. */
function refused(
  host: HostLobby,
  request: 'SET_PROFILE' | 'SET_READY',
  code: LobbyErrorCode,
): HandleResult {
  return {
    host,
    out: [
      { to: 'sender', body: { t: 'LOBBY_REJECT', d: { request, code: toLobbyReject(code) } } },
      { to: 'sender', body: lobbyUpdate(host) },
    ],
  };
}
