# ADR-010: The protocol may import engine schemas

> **Status:** DECIDED (owner approved the option on 2026-12-21) · **Date:** 2026-12-21 · **Deciders:** owner · **Phases:** S1-M1, 2, 3

## Context

The boundary matrix let `protocol` use `import type` from `engine` only. But `GameConfig` is owned by the engine ([configurable-rules](../../03-game-engine/configurable-rules.md)) and protocol messages (`LOBBY_UPDATE`, `START_GAME`) must embed it and reject malformed copies at decode time. A type cannot validate anything, so the protocol could not check a config without a second copy of the schema.

## Decision

1. `protocol` may import **values** (Zod schemas and constants) from `engine`, through `engine/index.ts` only. Deep imports stay forbidden.
2. The engine still imports nothing from `protocol`, and both stay pure (no DOM, `Date`, randomness or I/O), so the dependency direction is unchanged.
3. The engine owns the single `GameConfig` schema, its ranges and defaults. The protocol reuses it.

## Consequences

- One source of truth for config ranges, defaults and ids; no drift test needed.
- `tools/lint/boundaries.js` and the matrix in [application-structure](../application-structure.md) change from "types" to "Y" for protocol to engine.
- `transport`, `persistence` and `ui` rows are unchanged.

## Alternatives considered

| Option | Why not |
|---|---|
| Duplicate the config schema in the protocol | Ranges exist twice and can drift; needs a drift test. |
| Carry config as opaque data and validate in the session layer | Protocol decode would no longer fully check every message. |

## Related

[application-structure](../application-structure.md) · [message-protocol](../../04-networking/message-protocol.md) · [configurable-rules](../../03-game-engine/configurable-rules.md) · D-053
