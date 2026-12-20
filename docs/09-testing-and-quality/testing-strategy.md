# Testing Strategy

> **Maturity:** Planning baseline v0.1 · **Area:** Quality · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Decide what is tested how, so that the riskiest parts (rules, projections, networking on real phones) get the strongest checks.

## Principle: test where the risk is

| Risk | Where it lives | Primary defence |
|---|---|---|
| Wrong or inconsistent rules | engine | Unit + property + simulation |
| Hidden-information leaks | projections | Property tests, adversarial client tests |
| Protocol and codec bugs | protocol | Round-trip, fuzz, contract tests |
| Real-world connectivity | phones, networks | **Physical-device PoC and matrix** |
| Platform behaviour (lifecycle, camera, storage) | iOS and Android | Manual checklists on real devices |
| UI regressions | ui | Component tests, Playwright, visual snapshots |
| Offline behaviour | service worker, APK | Playwright offline + device airplane tests |
| Data loss | persistence | Kill/chaos tests, migration fixtures |

## Test pyramid

```mermaid
flowchart TB
    A["Manual real-device matrix (few, high value)"]
    B["End-to-end browser tests (Playwright)"]
    C["Session and protocol contract tests (in-memory transport)"]
    D["Component tests (Vitest + Testing Library)"]
    E["Unit and property tests (engine, protocol, persistence)"]
    F["Simulation (bots, thousands of games)"]
    A --- B --- C --- D --- E
    E --- F
```

## Tools

Vitest (unit, property with `fast-check`, component with Testing Library and jsdom/happy-dom), Playwright (Chromium and WebKit; offline mode; touch emulation), `fake-indexeddb`, custom `tools/simulate`, axe-core, Lighthouse CI. Real devices for everything Playwright cannot do: camera, hotspot, sleep, install, storage eviction.

## Coverage and quality gates (CI)

| Gate | Threshold |
|---|---|
| Typecheck, lint, boundary rules | zero errors |
| Engine statement/branch coverage | 95% / 90% |
| Protocol and persistence | 90% |
| UI | no numeric target; every screen has a render test and key interaction tests |
| Simulation smoke | 1,000 random-bot games per player count, zero invariant violations |
| Bundle size | within budget ([performance-budgets](performance-budgets.md)) |
| Accessibility | axe: zero serious/critical on key screens |

Coverage is a floor, not a goal; mutation testing (Stryker) on the engine is an OPTIONAL late-phase check.

## Test data

- Fixtures: golden boards per seed, saved games per format version, SDP/QR captures from real browsers, message transcripts.
- Deterministic everywhere: tests set seeds; no reliance on wall-clock time (inject a clock in session and protocol code; fake timers in tests).
- Test builders (`makeState()`, `makeGameInPhase()`) so tests read as scenarios.

## Definition of done for a milestone

1. Code merged with tests per the table above.
2. Docs updated (the page that describes the behaviour; decision log if a decision was made).
3. CI green.
4. Acceptance criteria of the milestone demonstrated ([acceptance-criteria](acceptance-criteria.md)); for networking and platform items, on **real devices** with the evidence logged.
5. No new open `MUST` risks without an owner.

## Flakiness policy

A flaky test is a bug. Quarantine within a day (tagged), fix within a week. Networking tests that depend on real devices are not in CI; they are scripted manual runs with recorded results.

## Reporting

Each phase ends with a short test report: what ran, results, known gaps. Device-run results are tables in `docs/04-networking/poc-results/` and `docs/09-testing-and-quality/reports/`.

## Related Documents

[game-engine-testing](game-engine-testing.md) · [networking-testing](networking-testing.md) · [real-device-testing](real-device-testing.md) · [offline-testing](offline-testing.md)
