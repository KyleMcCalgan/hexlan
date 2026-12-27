# ADR-014: Online play is an optional extra, through a free relay

> **Status:** DECIDED (the owner approved the direction on 2026-12-27, on condition that it stays completely free and simple); built, not yet online and not tested on phones · **Date:** 2026-12-27 · **Deciders:** owner · **Phases:** after S1

## Context

The app was made for people in one room (G-1, ADR-002, ADR-003). The owner also wants to play with somebody who is somewhere else. Two phones on different networks cannot reach each other with the QR pairing, so something on the internet has to stand between them. G-7 allows no paid servers.

`HostSession` and `ClientSession` only need a `Transport`: reliable, ordered text messages. The messages are already checked by the host, and every seat only gets what it may see.

## Decision

1. **Online play is added; local play does not change.** Playing with QR codes, against the computer, and everything else keeps working with no internet. The app contacts the relay only after a player has chosen to play online.
2. **A relay, not a game server.** The host's phone still runs the game and saves it (ADR-002 stands). The relay opens rooms and passes messages on. It knows no rules and stores no game, name or player, only which key a room code belongs to.
3. **Cloudflare Workers with one Durable Object for each room**, on the free plan, with no payment method on the account. Past the daily allowance online play stops until the next day; it must never cost money.
4. **WebSocket as a second transport.** `src/transport/relay/` implements `Transport`. The host has one socket, which carries one `Transport` for each player. The relay's code is in `relay/`, outside the app.
5. **No accounts and no login.** A room code lets a player in, the existing seat token takes a seat back, and the existing random player id says who it is on the leaderboard.
6. **No game logic in the relay, now or by accident.** Moving the host to a server would need a new ADR.

## Consequences

- G-1, G-7, "no backend" (AGENTS.md rule 4), the requirements, the privacy page and the threat model are reworded with ON-M0.
- The content security policy gets one more address in `connect-src`.
- The game still pauses when the host's phone sleeps or changes to another app. People who are apart will notice this more.
- The connection to the relay is encrypted, but the relay itself could read the messages. The privacy page must say so.
- Online play depends on somebody else's free plan, which can change. Local play never does.
- `wrangler` becomes a development dependency. The app gets no new runtime dependency.

## Alternatives considered

| Option | Why not |
|---|---|
| Vercel Functions | On the free plan a function, and with it the WebSocket, ends after 300 seconds; two players can reach different instances, so a shared store would be needed too |
| WebRTC over the internet | Still needs a server to introduce the phones, and fails on some mobile networks without a TURN relay |
| The whole game on a server | Solves the sleeping host, but is much more work: `HostSession` assumes that the host has a seat, a screen and the save |
| Accounts with a login | Passwords, personal data and a database, and playing together needs none of it |

## Validation

Tests in memory and against a local relay, then a whole game between two phones on different networks (ON-M4). Until that is recorded, nothing here is described as proven.

## Related

[playing-online](../../06-application-features/playing-online.md) · [ADR-002](adr-002-host-authoritative.md) · [ADR-003](adr-003-webrtc-transport.md) · [D-121](../../12-project-management/decision-log.md) · [Q-37](../../12-project-management/open-questions.md)
