# Actions, Events and Errors

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 5 · **Last reviewed:** 2026-12-20

## Purpose

The complete vocabulary of what a seat can ask the engine to do (actions), what the engine reports (events), and why it may refuse (reject reasons).

## Actions

An `Action` is a plain object `{ type, ...payload }`. The envelope (`actionId`, `baseVersion`) belongs to the protocol, not the engine ([message-protocol](../04-networking/message-protocol.md)).

| Type | Payload | Legal phase | Who |
|---|---|---|---|
| `SETUP_PLACE_SETTLEMENT` | `vertex` | SETUP, expecting settlement | active seat |
| `SETUP_PLACE_ROAD` | `edge` | SETUP, expecting road | active seat |
| `ROLL_DICE` | none | PRE_ROLL | active seat |
| `DISCARD` | `cards: Record<Resource, number>` | DISCARD | any seat that owes |
| `MOVE_ROBBER` | `hex` | ROBBER_MOVE | active seat |
| `STEAL_FROM` | `seat` | ROBBER_STEAL | active seat |
| `BUILD_ROAD` | `edge` | MAIN | active seat |
| `BUILD_SETTLEMENT` | `vertex` | MAIN | active seat |
| `BUILD_CITY` | `vertex` | MAIN | active seat |
| `BUY_DEV_CARD` | none | MAIN | active seat |
| `PLAY_KNIGHT` | none (then `MOVE_ROBBER`, `STEAL_FROM`) | PRE_ROLL or MAIN | active seat |
| `PLAY_ROAD_BUILDING` | none (then up to 2 `BUILD_ROAD` free) | MAIN | active seat |
| `PLAY_YEAR_OF_PLENTY` | `take: [Resource, Resource]` | MAIN | active seat |
| `PLAY_MONOPOLY` | `resource` | MAIN | active seat |
| `BANK_TRADE` | `give: Resource, giveCount, take: Resource` | MAIN | active seat |
| `PROPOSE_TRADE` | `give`, `want`, `to: SeatId[]` | MAIN | active seat |
| `RESPOND_TRADE` | `tradeId`, `accept: boolean` | MAIN, trade pending | any non-active seat |
| `CONFIRM_TRADE` | `tradeId`, `with: SeatId` | MAIN, trade pending | active seat |
| `CANCEL_TRADE` | `tradeId` | MAIN, trade pending | active seat |
| `END_TURN` | none | MAIN | active seat |

Not engine actions (handled by the session layer): join, leave, ready, pause, resume, rename, config edits in lobby. A seat that has won cannot act.

`DISCARD` is the only action accepted from seats other than the active one during a turn (plus `RESPOND_TRADE`).

## Events

Each event has `{ type, version, ...payload }`, where `version` is the `stateVersion` it produced.

| Event | Notes |
|---|---|
| `GAME_STARTED` | seed, order, board hash |
| `SETUP_PLACED` | piece, seat, location |
| `TILES_FOUND` | seat, and the tiles that came out of the fog with their terrain and number ([fog](fog.md)); follows the piece that found them |
| `STARTING_RESOURCES` | per seat gained |
| `TURN_STARTED` | seat, turn number |
| `DICE_ROLLED` | dice, total |
| `RESOURCES_PRODUCED` | per seat gains, per-source hexes |
| `PRODUCTION_SHORTAGE` | resource, affected seats |
| `DISCARD_REQUIRED` | per seat amounts owed |
| `DISCARDED` | seat, count (types for the owner) |
| `ROBBER_MOVED` | hex, by |
| `STOLEN` | from, to, (card for participants) |
| `BUILT` | piece, seat, location, new VP |
| `DEV_CARD_BOUGHT` | seat, (card for the buyer), deck count |
| `DEV_CARD_PLAYED` | seat, card, payload |
| `TRADE_PROPOSED` / `TRADE_RESPONDED` / `TRADE_COMPLETED` / `TRADE_CANCELLED` | |
| `BANK_TRADED` | seat, give, take, ratio |
| `AWARD_CHANGED` | which award, old holder, new holder, size |
| `TURN_ENDED` | seat |
| `GAME_WON` | winner, final scores, revealed hidden VP |

Events are emitted in order of consequence within one action (for example `BUILT`, then `AWARD_CHANGED`, then `GAME_WON`).

## Reject reasons

```ts
type RejectReason =
  | 'NOT_YOUR_TURN' | 'WRONG_PHASE' | 'GAME_OVER' | 'UNKNOWN_SEAT'
  | 'INVALID_LOCATION'          // not on the board
  | 'OCCUPIED'                  // piece already there
  | 'DISTANCE_RULE'             // too close to another settlement
  | 'NOT_CONNECTED'             // no own road/building adjacent
  | 'NO_PIECES_LEFT'
  | 'INSUFFICIENT_RESOURCES'
  | 'MUST_ROLL_FIRST' | 'ALREADY_ROLLED'
  | 'MUST_DISCARD' | 'WRONG_DISCARD_COUNT' | 'DISCARD_NOT_OWED'
  | 'ROBBER_SAME_HEX' | 'NO_STEAL_TARGET' | 'INVALID_STEAL_TARGET'
  | 'DEV_DECK_EMPTY' | 'DEV_CARD_NOT_OWNED' | 'DEV_CARD_BOUGHT_THIS_TURN' | 'DEV_CARD_ALREADY_PLAYED_THIS_TURN'
  | 'BANK_EMPTY'                // bank lacks the requested resource
  | 'INVALID_TRADE' | 'TRADE_NOT_PENDING' | 'TRADE_NOT_ACCEPTED' | 'BANK_RATE_UNAVAILABLE'
  | 'FREE_ROADS_PENDING'        // must place free roads before other actions
  | 'MALFORMED';                // payload failed schema validation
```

`MALFORMED` is returned by the engine's own schema check (the protocol validator normally stops these earlier). Reasons never contain secrets: for example `INSUFFICIENT_RESOURCES` carries no hand details.

## Determinism requirement

Action handlers must not read anything but `state`, `action`, `actor`. Any draw uses `state.rng`. Event payloads are derived only from those.

## Testing and Validation

One test per row of the action table for legal and each reject reason; a fuzz test sends random syntactically valid actions at random states and asserts invariants I-1 to I-12 ([engine-overview](engine-overview.md)).

## Related Documents

[game-state](game-state.md) · [dice-and-turns](dice-and-turns.md) · [message-protocol](../04-networking/message-protocol.md)
