# Session Abstraction (`GameSession`)

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** 4, 5 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** `LocalSession` is an internal test and bot harness only. There is no hot-seat mode, no pass-the-device screen and no multi-seat `mySeats` in the UI. `HostSession` and `ClientSession` are the real sessions and the placeholder UI is written against them.

## Purpose

Let the UI be written once, in Phase 4, and work unchanged for hot-seat play, bots, hosting and joining. This removes the main rework risk in the handoff's phase order (F-13).

## Overview

The UI depends only on the `GameSession` interface. Three implementations exist:

| Implementation | Used for | Engine | Transport | Available |
|---|---|---|---|---|
| `LocalSession` | Hot-seat on one device; bots; tests; tutorial | in-process | none | Phase 4 |
| `HostSession` | Hosting a networked game (host also plays a seat) | in-process (authoritative) | WebRTC server side to each client | Phase 5 |
| `ClientSession` | Joining a game | **none** (renders views) | WebRTC client side | Phase 5 |

## Interface (specification sketch)

```ts
interface GameSession {
  readonly role: 'local' | 'host' | 'client';
  readonly status: Observable<SessionStatus>;       // lobby | starting | playing | paused | ended | closed
  readonly lobby: Observable<LobbyView>;            // players, colours, ready, connection states, config
  readonly view: Observable<GameView | null>;       // seat-filtered view; null before game start
  readonly events: Observable<GameEvent>;           // for log and animations
  readonly mySeats: readonly SeatId[];              // one for host/client; several in hot-seat
  readonly connection: Observable<ConnectionHealth>;// ok | unstable | lost; per seat for host

  // lobby intents
  setProfile(seat: SeatId, p: { name?: string; paint?: string }): Promise<Result>;
  setReady(seat: SeatId, ready: boolean): Promise<Result>;
  updateConfig(patch: ConfigPatch): Promise<Result>;      // host only
  start(): Promise<Result>;                                // host only

  // game intents
  act(seat: SeatId, action: Action): Promise<ActionResult>;  // result arrives after the host decides
  legalActions(seat: SeatId): LegalActions;                  // advisory, computed from own view
  requestResync(): Promise<void>;

  // session control
  pause(): Promise<Result>;  resume(): Promise<Result>;      // host only
  leave(): Promise<void>;
  save?(): Promise<SaveId>;                                   // host/local only
}
```

Return types and error codes use the structured `RejectReason` from the engine and `NetError` from the protocol; see [actions-and-events](../03-game-engine/actions-and-events.md) and [message-protocol](../04-networking/message-protocol.md).

## Behaviour rules

