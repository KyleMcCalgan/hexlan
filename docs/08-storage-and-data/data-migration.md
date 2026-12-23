# Data Migration

> **Maturity:** Planning baseline v0.1 · **Area:** Storage · **Phases:** 1, 5, 6 · **Last reviewed:** 2026-12-20

## Purpose

Rules for evolving stored data (settings, saves, rejoin records, database layout) without losing players' games.

## Version axes

| Axis | Where | Governed by |
|---|---|---|
| Database version | IndexedDB `version` | `openDb` upgrade steps |
| Settings schema | `Settings.schema` | settings migrator |
| Save format | `SavedGame.formatVersion` | save migrator |
| State schema | `GameState.schema` | state migrator (part of save migrator) |
| Rules version | `rulesVersion` | not a migration: affects replay only |
| Protocol version | wire | not storage |

## Principles

1. **Forward only.** Newer apps read older data. Older apps refuse newer data with a clear message ("This save needs a newer version").
2. **Pure, tested steps.** `migrate(n → n+1)` is a pure function with a golden fixture before/after. Chains run in order.
3. **Never lose data on failure.** Before migrating a record, keep the original (quarantine copy) until the migrated record validates and commits.
4. **No silent semantic change.** If a migration changes meaning (for example a new rule option defaulted), the default must reproduce old behaviour (`config.newOption = oldBehaviour`).
5. **Idempotent.** Running a migration twice yields the same result.
6. **Small blast radius.** Prefer additive changes (optional fields with defaults) which need no version bump but must still validate.
7. **Export before risky migrations.** A destructive migration prompts "Export your games first".

## Process for a change

1. Decide whether it is additive (no bump) or breaking (bump).
2. Write the migration and its fixture(s) in `tests/fixtures/<store>/vN`.
3. Add the new schema in Zod; keep old schemas for validation of old fixtures.
4. Update this document's history table.
5. Add an entry to the release notes ("Saved games from before X will be converted").

## Rules-version changes

> **As built (D-082):** a save from another `RULES_VERSION` is refused with a message, not converted. The text below is the older plan.

When `RULES_VERSION` increases, existing saves still **resume by state**. The save is marked "created on rules vN" and `replay` verification is skipped. The UI shows a small notice on first resume. If a rule change would make an old in-progress game illegal (for example a stricter invariant), the migration must repair the state or the save is flagged "cannot resume" and offered for export.

## Settings

Unknown settings keys are dropped; missing keys take defaults; invalid values reset to defaults with a one-time notice. Settings never block startup.

## Rejoin records

Rejoin records are **disposable**: any parse problem deletes them. No migration beyond the version field.

## History table (maintained)

| Date | Version | Change | Migration |
|---|---|---|---|
| 2026-12-20 | DB 1, format 1, state 1 | Initial schema | n/a |

## Testing and Validation

Fixture matrix: every historical version × every migration path, run in CI; "newer data in older app" simulated with a version mismatch test; idempotency test; chaos test (fail midway, original preserved).

## Related Documents

[saved-game-format](saved-game-format.md) · [indexeddb-schema](indexeddb-schema.md) · [release-and-update-process](../07-platforms-and-distribution/release-and-update-process.md)
