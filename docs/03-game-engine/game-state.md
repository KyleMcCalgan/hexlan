# Game State and Projections

> **Maturity:** Planning baseline v0.1 · **Area:** Engine · **Phases:** 3, 5 · **Last reviewed:** 2027-01-02

## Purpose

Specify `GameState` (authoritative, host-only) and `GameView` (per-seat, what a client may know), and the projection rules that keep secrets secret (F-11).

## Authoritative state (host only)

```ts
interface GameState {
  schema: 1;                       // state schema version
  rulesVersion: number;
  config: GameConfig;              // validated, frozen at start
  seed: string;                    // original seed (public, can be shown after game)
  rng: { s: [number, number, number, number] };   // SECRET
  stateVersion: number;            // +1 per accepted action

  board: Board;                    // immutable after creation (see board-representation)
  robberHex: HexId;

  seats: Record<SeatId, SeatState>;
  seatOrder: SeatId[];             // fixed order; index = turn order
  bank: Record<Resource, number>;  // 0..19
  devDeck: DevCardType[];          // SECRET, top = last element
  devDiscard: DevCardType[];       // played cards, public once played

  turn: TurnState;                 // see dice-and-turns
  pieces: {                        // placed pieces
    roads: Record<EdgeId, SeatId>;
    buildings: Record<VertexId, { seat: SeatId; kind: 'settlement' | 'city' }>;
  };

  awards: {
    longestRoad: { holder: SeatId | null; length: number };
    largestArmy: { holder: SeatId | null; size: number };
  };

  pendingTrade: TradeOffer | null;
  log: LogEntry[];                 // public, bounded (see below)
  winner: SeatId | null;
}

interface SeatState {
  id: SeatId; name: string; colour: ColourId; isBot?: boolean;
  hand: Record<Resource, number>;                  // PRIVATE
  devCards: { type: DevCardType; boughtOnTurn: number; played: boolean }[];  // PRIVATE (played ones become public)
  playedKnights: number;                            // public
  remaining: { roads: number; settlements: number; cities: number };       // public
  longestRoadLength: number;                        // public, recomputed
}

interface TurnState {
  turnNumber: number;
  activeSeat: SeatId;
  phase: TurnPhase;
  diceRolled: boolean;
  lastRoll: [number, number] | null;
  devCardPlayedThisTurn: boolean;
  freeRoadsLeft: number;               // road building
  discardsOwed: Record<SeatId, number>; // empty unless phase = DISCARD
  setupStep?: { round: 1 | 2; index: number; expecting: 'settlement' | 'road'; lastSettlement?: VertexId };
}
```

IDs are small strings: `SeatId` = `"s0"..`, `HexId`/`VertexId`/`EdgeId` per [board-representation](board-representation.md). All values are plain JSON (no `Map`, `Set`, `Date`, `undefined`-meaningful fields, class instances) so that saves, hashing and projections are trivial.

**Fields of the Seas rules and the published rules for two** ([ADR-016](../02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md)). All are optional and missing in a Classic game, so its states and hashes are the same as before:

| Where | Field | Meaning |
|---|---|---|
| `config` | `seas`, `twoPlayer.neutralSeats` | The scenario and the ships of each player; the published rules for two |
| `board` | `sea` | The hexes of water |
| state | `pirateHex` | Null: at the edge of the map. `robberHex` can be null too, while the robber is off the board |
| `pieces` | `ships` | Owner by edge. Pieces may belong to a seat id where nobody sits: a neutral colour |
| seat | `remaining.ships`, `bonusVp`, `tokens` | Public |
| `turn` | `flow` | The steps still to be done, with open questions |
| `turn` | `shipsBuilt`, `shipMoved`, `firstRoll`, `tokenUsed`, `knightRetired` | What was done in this turn |

All of them are public and copied into the view field by field.

## View (what a seat may know)

