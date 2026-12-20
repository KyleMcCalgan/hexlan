# Message Validation and Session Integrity

> **Maturity:** Planning baseline v0.1 · **Area:** Security · **Phases:** 5 · **Last reviewed:** 2026-12-20

## Purpose

The exact pipeline every inbound byte goes through before it can influence game state, and the invariants that keep a session coherent.

## Inbound pipeline (host)

```mermaid
flowchart TD
    A[Data channel message] --> B{Size <= 16 KiB?}
    B -- no --> X[Drop, count, maybe disconnect]
    B -- yes --> C{Valid UTF-8 JSON, no forbidden keys?}
    C -- no --> X
    C -- yes --> D{Envelope schema OK, v supported, n increasing?}
    D -- no --> X
    D -- yes --> E{Type allowed in current session state and for this role?}
    E -- no --> R1[ERROR reply, count]
    E -- yes --> F{Type-specific Zod schema strict?}
    F -- no --> X
    F -- yes --> G{Rate limit OK?}
    G -- no --> X2[Disconnect]
    G -- yes --> H{ACTION: duplicate actionId?}
    H -- yes --> R2[Replay stored ACK/REJECT]
    H -- no --> I[Bind actor = seat of this connection]
    I --> J[Engine applyAction]
    J --> K[ACK/REJECT and STATE_UPDATE]
```

## Rules

| # | Rule |
|---|---|
| V-1 | **Size first.** Check byte length before parsing; never parse oversized text. |
| V-2 | **Safe parsing.** `JSON.parse` in try/catch; reject objects containing `__proto__`, `constructor` or `prototype` keys (or use a reviver that rejects them); never `Object.assign`/spread untrusted objects into trusted ones. |
| V-3 | **Strict schemas.** Zod `.strict()` everywhere: unknown keys, wrong types, out-of-range numbers (including non-integers, `NaN`) are rejections. IDs are matched against the board's actual ID sets. Strings have length limits. |
| V-4 | **State-aware acceptance.** Message types are valid only in certain session states (for example `ACTION` only while `playing`; `SET_PROFILE` only in lobby). |
| V-5 | **Actor from the connection.** The seat is the host's record for the data channel; messages cannot contain an actor field that is honoured. |
| V-6 | **Sequence.** `n` must be greater than the last seen on this connection; a lower or equal value is a protocol violation (counted). |
| V-7 | **Idempotency.** `actionId` duplicates return the stored result and never re-apply (window of 64 per seat). |
| V-8 | **Engine is the judge.** All game legality is decided by `applyAction`. Network code never reimplements rules. |
| V-9 | **Abuse limits.** More than 30 messages per second, or 10 consecutive invalid messages, or 3 `BAD_TOKEN` attempts → disconnect, and the pairing window stays closed for 30 s. Counters reset on valid traffic. |
| V-10 | **No amplification.** Resync requests are limited to 1 per 2 s per client; the host never echoes untrusted payloads to other clients (names and chat-like text are re-validated and length-limited). |
| V-11 | **Failure is quiet and safe.** An invalid message never crashes the host; errors are logged (no secrets) and counted in diagnostics. |

## Inbound pipeline (client)

Clients also validate everything they receive, because the host may be a different (older/newer/buggy) build or a malicious device: size, JSON, schema, version continuity, view schema with `.strict()`, hash. A client **never executes** or interprets message content beyond schema-validated data. A failed update triggers a resync; repeated failures show "Connection problem" and offer Rejoin.

## Session integrity invariants

| # | Invariant |
|---|---|
| S-1 | At most one live connection per seat (take-over closes the old). |
| S-2 | The host assigns seat numbers; a client cannot choose one other than via a valid token. |
| S-3 | `stateVersion` increases by exactly one per accepted action and never decreases. |
| S-4 | A client's rendered view equals the host's projection for that version (hash check). |
| S-5 | After `START_GAME` the seat list is frozen. |
| S-6 | Session ids, pairing ids and tokens come from `crypto.getRandomValues`; never from the game PRNG, time or counters. |
| S-7 | A pairing offer is consumed at most once. |
| S-8 | The host never accepts config changes after start. |

## Handshake validation

Order in `HELLO` processing: version compatibility → rules version → session state (lobby or paused or running) → token/seat logic → capacity → name validation → success. Each failure maps to a `RejectCode` ([message-protocol](../04-networking/message-protocol.md)) and **does not reveal** whether a given seat or token exists beyond what is public (`BAD_TOKEN` is returned for both unknown and wrong tokens).

## Name and text handling

Display names: trim, collapse whitespace, 1 to 20 characters, no control or bidi-override characters, no leading/trailing zero-width characters; duplicates made unique by the host. Rendered as text only.

## Testing and Validation

Fuzz tests of `decode` and the host pipeline (random bytes, random JSON, mutated valid messages); the adversarial client suite ([networking-testing](../09-testing-and-quality/networking-testing.md)); invariants S-1 to S-8 asserted in session contract tests.

## Related Documents

[message-protocol](../04-networking/message-protocol.md) · [session-and-identity](../04-networking/session-and-identity.md) · [threat-model](threat-model.md)
