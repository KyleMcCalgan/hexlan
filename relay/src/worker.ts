import { DurableObject } from 'cloudflare:workers';

/**
 * The relay for online play (ADR-014). A room is one Durable Object, found by its code. The host has one socket for
 * all players, every other player has one of their own.
 *
 *   relay -> anybody  "ok"          you are in
 *   relay -> host     "+7"          player 7 has come
 *                     "-7"          player 7 has gone
 *                     "7:text"      player 7 says
 *   host  -> relay    "7:text"      for player 7
 *                     "-7"          close player 7
 *   player <-> relay  text          as it is
 *   anybody -> relay  "ping"        answered with "pong" without waking the room
 *
 * The same rules are in src/transport/relay/wire.ts of the app. A change that old apps cannot follow needs /v2/.
 */
interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ATTEMPTS: RateLimit;
  ALLOWED_ORIGINS: string;
}

/** Why a socket was closed. The app turns these into words. */
const CLOSE = {
  replaced: 4000,
  closedByHost: 4001,
  broken: 4400,
  taken: 4403,
  noRoom: 4404,
  hostAway: 4405,
  tooMuch: 4408,
  full: 4409,
  spent: 4429,
} as const;

const PROTOCOL = 'hexlan-relay';
const PATH = /^\/v1\/(host|join)\/([A-Z2-9]{6})$/;
const KEY = /^[\w-]{22}$/;
const MAX_GUESTS = 6;
/** The game's own limit is 16 KB; the rest is the number in front. */
const MAX_BYTES = 16 * 1024 + 32;
const MAX_PER_SECOND = { host: 600, guest: 60 } as const;
/** The code belongs to its host for this long after the last visit. */
const KEEP_MS = 60 * 24 * 60 * 60 * 1000;

function accepted(request: Request, socket: WebSocket): Response {
  // A browser drops the connection when the protocol it asked for is not confirmed.
  const asked = request.headers.get('Sec-WebSocket-Protocol') !== null;
  return new Response(null, {
    status: 101,
    webSocket: socket,
    ...(asked ? { headers: { 'Sec-WebSocket-Protocol': PROTOCOL } } : {}),
  });
}

/** Browsers hide a refused connection's status from the app, so it is accepted and closed with a reason. */
function refuse(request: Request, code: number): Response {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(code);
  return accepted(request, client);
}

export default {
  async fetch(request, env): Promise<Response> {
    const match = PATH.exec(new URL(request.url).pathname);
    if (match === null) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('WebSocket only', { status: 426 });
    const origin = request.headers.get('Origin') ?? '';
    if (!env.ALLOWED_ORIGINS.split(',').includes(origin))
      return new Response('Forbidden', { status: 403 });
    const address = request.headers.get('CF-Connecting-IP') ?? 'local';
    const { success } = await env.ATTEMPTS.limit({ key: address });
    if (!success) return refuse(request, CLOSE.tooMuch);
    try {
      return await env.ROOMS.get(env.ROOMS.idFromName(match[2] ?? '')).fetch(request);
    } catch (error) {
      // Past the free plan's daily allowance a room cannot be reached until the next day.
      const spent = /free tier|exceeded/i.test(String(error));
      return refuse(request, spent ? CLOSE.spent : CLOSE.broken);
    }
  },
} satisfies ExportedHandler<Env>;

/** Kept with each socket, because the room itself may be put to sleep while nobody says anything. */
type Badge = { role: 'host'; next: number } | { role: 'guest'; id: number } | { role: 'gone' };

export class Room extends DurableObject<Env> {
  private readonly rates = new Map<WebSocket, { since: number; count: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  override async fetch(request: Request): Promise<Response> {
    const known = await this.ctx.storage.get<string>('key');
    if (new URL(request.url).pathname.startsWith('/v1/host/')) {
      const key = request.headers.get('Sec-WebSocket-Protocol')?.split(',')[1]?.trim() ?? '';
      if (!KEY.test(key)) return refuse(request, CLOSE.broken);
      if (known !== undefined && known !== key) return refuse(request, CLOSE.taken);
      if (known === undefined) await this.ctx.storage.put('key', key);
      await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
      const old = this.host();
      if (old !== null) this.leave(old, CLOSE.replaced);
      // The clock makes the numbers new for every connection of the host.
      return this.admit(request, { role: 'host', next: Date.now() });
    }
    const host = this.host();
    if (host === null) return refuse(request, known === undefined ? CLOSE.noRoom : CLOSE.hostAway);
    if (this.guests().length >= MAX_GUESTS) return refuse(request, CLOSE.full);
    const { next: id } = badgeOf(host) as { next: number };
    host.serializeAttachment({ role: 'host', next: id + 1 } satisfies Badge);
    const response = this.admit(request, { role: 'guest', id });
    host.send(`+${id}`);
    return response;
  }

  override webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    const badge = badgeOf(socket);
    if (badge.role === 'gone') return;
    if (
      typeof message !== 'string' ||
      new TextEncoder().encode(message).length > MAX_BYTES ||
      this.tooFast(socket, MAX_PER_SECOND[badge.role])
    ) {
      this.leave(socket, CLOSE.tooMuch);
      return;
    }
    if (badge.role === 'guest') {
      this.host()?.send(`${badge.id}:${message}`);
      return;
    }
    const match = /^(?:-(\d+)$|(\d+):)/.exec(message);
    const id = Number(match?.[1] ?? match?.[2]);
    const guest = this.guests().find((g) => (badgeOf(g) as { id: number }).id === id);
    if (match === null || guest === undefined) return; // The player has just gone.
    if (match[1] !== undefined) this.leave(guest, CLOSE.closedByHost);
    else guest.send(message.slice(match[0].length));
  }

  override webSocketClose(socket: WebSocket): void {
    this.leave(socket, CLOSE.replaced);
  }

  override webSocketError(socket: WebSocket): void {
    this.leave(socket, CLOSE.broken);
  }

  override async alarm(): Promise<void> {
    if (this.host() === null) await this.ctx.storage.deleteAll();
    else await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
  }

  private admit(request: Request, badge: Badge): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(badge);
    server.send('ok');
    return accepted(request, client);
  }

  /** Takes a socket out of the room and tells whoever has to know. Doing it twice changes nothing. */
  private leave(socket: WebSocket, code: number): void {
    const badge = badgeOf(socket);
    socket.serializeAttachment({ role: 'gone' } satisfies Badge);
    this.rates.delete(socket);
    try {
      socket.close(code);
    } catch {
      // It was closed already.
    }
    if (badge.role === 'guest') this.host()?.send(`-${badge.id}`);
    // Without the host there is no game: the players come back when the host does.
    if (badge.role === 'host') for (const guest of this.guests()) this.leave(guest, CLOSE.hostAway);
  }

  private host(): WebSocket | null {
    return this.ctx.getWebSockets().find((s) => badgeOf(s).role === 'host') ?? null;
  }

  private guests(): WebSocket[] {
    return this.ctx.getWebSockets().filter((s) => badgeOf(s).role === 'guest');
  }

  private tooFast(socket: WebSocket, limit: number): boolean {
    const now = Date.now();
    const rate = this.rates.get(socket);
    if (rate === undefined || now - rate.since >= 1000) {
      this.rates.set(socket, { since: now, count: 1 });
      return false;
    }
    return ++rate.count > limit;
  }
}

function badgeOf(socket: WebSocket): Badge {
  return (socket.deserializeAttachment() as Badge | null) ?? { role: 'gone' };
}
