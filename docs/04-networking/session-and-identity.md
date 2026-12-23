# Session and Identity

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2, 5 · **Last reviewed:** 2026-12-20

> **Built differently in places, see [As built](#as-built-d-082) (D-082).** The rest of this page is the original plan.

## Purpose

Define what identifies a game session, a seat and a returning player, so that rejoin works and nobody can take over another player's seat.

## Identifiers

| Id | Size | Created by | Visible to | Purpose |
|---|---|---|---|---|
| `sessionId` | 128-bit | host, at game creation | all, in `HELLO`/`WELCOME` | Names one hosted game; stored in each client's rejoin record; a client or host refuses a mismatch (`SESSION_MISMATCH`) |
| `pairingId` | 4 bytes | host, fresh per OFFER | via QR | One-time binding between an OFFER and its ANSWER; expires with the OFFER |
| `seat` | `s0..s3` | host | all | Position in the game |
| `seatToken` | 128-bit random, base64url | host, per seat, in `WELCOME` | that seat only | Proves ownership of a seat when rejoining |
| `actionId` | UUIDv4 | client | host | Idempotency |

The QR carries only the `pairingId`, not the game session id, to stay at 94 bytes. The game session is checked after the channel opens (`HELLO.sessionId`); the DTLS fingerprint in the QR already guarantees that the client talks to the device whose screen it scanned.

Randomness for tokens and ids uses `crypto.getRandomValues` (platform layer), **never** the game PRNG.

## Seat lifecycle

```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty --> Reserved: host opens a pairing (seatHint)
    Reserved --> Occupied: HELLO + WELCOME (token issued)
    Reserved --> Empty: pairing expired / cancelled
    Occupied --> Disconnected: channel lost or heartbeat > 15 s
    Disconnected --> Occupied: rejoin with valid token (new pairing)
    Occupied --> Empty: client leaves in lobby / host kicks in lobby
    Disconnected --> Empty: host removes seat in lobby only
    Occupied --> Occupied: host's own seat
```

- In the **lobby**, a departing client frees its seat.
- **After game start**, a seat is never freed: a disconnected seat stays `Disconnected` and reserved for its token holder. The host may *replace with a bot* only through an explicit, future feature (DEFERRED).

## Rejoin protocol

1. The client has stored `{ sessionId, seat, seatToken, hostLabel }` ([indexeddb-schema](../08-storage-and-data/indexeddb-schema.md)).
2. After a fresh QR exchange (OFFER with `rejoin` flag and `seatHint`), the client sends `HELLO { seatToken, sessionId, ... }`.
3. The host checks, in order: session matches; protocol and rules versions compatible; token matches the seat in `seatHint` (constant-time compare); seat is `Disconnected` or `Occupied` (take-over).
4. **Take-over:** if the old connection of that seat is still nominally open (half-dead), the host closes it with `GOODBYE{reason:'replaced'}` and binds the new one.
5. On success the host issues a **new** `seatToken` (rotation) and invalidates the old one, then sends `WELCOME` with a full snapshot and un-pauses if this was the last missing seat.
6. A wrong token yields `REJECT BAD_TOKEN` and counts toward an abuse limit (3 failures: the host pauses pairing for 30 s).

## Host identity

The host has no token: a host that restarts from a save creates a **new `sessionId`** and a new set of **seat tokens** (all clients must re-pair). The host save stores which seat belonged to which *name and colour*, and the lobby after resume lets players **claim their seats by name**, with the host confirming each claim ([host-lifecycle](host-lifecycle.md), [game-recovery](../08-storage-and-data/game-recovery.md)). Old rejoin records on clients become invalid and are removed after a `BAD_TOKEN`/`SESSION_MISMATCH`.

## As built (D-082)

- A host that resumes a saved game keeps the **same `sessionId` and seat tokens**. Tokens are not rotated.
- On the pairing the host opened for one missing seat, `HELLO` is judged like this:

| `HELLO` carries | Answer |
|---|---|
| The right session id and seat token | In |
| A wrong token | `BAD_TOKEN`, also with the right player id |
| Another session id | `SESSION_MISMATCH` |
| No token, and the seat's `playerId` | In: the player's own phone, whose storage lost the seat |
| No token, and the seat belongs to a guest without a player id | In: the host has chosen that phone by scanning it |
| No token, and another `playerId` or none on a seat that has one | `BAD_TOKEN` |

- Player ids are shown to everybody in the lobby and prove nothing ([threat-model](../11-security-and-reliability/threat-model.md)). They only count together with the host's own scan of that phone.
- Not built: take-over of a seat that still looks connected, the abuse limit, and claiming a seat by name. **A player with a player id who has lost all storage, or opens the app in another browser, cannot take the seat back.**

## Display names and colours

Lobby-time, host-validated: 1 to 20 characters after trimming, no control characters, de-duplicated by the host with a numeric suffix if needed. Colours are unique per seat and chosen from the palette ([design-system](../05-interface-and-design/design-system.md)).

## Pairing confirmation (optional anti-confusion code)

Both screens may show the same **4-digit pairing code** (derived from a hash of both DTLS fingerprints) so that players can confirm they paired with the intended device in a room with several games. Decision in P2-M4 (Q-16). It is not required for security because the QR itself carries the host's fingerprint.

## Constraints and Limitations

- A token stored in IndexedDB can be extracted by someone with device access; acceptable (the threat model is a friendly table, [threat-model](../11-security-and-reliability/threat-model.md)).
- iOS storage eviction may erase a client's rejoin record; the player then needs the host to claim the seat by name (same mechanism as host restart).

## Testing and Validation

Unit: token generation entropy source, constant-time comparison, rotation, take-over. Integration: rejoin during each turn phase; stolen/old token attempts; two clients claiming the same seat.

## Related Documents

[message-protocol](message-protocol.md) · [disconnection-and-reconnection](disconnection-and-reconnection.md) · [message-validation-and-session-integrity](../11-security-and-reliability/message-validation-and-session-integrity.md)
