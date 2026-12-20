# ADR-002: Host-authoritative game with no server

> **Status:** DECIDED (handoff 5.1) · **Date:** 2026-12-20 · **Deciders:** owner · **Phases:** 3, 5

## Context

There is no backend (G-7). Players are in one room. The game has hidden information (hands, development deck) and a shared random process (dice, shuffles). We need one source of truth, cheat resistance against casual tampering, and simple conflict handling.

## Decision

One player's device is the **host**. Its engine is the only place where actions are validated and applied. Clients send *intents*; the host replies with accepted/rejected results and **per-seat projected views**. Clients never run authoritative game logic.

## Alternatives considered

| Option | Pros | Cons | Why not |
|---|---|---|---|
| Lock-step replicated engines | Resilient to host loss in principle | Needs identical determinism on every device; hidden info needs cryptographic commitment; desync debugging is painful | Large complexity; hidden info fails without crypto |
| Peer-to-peer mesh | No single host | N(N-1)/2 connections, QR exchanges and failure modes | Pairing cost explodes with QR signalling |
| Central cloud server | Easy reconnection | Needs internet and money | Violates G-1 and G-7 |
| Trust-the-client with host as relay | Simple | Cheating and desync | Violates "clients not trusted" |

## Consequences

- Host loss ends the live session; the game resumes from the host's save with all seats re-pairing ([disconnection-and-reconnection](../../04-networking/disconnection-and-reconnection.md)).
- **Host migration is DEFERRED**: with per-seat hidden information, handing the secret state to a client reveals everything to that client, and the other clients would need new pairings anyway (F-12).
- The host phone is a privileged device: it can see all state in principle. This is acceptable among friends and documented in [threat-model](../../11-security-and-reliability/threat-model.md).
- All security-relevant checks live in one place ([message-validation-and-session-integrity](../../11-security-and-reliability/message-validation-and-session-integrity.md)).

## Validation

Session contract tests, adversarial-client tests (P5-M4), and the 60-minute soak test (Gate G2/G5).

## Related

[ADR-007](adr-007-deterministic-engine-and-projections.md) · F-11 · F-12 · REQ-NET-03
