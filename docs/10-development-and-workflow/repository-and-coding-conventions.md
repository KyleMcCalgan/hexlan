# Repository and Coding Conventions

> **Maturity:** Planning baseline v0.1 · **Area:** Workflow · **Phases:** 1+ · **Last reviewed:** 2026-12-20

## Purpose

Rules that keep a codebase written by several agents consistent. Enforced by tooling wherever possible.

## Repository

- Single package; layout in [application-structure](../02-architecture/application-structure.md).
- Default branch `main`: direct pushes are allowed while the owner is the only developer and is testing on devices (D-058); no force pushes or deletion, linear history.
- **Branches:** `feat/<area>-<short>`, `fix/...`, `docs/...`, `chore/...`; milestone work may use `p<phase>-m<n>/<short>`.
- **Commits:** Conventional Commits (`feat(engine): add longest road`), scope = folder; body explains why; reference the milestone (`P3-M4`) and decision ids (`D-012`, `ADR-007`). No reference-game names.
- **PR template:** summary, milestone id, docs updated, tests, device testing, status label changes, risks; the agent completion report is pasted in.
- **Generated files** (`android/` platform folder, icons) are committed but marked in `.gitattributes`; never hand-edit generated files without noting it in the PR.
- **Secrets** are never committed; a pre-commit/CI secret scan runs.

## TypeScript

| Rule | Detail |
|---|---|
| Strictness | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch` |
| Types | Prefer `type` aliases and discriminated unions; no enums (use string-literal unions); no `any` (use `unknown` + parsing); no non-null `!` in engine or protocol |
| Exports | Named only; each folder has an `index.ts` as its public surface; deep imports across modules are lint errors |
| Immutability | Treat state as immutable; mutate only inside Immer producers; `readonly` on public types |
| Errors | Return `Result`-like values for expected failures (engine, protocol, decode); throw only for programmer errors; never swallow errors silently |
| Async | `async/await`; every promise handled; no floating promises (lint rule) |
| IDs | Branded string types for `SeatId`, `HexId`, `VertexId`, `EdgeId`, `ActionId` |
| Time and randomness | Only in `platform`, `session` (injected clock) and `persistence`; never in `engine`/`protocol` |
| Dependencies | Via the module's interface; construct in `app/` (simple dependency injection by parameters) |

## Naming

Files `kebab-case.ts`; React components `PascalCase.tsx`; functions `camelCase`; types `PascalCase`; constants `SCREAMING_SNAKE` only for true constants (`PROTOCOL_VERSION`); test files `*.test.ts(x)` beside the code; fixtures under `tests/fixtures`. Action and event names match [actions-and-events](../03-game-engine/actions-and-events.md) exactly (`SCREAMING_SNAKE`).

## React and UI

- Function components and hooks only; one component per file; props typed; no inline styles except dynamic geometry.
- No business logic in components: call session methods; derive display data in selectors.
- Stores are small and separated by concern (`useSessionStore`, `useSettingsStore`, `useUiStore`); no store holds engine state beyond the view it receives.
- Strings via the i18n catalogue; styles via Tailwind tokens; icons from the icon set; no hard-coded colours.
- Accessibility attributes are part of the component, not an afterthought; see [accessibility-and-i18n](../05-interface-and-design/accessibility-and-i18n.md).
- Avoid generic AI-looking UI patterns listed in [visual-direction](../05-interface-and-design/visual-direction.md).

## Lint and format

ESLint flat config with: TypeScript-ESLint strict, React hooks, import boundaries and cycles, banned globals in engine/protocol, no raw strings in JSX (allow-list), accessibility plugin. Prettier for format (no debates); `lint-staged` runs on commit; CI runs the full check.

## Comments and documentation in code

Comment *why*, not *what*. Every public function in `engine`, `protocol`, `session` has a short doc comment stating inputs, outputs and invariants. Link to the doc that specifies it (`// See docs/03-game-engine/building-rules.md`). When code departs from a doc, update the doc in the same PR.

## Logging

A tiny logger with levels writing to the diagnostics ring buffer; never log secrets (tokens, hands of other seats, SDP in full); no `console.log` in committed code (lint).

## Security hygiene in code

Validate all external input (messages, saves, QR contents, imported files) with Zod before use; no `eval`, no `innerHTML` with dynamic data; sanitise names for display (React escapes by default); constant-time comparison for tokens.

## Tests in code review

A PR that changes behaviour without a test is incomplete. Snapshot tests are allowed only for stable, reviewed output (geometry, fixtures).

## Related Documents

[agent-workflow](agent-workflow.md) · [ci-cd](ci-cd.md) · [application-structure](../02-architecture/application-structure.md)
