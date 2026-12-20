# Gate Reports

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Each phase ends in a gate. The gate report is the evidence that the phase's criteria were met. Reports are created **at the gate**, not in advance; none exist yet.

## File names

`g0-report.md` to `g6-report.md`.

## Index

| Gate | Report | Result | Date | Signed off by |
|---|---|---|---|---|
| G0 | not yet created | | | |
| G1 | not yet created | | | |
| G2 | not yet created | | | |
| G3 | not yet created | | | |
| G4 | not yet created | | | |
| G5 | not yet created | | | |
| G6 | not yet created | | | |

## Report template

```markdown
# Gate Gn Report: <title>

> **Maturity:** Gate report · **Date:** YYYY-MM-DD · **Build:** <commit/version>

## Result
PASS / PASS WITH CONSTRAINTS / FAIL

## Criteria
Copy the checklist from acceptance-criteria.md. For each: PASS / FAIL / UNVERIFIED, with an evidence link (CI run, device record, test report).

## Evidence
Links and short summaries; device table; numbers.

## Deviations and waivers
Each with a decision id.

## Risks changed
R-ids with new status.

## Decisions
Decision-log ids, ADRs created or updated.

## Next
What starts now; what remains open.

## Sign-off
Owner: <name>, <date>
```

## Rules

1. A gate cannot pass with an UNVERIFIED mandatory criterion unless the owner waives it in the decision log.
2. G2 must state the exact devices and OS versions used.
3. Update [milestone-tracker](../milestone-tracker.md) when a report is filed.

## Related Documents

[acceptance-criteria](../../09-testing-and-quality/acceptance-criteria.md) · [phase-plan](../phase-plan.md)
