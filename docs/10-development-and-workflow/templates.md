# Templates

> **Maturity:** Planning baseline v0.1 · **Area:** Workflow · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

Copy-paste templates so documents, decisions and reports have a consistent shape.

## 1. Documentation page

```markdown
# Title

> **Maturity:** Planning baseline v0.1 · **Area:** <area> · **Phases:** <n> · **Last reviewed:** YYYY-MM-DD

## Purpose
## Scope
## Overview
## Requirements
Cite REQ ids from docs/01-project-overview/requirements.md
## Architecture / Implementation
## Dependencies
## Constraints and Limitations
## Testing and Validation
## Related Documents
## Open Questions
Cite Q ids; state the working default
```

Rules: sections that do not apply are omitted rather than left empty; every claim about platform behaviour cites an evidence id (E-nn) or is labelled UNVERIFIED; status labels follow [docs/README.md](../README.md#status-labels).

## 2. Architecture Decision Record

See [the ADR template](../02-architecture/architecture-decisions/README.md#template). Use `adr-nnn-short-title.md`; add a row to the index.

## 3. Decision log entry

| ID | Date | Decision | Status | Why (one line) | Source / ADR | Decided by |
|---|---|---|---|---|---|---|
| D-nnn | YYYY-MM-DD | | DECIDED / RECOMMENDED / SUPERSEDED | | link | owner / agent |

## 4. Open question

| ID | Question | Why it matters | Working default | Needed by | Owner | Status |
|---|---|---|---|---|---|---|

## 5. Risk entry

| ID | Risk | Likelihood (L/M/H) | Impact (L/M/H) | Early signal | Mitigation | Contingency | Owner | Status |
|---|---|---|---|---|---|---|---|---|

## 6. Milestone entry (phase files)

```markdown
### Pn-Mm Title
**Objective:** one sentence
**Prerequisites:** milestone ids, decisions
**Tasks:** Pn-Mm-T1 ... (each: what, where, size)
**Dependencies / interfaces:** 
**Deliverables:** files, artefacts
**Acceptance criteria:** checkable bullets (with evidence required)
**Testing:** automated + real-device
**Risks:** R-ids
**Docs to update:**
```

## 7. Agent completion report (paste in the PR)

```text
Milestone/task: <ID and title>
Summary: <2-3 sentences>
Files changed: <list>
Docs updated: <list or "none needed" + reason>
Acceptance criteria: <criterion: met / not met / n/a + evidence>
Tests: <added/run, results>
Device testing: <devices, versions, results, or "not applicable">
Assumptions: <anything not in the docs>
Status label changes: <X: PROPOSED -> IMPLEMENTED>
New open questions / risks: <IDs>
Follow-ups: <next steps, blockers>
```

## 8. Real-device test record

```markdown
# Run <id> – <date>
Operator: ...  Build: <version/commit>
Devices: | ID | Model | OS | Browser/WebView | Role |
Network: <router model / hotspot owner / isolation>
Cell: <host>-<client>-<variant>
| # | scan offer (s) | scan answer (s) | connect (s) | candidate types | result | failure code | notes |
Summary: successes/attempts, median and worst pairing time
Observations / photos:
```

## 9. Pull request description

```markdown
## What and why
## Milestone / task
## Docs updated
## Tests
## Device testing
## Risks / follow-ups
## Completion report (paste section 7)
```

## 10. Release notes

```markdown
## vX.Y.Z (date)
### Highlights
### Changes
### Compatibility: all players must update? yes/no (protocol N, rules N, save format N)
### Known issues
### Install / update
```

## Related Documents

[agent-workflow](agent-workflow.md) · [AGENTS.md](../../AGENTS.md) · [decision-log](../12-project-management/decision-log.md)
