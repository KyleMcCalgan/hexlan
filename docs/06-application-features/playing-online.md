# Playing Online

> **Maturity:** Built and online, not yet played on two phones on different networks · **Area:** Features · **Phases:** after S1 · **Last reviewed:** 2026-12-27

## Purpose

How two to four people who are not in the same place play together, and in which steps it is built. The decision is [ADR-014](../02-architecture/architecture-decisions/adr-014-online-play-through-a-relay.md). How to put the relay online: [relay/README](../../relay/README.md). An app built without its address shows nothing of online play.

## What the player sees

1. The host chooses to play online and gets a room code of six characters and a link to share.
2. The others open the link, or type the code, and are in the lobby. There is nothing to scan and nothing to confirm.
3. The lobby and the game are the ones that exist.
4. If a connection drops, the game pauses and the phone comes back by itself. Nobody has to do anything.
5. If the relay cannot be reached or is used up for today, the app says so and offers to play in one room.

A link opens the browser, not an installed app. On an iPhone the two have separate storage, so somebody with the installed app should type the code there.

## How it works

| Part | Design |
|---|---|
| Room | One Durable Object. The host makes it and gets a random host secret, with which only the host can come back to it |
| Code | Six characters without ones that look alike, drawn from a secure source. A device keeps its code, so a link stays good for the next game; the host can make a new one while nobody has joined. The relay forgets a code 60 days after the host's last visit |
| Messages | The relay wraps a message with the number of the connection it belongs to. The game messages inside are the existing ones |
| Limits | At most 6 connections besides the host's (the game itself has 3 seats for them), 16 KB for a message, a limit on messages per second and on attempts to join per address |
| Joining | `HostSession` accepts a connection that came without an offer and an answer, and gives it a free seat. The host can still remove a player |
| Coming back | The phone opens a new `Transport` and says HELLO with its seat token. A right token also replaces an old connection that the host has not yet noticed is dead |
| Phone without its token | Not let into a running game. Another browser, or the installed app after playing in the browser, counts as another phone |
| Joining fails | Tried four times within about 7 s when the relay cannot be reached, and for somebody with a seat also when the host is away. Then the message, with a report of every attempt (D-124) |
| Phone wakes up | It sends the relay a `ping`. Without an answer in 4 s the connection counts as dead and a new one is made (D-124) |
| Host drops | The players' phones keep trying for half an hour, then say so; "Rejoin your game" still works after that |
| Resuming a saved game | A game last played online opens the same room by itself. Any paused game can be taken online |
| Used up for today | The app says until when. The game is saved on the host's phone, and can go on in one room |
| Versions | The relay has a version of its own. Phones compare theirs in HELLO, as now |

The game messages, the save format and the QR codec are unchanged.

## Does it stay free?

Allowance of the free plan as [listed by Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing) on 2026-12-27; check it again in ON-M0:

| Allowance per day | Used by one room | Enough for |
|---|---|---|
| 13,000 GB-seconds | 0.125 GB x 3,600 s = 450 an hour | **About 29 hours of play a day, all rooms together** |
| 100,000 requests (20 incoming messages count as one) | About 120 an hour for each player besides the host, from the heartbeat, plus the moves | Far more than that |

The heartbeat every 3 seconds keeps a room awake, so time is the limit. A slower heartbeat would stretch it, but is not needed for a few friends.

## Players and their devices

There is no login. A player is the random id that the app made on the first start (D-081). It already travels to the host, matches the leaderboard, and lets lost games come back from the phones of people who were in them.

What is missing is one player on several devices. DEFERRED by the owner on 2026-12-27; the options for later ([Q-37](../12-project-management/open-questions.md)):

| Way | How | Price |
|---|---|---|
| **A. Copy to another device** | The old device shows a code for one use; the new one types it and gets the player id, the profile, the finished games and the drawn maps through a relay room. Nothing stays on the relay | Small. Both devices must be there. Later games only follow when it is done again |
| B. Backup online with a recovery code | The relay keeps an encrypted copy, which only the recovery code opens | Medium. The relay now stores data; a lost code cannot be replaced |
| C. Login by email or another service | A real account | Large. Personal data, and rules that come with it |

Recommended is A, after online play works. B can follow if copying is too much bother.

## Milestones

| Milestone | Content | Done when |
|---|---|---|
| ON-M0 | Documents: goals, AGENTS.md rule 4 and boundaries, requirements, privacy, threat model. Check the free plan. The owner makes a Cloudflare account with no payment method | The documents agree with ADR-014, and `check:docs` passes |
| ON-M1 | The relay with its limits, and the transport | A test passes messages between two transports over a local relay; limits and a wrong host secret are tested |
| ON-M2 | Sessions: joining without a pairing, coming back alone, for a player and for the host | Tests with a false clock: a whole game with drops in every phase; no seat sees what it may not |
| ON-M3 | Screens: start, code and link, join, errors | A browser test plays from the code to a first turn; checked at 360 x 640 and on a large phone, upright and sideways |
| ON-M4 | Put it online and play | A whole game on two phones on different networks, one of them on mobile data, with each phone locked once; recorded in the device matrix |
| ON-M5 | Copy to another device, if the owner wants it (Q-37) | Profile and games arrive on a second phone; nothing is left on the relay |

## Not included

Finding strangers to play with, chat, voice, friends lists, notifications, and a game that goes on without the host's phone.

## Related Documents

[ADR-014](../02-architecture/architecture-decisions/adr-014-online-play-through-a-relay.md) · [session-and-identity](../04-networking/session-and-identity.md) · [host-lifecycle](../04-networking/host-lifecycle.md) · [disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md) · [privacy](../11-security-and-reliability/privacy.md)
