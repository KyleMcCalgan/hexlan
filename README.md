# Hexlan (working title)

An offline-first, cross-platform, local multiplayer hex-island trading and building board game for 2 to 4 players sitting in the same room. One codebase ships as an installable PWA (iPhone) and a Capacitor Android APK. Players connect directly over a phone hotspot or local Wi-Fi: no accounts, no servers, no internet during play.

> **Name:** "Hexlan" is a working codename only. The product name is an open decision (see [docs/12-project-management/open-questions.md](docs/12-project-management/open-questions.md), Q-01). The app must not use the reference game's name or assets ([docs/01-project-overview/legal-and-ip.md](docs/01-project-overview/legal-and-ip.md)).

## Status

**Phase 0: planning baseline.** There is no application code yet. The `docs/` directory is the source of truth. The immediate next step is the networking proof of concept (Phase 2), preceded by the foundation (Phase 1).

| Item | State |
|---|---|
| Documentation | Planning baseline v0.1 complete |
| Architecture | Conditional GO, gated on the Phase 2 device tests |
| Code | Not started |

## Where to start

- **Everyone:** [docs/README.md](docs/README.md) (index, status labels, reading order)
- **Coding agents:** [AGENTS.md](AGENTS.md) first, then the documents it names for your area
- **Owner:** [docs/00-review/architecture-review.md](docs/00-review/architecture-review.md), then [open-questions.md](docs/12-project-management/open-questions.md)

## At a glance

| Area | Choice |
|---|---|
| UI | React, TypeScript, Vite, Tailwind CSS, Zustand |
| Game rules | Pure TypeScript engine (no DOM, no network) |
| Multiplayer | Host-authoritative, WebRTC data channels, QR-code signalling |
| iOS | Installable PWA on GitHub Pages |
| Android | Capacitor APK from GitHub Releases |
| Storage | IndexedDB |
