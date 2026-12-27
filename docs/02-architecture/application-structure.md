# Application Structure and Dependency Management

> **Maturity:** Planning baseline v0.1 · **Area:** Architecture · **Phases:** 1+ · **Last reviewed:** 2026-12-20

## Purpose

Define the repository layout, module boundaries and how they are enforced, and the policy for adding dependencies. (This file also replaces the handoff's separate `dependency-management.md`.)

## Repository layout (RECOMMENDED)

A **single package** (one `package.json`) with TypeScript project references. A monorepo with workspaces was considered and rejected as unnecessary overhead for one app, but the layout allows splitting later.

```text
hexlan/
  README.md  AGENTS.md  package.json  vite.config.ts  capacitor.config.ts
  tsconfig.json                 # shared options; references the three projects in config/
  eslint.config.js              # Prettier options live in package.json
  config/                       # tsconfig.pure.json (engine, bot, protocol), tsconfig.app.json, tsconfig.tooling.json
  src/
    engine/                     # pure TS; tsconfig lib = ES2022 only
    badges/                     # which badges a player has, from finished games; pure TS (ADR-013)
    bot/                        # the computer opponent: decides from one seat's view; pure TS (ADR-012)
    protocol/                   # schemas, versions, qr codec; pure TS
    transport/                  # Transport interface, webrtc/, relay/, memory/, pairing/
    session/                    # GameSession, LocalSession, HostSession, ClientSession
    persistence/                # idb repositories, migrations
    platform/                   # web/, capacitor/, index.ts (selects at build time)
    stores/                     # Zustand stores
    ui/                         # screens/, game/, board/, components/, art/, hooks/, theme/
    board3d/                    # the 3D board renderer and its models; knows no rules (ADR-011)
    i18n/                       # string catalogue (en)
    brand/                      # the ONLY place with product name and brand strings
    app/                        # bootstrap, providers, router-less screen machine
  public/                       # manifest source, icons, apple-touch icons
  android/                      # Capacitor-generated Android project (committed)
  tests/
    e2e/                        # Playwright
    fixtures/                   # saved games, SDP captures
  tools/                        # lint rules (lint/), banned-terms check; later: simulation CLI, QR codec CLI, device-report scripts
  docs/
```

Test files sit beside code as `*.test.ts`; slow, end-to-end and simulation suites live under `tests/` and `tools/`.

## Module boundaries

The allowed-imports matrix. A cell **Y** means *row may import column*. Anything else is a lint error.

| ↓ imports → | engine | protocol | transport | session | persistence | platform | stores | ui | brand | i18n | board3d | bot | badges |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **engine** | | | | | | | | | | | | | |
| **bot** | Y | | | | | | | | | | | | |
| **badges** | types | | | | | | | | | | | | |
| **protocol** | Y (ADR-010) | | | | | | | | | | | | |
| **transport** | | Y | | | | | | | | | | | |
| **session** | Y | Y | Y | | Y (host saves) | | | | | | | types (ADR-012) | |
| **persistence** | types | types | | | | Y | | | | | | | |
| **platform** | | | | | | | | | | | | | |
| **stores** | types | types | | Y | Y | Y | | | | | | | types (ADR-013) |
| **ui** | types | types | | iface | | Y (hooks) | Y | | Y | Y | types, and `import()` | | types (ADR-013) |
| **board3d** | | | | | | | | | | | | | |
| **brand / i18n** | | | | | | | | | | | | | |

"types" means `import type` only. `app` starts everything and may import every module; it alone loads `bot` and `badges`, with `import()`. "iface" means the `GameSession` interface only, not implementations.

## Enforcement

1. **tsconfig**: `src/engine`, `src/bot` and `src/protocol` compile together as one project (`config/tsconfig.pure.json`) with `lib: ["ES2022"]` and `types: []`, so any DOM, Node or Capacitor type is a compile error. The engine-to-protocol direction is enforced by ESLint rather than the compiler, because they share one project (simplified from separate projects in P1-M1).
2. **ESLint** (`no-restricted-imports` / `import/no-restricted-paths` or `eslint-plugin-boundaries`): encodes the matrix above.
3. **Banned globals in engine, bot, badges and protocol**: `Date`, `Math.random`, `crypto`, `setTimeout`, `localStorage`, `window`, `document`, `fetch` (ESLint `no-restricted-globals`).
4. **No circular imports** (`import/no-cycle`).
5. **CI** runs lint and typecheck as required checks ([ci-cd](../10-development-and-workflow/ci-cd.md)).
6. **Brand strings** (product name, tagline, URLs) only from `src/brand/`, so a rename is a single-file change ([ADR-009](architecture-decisions/adr-009-original-ip-and-branding.md)).

## Naming and style

Summarised in [repository-and-coding-conventions](../10-development-and-workflow/repository-and-coding-conventions.md).

## Dependency management policy

| Rule | Detail |
|---|---|
| Justify every runtime dependency | New runtime dependency needs a line in [technology-stack](technology-stack.md): purpose, size, licence, maintenance state, alternatives. |
| Prefer small and standard | Platform APIs first, then tiny libraries. Avoid frameworks that duplicate React, Vite or the engine. |
| Licences | Permissive only (MIT, Apache-2.0, ISC, BSD, OFL for fonts, CC0 for assets). A CI licence report fails on copyleft. |
| Offline | No dependency may fetch code or assets at runtime. WASM and fonts are bundled and precached. |
| Pinning | Lockfile committed; CI uses `npm ci`. Capacitor core, CLI and platform packages share one major. |
| Updates | Weekly automated PRs (Dependabot or Renovate). Major upgrades of Capacitor, Vite, Tailwind or the PWA plugin need a milestone and a device re-test. |
| Security | `npm audit` in CI (advisory). Review install scripts of new packages. |
| Size | Bundle budgets in [performance-budgets](../09-testing-and-quality/performance-budgets.md) are enforced in CI. |
| Removal | Delete unused dependencies promptly. |

## Dependencies

[system-architecture](system-architecture.md) · [technology-stack](technology-stack.md)

## Testing and Validation

The boundary lint rules are themselves tested: P1-M1 includes a fixture that must fail lint when the engine imports `window`.
