# Hexlan (working title)

An offline-first, cross-platform, local multiplayer hex-island trading and building board game for 2 to 4 players sitting in the same room, or for one against the computer. One codebase ships as an installable PWA (iPhone) and a Capacitor Android APK. Players connect directly over a phone hotspot or local Wi-Fi: no accounts, no servers, no internet during play.

> **Name:** "Hexlan" is a working codename only. The product name is an open decision (see [docs/12-project-management/open-questions.md](docs/12-project-management/open-questions.md), Q-01). The app must not use the reference game's name or assets ([docs/01-project-overview/legal-and-ip.md](docs/01-project-overview/legal-and-ip.md)).

## Status

**Playable, in playtesting (2026-12-23).** A full game for 2 to 4 players works from pairing to the winner screen. It runs as a web app at https://kylemccalgan.github.io/hexlan/ and can be installed from there. Every phone in a game needs the same version.

| Item | State |
|---|---|
| Rules, lobby, pairing by QR code or text, game sessions | Built, with unit, property and browser tests |
| Interface with the 3D board | Built (seven stages and two rounds of feedback), being playtested by the owner |
| Networking on phones | Tried informally, no recorded device tests yet, so not called proven |
| Android APK | Not started |
| Saving a game | Built: an unfinished game can be resumed after either app was closed. Not yet tried on phones |
| Against the computer | Built: two opponents, one against one, offline. Not yet tried on phones |
| Map editor | Built: draw your own island shapes, keep them on the phone, play them. Not yet tried on phones |

Details: [slice-s1-handoff](docs/12-project-management/slice-s1-handoff.md) and [milestone-tracker](docs/12-project-management/milestone-tracker.md).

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