1. `act` is asynchronous even locally, so UI code never relies on instant results.
2. **Hot-seat** shows an interstitial "pass the device" screen whenever the active seat changes, hiding the previous seat's hand.
3. `view` is always already filtered for the seat(s) the device owns. In hot-seat, the session builds views per active seat.
4. `HostSession` implements the host's own seat through the same code path as remote seats (a loopback "virtual client"), so the host cannot do anything a client cannot.
5. `ClientSession.legalActions` is **advisory**; the host's answer is final.
6. A computer opponent sits inside `HostSession`, not in a session of its own ([below](#a-computer-seat-adr-012)).
7. A `SessionFactory` creates sessions: `createLocal(config)`, `createHost(config, saveId?)`, `joinAsClient(pairingDriver)`.

## Implementation (S1-M3)

IMPLEMENTED for the **lobby** in unit, contract and in-memory tests; there is no game yet (the engine arrives in S1-M5) and no device result.

- `src/session/session.ts` is the interface the placeholder UI will use. It differs from the sketch above on purpose (D-051): one device has **one seat** (`mySeat`, no `mySeats`), lobby requests are `setProfile` and `setReady` (the seat is implied), and `lastRejection` carries the host's reason for a refused request (for a toast). A client cannot name another seat, and has no host controls: `HostControls` (`updateConfig`, `applyPreset`, `setPlayerCount`, `kick`, `startBlockers`, `start`, `setSeatProfile`) and `addPlayer` exist only on `HostSession`.
- `HostSession` owns the lobby state machine ([lobby-synchronisation](../04-networking/lobby-synchronisation.md)), plays seat `s0` through the same code path as remote seats, pairs players with `addPlayer()` (a `PairingHandle` with the offer text, a phase, the confirmation code and `submitAnswer`), sends a `PING` every 3 s, marks a seat unstable after 6 s of silence and frees it after 15 s, drops a connection that sends more than 30 messages in a second or 10 invalid ones in a row, and gives a connection 5 s to say `HELLO`. After a `GOODBYE` or `REJECT` it closes the link 250 ms later so the message can leave.
- `ClientSession.join({ offerText, name })` returns the answer text and confirmation code to show the host, then connects, says `HELLO` and waits for `WELCOME`. It reports `host_lost` after 15 s of silence. `rejoinRecord` is what the app will store for rejoining (used from S1-M7).
- Everything outside the session is injected through `SessionDeps` (links, clock, timers, secure random), so the sessions are deterministic in tests. `src/app` will supply the real ones.
- `createLocalTable` builds a host and N clients in one process over the in-memory network. It is a test and bot harness only; there is no hot-seat mode.
- The shared contract tests run each lobby behaviour from the host seat and from a client seat and check both devices (`tests/session/lobby-contract.test.ts`).
- A lobby request returns once it has been **sent**; the host's refusal arrives later as `lastRejection` (and the host's own refusal is also returned).

## Statistics during the game (D-110)

`GameSession.stats` is an `Observable<LiveStats | null>`: null before the start, then the public totals, also after the end. It changes after `game` does. The host projects them from its private log; a client shows what `GAME_STATS` brought. The fields are in [game-history-and-summary](../06-application-features/game-history-and-summary.md#statistics-during-the-game-d-110).

## Turn timer (D-077)

Built in `src/session/turn-clock.ts` and `HostSession`; tested in memory only. Only the host's clock counts. `GameSession.clock` holds when the time is up on the device's own clock, or null.

| Time for | Length | When it is up |
|---|---|---|
| Rolling the dice | `rollSeconds` (7) | The dice roll |
| The rest of the turn, with the robber | `turnSeconds` (60) | Robber and theft at random if they are still open, free roads at random, then the turn ends |
| One player's settlement and road in the opening | `turnSeconds` | What is missing is placed on random legal spots |
| Discarding on a 7, for everybody together | `turnSeconds` | Random cards; the turn then gets its full time |

- Every piece built gives 15 s back, never more than the full time. Trades and cards give nothing.
- The forced moves are ordinary actions through the engine, so they are always legal and everybody sees them.
- While the game is paused the time stands still. It goes on with at least 5 s.
- Clients get `CLOCK` with the time left, not a time of day, because the phones' clocks differ. They only show it.

## A computer seat (ADR-012)

Built in BOT-M5. The other seat of a `HostSession` can be the computer ([playing-against-the-computer](../06-application-features/playing-against-the-computer.md#the-computer-seat-in-the-session)). The UI needs nothing new: it still talks to one `GameSession` with one seat.

- `SessionDeps.loadBot` fetches the opponent. The session knows only its types. The seat itself, with its waits, is `src/session/computer-seat.ts`; it is loaded on demand too, to keep the first download small.
- After every accepted action the session waits a moment, shows the opponent its own view without the seed, and plays the answer with `runAction`.
- If there is no usable answer it plays the safe move of the turn timer, for the computer's own seat only.
- The seat is always connected and ready, and is never paired, kicked or called back. Its name and colour follow from which opponent it is (`HostSession.setOpponent`) and cannot be changed by hand.
- While the app is hidden the computer does not move and the time played stands still (`HostSession.setHidden`). With people nothing changes.
- `HostSession.createComputerGame` makes the lobby, `computerRules` refuses what is not offered, and `resume` needs the loaded opponent and shows it the saved moves again.

## State machine

```mermaid
stateDiagram-v2
    [*] --> Lobby
    Lobby --> Playing: start (host)
    Playing --> Paused: seat lost / host pause
    Paused --> Playing: seat rejoined / resume
    Playing --> Ended: victory
    Paused --> Closed: host ends
    Ended --> Closed
    Lobby --> Closed: leave
    Closed --> [*]
```

## Testing and Validation

- One shared **session contract test suite** runs against `LocalSession` and against `HostSession`+`ClientSession` wired through the in-memory transport. Both must give the same observable behaviour.
- The suite includes "view never contains another seat's hand" and "rejected action leaves state unchanged".

## Related Documents

[system-architecture](system-architecture.md) · [lobby-synchronisation](../04-networking/lobby-synchronisation.md) · [game-state-synchronisation](../04-networking/game-state-synchronisation.md)
