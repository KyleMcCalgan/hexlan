# Task Breakdown

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

How milestones are divided into agent-sized tasks, how tasks are named and sized, and which tasks cannot be done by an agent alone. The tasks themselves are listed per milestone in the [phase files](phases/phase-1-foundation.md).

## Task identifiers

`Pn-Mm-Tk`, for example `P3-M4-T2`. Ids are stable; if a task is split, use `P3-M4-T2a`, `P3-M4-T2b`. A GitHub issue per milestone and a checklist item per task is the suggested tracking shape; the phase file stays the source of truth.

## Sizing

| Size | Meaning | Typical output |
|---|---|---|
| XS | Under 1 hour | A config change, a doc fix |
| S | Part of a session | One module with tests |
| M | One session of focused work | A feature across 2-4 files with tests and doc updates |
| L | Several sessions | Should be split before starting |

**A task given to an agent should be S or M, touch one area, and have checkable acceptance criteria.** Larger work is split first.

## Task rules

1. Read the task's docs first: the milestone entry, the linked design docs and [AGENTS.md](../../AGENTS.md).
2. Work inside the module boundaries; cross-boundary changes need a note in the PR and sometimes an ADR.
3. Tests with the code; docs in the same PR.
4. Finish with the [completion report](../10-development-and-workflow/templates.md#7-agent-completion-report-paste-in-the-pr).
5. Anything not in the docs is an **assumption**; list it in the report and raise a question id if it matters.

## Tasks that need the owner or physical devices

| Kind | Examples | Notes |
|---|---|---|
| Decisions | Q-01 (Q-23), Q-12 (Q-04 and Q-09 are closed) | Agents prepare options and recommend |
| Device sessions | P1-M5, P2-M3 to P2-M6, P5-M5, P5-M6, P6-M4 | An agent prepares scripts, forms and analysis; a person operates phones |
| Accounts and secrets | GitHub repository, signing key, Android verification registration | Agents never hold production signing keys |
| Legal review | Name clearance, licence choice | Not delegated to an agent |
| Beta night | P6-M4 | People |

## Suggested agent roles

| Role | Typical milestones | Primary docs |
|---|---|---|
| Foundation/tooling | P1-* | development-setup, ci-cd, technology-stack |
| Networking | P2-*, P5-* | 04-networking |
| Engine | P3-* | 03-game-engine |
| UI | P4-* | 05-interface-and-design, 06-application-features |
| Platform/release | P1-M3/M4, P6-M2 | 07-platforms-and-distribution |
| QA/test | all | 09-testing-and-quality |
| Docs/PM | P0-*, P6-M5 | 12-project-management |

Roles are conventions, not separate tools; one agent can play several as long as it respects the boundaries.

## Critical path items

P0-M3 (devices) → P1-M5 (real-device skeleton) → P2-M1/M2 → P2-M4 (matrix) → G2. Everything else has float, as long as G2 is decided before Phase 5.

## Related Documents

[phase-plan](phase-plan.md) · [agent-workflow](../10-development-and-workflow/agent-workflow.md) · [milestone-tracker](milestone-tracker.md)
