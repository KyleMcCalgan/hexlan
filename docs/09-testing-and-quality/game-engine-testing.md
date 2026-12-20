# Game Engine Testing

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** 3 · **Last reviewed:** 2026-12-20

## Purpose

How to make the rules engine trustworthy: example tests per rule, properties over random play, simulation at scale, and projection (secrecy) tests.

## Layers

| Layer | What | Tool |
|---|---|---|
| **Rule unit tests** | Every numbered rule in [rules-reference](../03-game-engine/rules-reference.md), every action's accept and each reject reason | Vitest |
| **Scenario tests** | Hand-built states ("Ana has 5 roads, Sam settles in the middle") | Vitest with builders |
| **Property tests** | Invariants I-1 to I-12 hold after any sequence of legal actions | `fast-check` |
| **Determinism tests** | Same `(seed, config, log)` → same hash; replay equals live | Vitest |
| **Projection tests** | No private data in other seats' views/events | `fast-check` + deep scan |
| **Board tests** | Topology counts, generation validity over 100,000 seeds, distribution | Vitest |
| **Simulation** | Thousands of bot games per configuration | `tools/simulate` |
| **Golden tests** | Boards for fixed seeds, PRNG vectors, state hashes | Fixtures |

## Test naming

Tests start with the rule section: `rules §6 knight bought this turn cannot be played`. A script checks that every `§` heading of the rules reference has at least one test (**traceability report**).

## Must-have scenarios (excerpt; full list grows with the code)

| Area | Scenarios |
|---|---|
| Setup | snake order for 2, 3, 4; second settlement yield; distance rule; road must touch the new settlement |
| Production | city doubles; robber blocks; shortage with 1 and 2 entitled seats; multiple hexes same number |
| Robber | 7 with exactly 7 cards; odd counts; zero victims; one victim; many victims; moving to the same hex rejected; knight pre-roll then roll |
| Building | every reject reason; road through opponent settlement blocked; pieces exhausted; city returns the settlement piece |
| Longest Road | loops, forks, breaks, ties, set-aside case, chain through own vs opponent building; cap of 15 roads |
| Largest Army | first to 3; tie does not steal; strictly greater steals |
| Trading | harbour ratios; bank empty; invalid offers; accept after affordability changed; pending trade cancelled at end turn |
| Dev cards | not on the turn bought; one per turn; VP win on buy; monopoly with nothing to take; year of plenty with a short bank; road building with few pieces |
| Victory | win only on own turn; award change mid-game; hidden VP revealed |
| Config | every option; invalid combinations rejected; presets complete a bot game |
| Errors | actions in the wrong phase; wrong actor; malformed payloads; actions after game over |

## Property test sketch

```ts
// generate: seed, config, then a sequence of choices of legal actions chosen by index
fc.assert(fc.property(seedArb, configArb, choicesArb, (seed, config, picks) => {
  let state = createGame(config, seed, players);
  for (const pick of picks) {
    const legal = enumerateLegal(state);          // from getLegalActions
    if (legal.length === 0) break;
    const { action, actor } = legal[pick % legal.length];
    const before = hashState(state);
    const res = applyAction(state, action, actor);
    expect(res.ok).toBe(true);
    checkInvariants(res.state);                   // I-1..I-9
    state = res.state;
  }
  expect(replay(config, seed, players, logOf(state))).toHashEqual(state);   // I-10
}));
```

A second property sends **illegal** actions (random action at random state) and asserts rejection leaves `hashState` unchanged (I-12).

## Projection secrecy test

For each step and seat: serialise `projectFor(state, seat)` and each redacted event; search for (a) other seats' hand multiset signatures, (b) the dev deck sequence, (c) the RNG state; also type-check the view against an allow-list schema with `.strict()`. A seeded "canary" approach: set unique counts in other seats' hands and confirm they never surface verbatim except as the public count.

## Simulation

Run configurations: presets × player counts × bot pairs; collect failures with `(seed, config, log)` for exact replay; a failing seed becomes a permanent regression test. Gate G3: 10,000 games per player count with zero violations ([simulation-and-bots](../03-game-engine/simulation-and-bots.md)).

## Performance checks

`applyAction` p99 under 1 ms on a laptop in a benchmark, board generation under 5 ms, `projectFor` under 1 ms ([performance-budgets](performance-budgets.md)).

## Related Documents

[engine-overview](../03-game-engine/engine-overview.md) · [testing-strategy](testing-strategy.md) · [simulation-and-bots](../03-game-engine/simulation-and-bots.md)