```ts
interface GameView {
  schema: 1; rulesVersion: number; stateVersion: number;
  forSeat: SeatId | 'public';
  config: GameConfig;
  board: Board; robberHex: HexId;
  seats: Record<SeatId, PublicSeat>;     // see below
  me?: {                                  // only for a real seat
    hand: Record<Resource, number>;
    devCards: { type: DevCardType; playable: boolean; boughtThisTurn: boolean; played: boolean }[];
  };
  bankCounts: Record<Resource, number>;  // public by rules; adjust if config hides it
  devDeckCount: number;
  pieces: GameState['pieces'];
  awards: GameState['awards'];
  turn: PublicTurn;                      // no discardsOwed for others' amounts beyond "must discard n"
  pendingTrade: TradeOffer | null;
  log: LogEntry[];                       // redacted per seat
  winner: SeatId | null;
  revealed?: Record<SeatId, { hiddenVpCards: number }>;   // only after game over
}

interface PublicSeat {
  id: SeatId; name: string; colour: ColourId; connected: boolean;
  handCount: number;                     // total only
  devCardCount: number;                  // unplayed total only
  playedKnights: number; remaining: SeatState['remaining'];
  publicVp: number;                      // excludes hidden VP cards
  longestRoadLength: number;
  playedDevCards: DevCardType[];         // public history
}
```

## Projection rules

1. **Allow-list.** `projectFor` constructs the view field by field. New state fields are *invisible by default*; adding one to a view requires a code change and a test.
2. **Never included:** `rng`, `devDeck` contents, any other seat's `hand` or unplayed `devCards`, `boughtOnTurn` of others.
3. **Counts** are public: each seat's total hand size and unplayed dev-card count (these are visible at a physical table).
4. **Hidden VP cards** are counted only in the owner's own `me`-derived total; others see `publicVp`. At game end, the winner's cards are revealed to all.
5. **Log redaction** is per recipient (see below).
6. **The host's own seat uses the same projection**, so the host UI cannot render a field a client could not.
7. **Fog** (D-129): tiles and numbers that nobody has found are masked for everybody, and the seed is left empty, because the island follows from it ([fog](fog.md)).
7. **Spectators / public** (`'public'`) get the same as a seat with no `me`.

## Log and event redaction

| Event | Public form | Participant form |
|---|---|---|
| Resources produced | seat gained N cards (types visible, since the board shows it) | same |
| Card stolen | "A stole a card from B" | A and B see the card type |
| Discard | "A discarded N cards" | A sees types |
| Bank trade | full details | full |
| Player trade | full details once agreed | full |
| Dev card bought | "A bought a development card" | A sees the type |
| Dev card played | full details | full |
| Monopoly | "A took all X" and the count taken per seat | same |

`projectEventFor(event, seat)` returns a redacted copy or `null` if the event is of no interest to that seat.

## Hashing

`hashState` and `hashView` use a canonical JSON encoding (sorted keys) and a fast non-cryptographic hash (FNV-1a 64 or similar). Used in tests, replay checks and optional desync detection (`STATE` messages carry the view hash).

## Log bound

`state.log` keeps the last 200 public entries; full history is reconstructable from the saved action log. The UI history uses events as they arrive and the stored log for late joiners.

## Constraints and Limitations

- Size: a full state is expected below 30 KB as JSON; a view below 20 KB (budget in [performance-budgets](../09-testing-and-quality/performance-budgets.md)). Messages stay under the 16 KiB limit by sending a snapshot **compactly encoded** and chunking is not needed; verify in P3-M7.

## Testing and Validation

I-11 property test: generate random games, project for every seat at every step, and assert no private value from another seat appears anywhere in the serialised view or events (search for card-type multiplicities and deck order).

## Related Documents

[engine-overview](engine-overview.md) · [ADR-007](../02-architecture/architecture-decisions/adr-007-deterministic-engine-and-projections.md) · [game-state-synchronisation](../04-networking/game-state-synchronisation.md)
