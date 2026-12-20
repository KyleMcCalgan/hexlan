# Decision Log

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

A chronological, one-line-per-decision record. Significant architectural decisions have a full [ADR](../02-architecture/architecture-decisions/README.md); smaller ones live only here.

**Status meaning.** DECIDED: confirmed by the owner in the original handoff. RECOMMENDED: proposed by the architecture review, awaiting owner acceptance (agents may proceed). SUPERSEDED: replaced (link to the replacement).

## Confirmed decisions from the handoff

| ID | Date | Decision | Status | Why | Source |
|---|---|---|---|---|---|
| D-001 | 2026-12-20 | Offline-first: a game needs no internet | DECIDED | Core vision | G-1 |
| D-002 | 2026-12-20 | One React + TypeScript codebase for web (PWA) and Android (Capacitor APK) | DECIDED | Cost and maintainability | [ADR-001](../02-architecture/architecture-decisions/adr-001-shared-codebase.md) |
| D-003 | 2026-12-20 | iPhone is served as a PWA, with no App Store and no paid Apple account | DECIDED | Cost | [ADR-004](../02-architecture/architecture-decisions/adr-004-pwa-distribution.md) |
| D-004 | 2026-12-20 | Android is a Capacitor-wrapped APK distributed outside the Play Store | DECIDED | Cost, control | [ADR-005](../02-architecture/architecture-decisions/adr-005-capacitor-android.md) |
| D-005 | 2026-12-20 | Host-authoritative multiplayer; clients are untrusted renderers | DECIDED | Simplicity, fairness | [ADR-002](../02-architecture/architecture-decisions/adr-002-host-authoritative.md) |
| D-006 | 2026-12-20 | WebRTC data channels for transport; QR codes for signalling; no signalling server | DECIDED | Offline, no cost | [ADR-003](../02-architecture/architecture-decisions/adr-003-webrtc-transport.md) |
| D-007 | 2026-12-20 | Any device (iOS or Android) may be host | DECIDED | Cross-platform goal G-2 | G-2 |
| D-008 | 2026-12-20 | Local persistence in IndexedDB; no accounts | DECIDED | Offline, privacy | G-5, G-6 |
| D-009 | 2026-12-20 | GitHub Pages and Actions for hosting and CI; GitHub Releases for APKs | DECIDED | Cost | G-7 |
| D-010 | 2026-12-20 | React, TypeScript, Vite, Tailwind, Zustand, `vite-plugin-pwa`, Capacitor as the stack | DECIDED | Handoff choice | [technology-stack](../02-architecture/technology-stack.md) |
| D-011 | 2026-12-20 | The genre-standard base rules (as in the handoff) as the reference rules, with configurability | DECIDED | Product vision | [rules-reference](../03-game-engine/rules-reference.md) |

## Recommendations from the architecture review

| ID | Date | Decision | Status | Why | Source |
|---|---|---|---|---|---|
| D-012 | 2026-12-20 | The engine is pure, deterministic and serialisable (PRNG in state), with per-seat projections; the network never sends secrets | RECOMMENDED | F-11, replay, testing | [ADR-007](../02-architecture/architecture-decisions/adr-007-deterministic-engine-and-projections.md) |
| D-013 | 2026-12-20 | Phase 2 is a hard go/no-go gate on real devices (G2); engine and networking run in parallel | RECOMMENDED | Existential risk first | [poc-plan](../04-networking/poc-plan.md) |
| D-014 | 2026-12-20 | Use a compact binary signalling payload (94 B, QR v6) instead of raw SDP (686 B, QR v21) | RECOMMENDED | Scan reliability | [ADR-006](../02-architecture/architecture-decisions/adr-006-qr-signalling-compact-codec.md) |
| D-015 | 2026-12-20 | Non-trickle ICE, no STUN/TURN, `iceServers: []`, ≤ 3 IPv4 candidates, camera-active pairing mode | RECOMMENDED | F-02, F-03 | [ice-and-connectivity](../04-networking/ice-and-connectivity.md) |
| D-016 | 2026-12-20 | Reconnection is a first-class rejoin flow (seat tokens, auto-pause, a new QR exchange); no automatic reconnection promised | RECOMMENDED | F-01 | [disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md) |
| D-017 | 2026-12-20 | Host migration is DEFERRED; recovery is by host resume from save | RECOMMENDED | F-12 | [host-lifecycle](../04-networking/host-lifecycle.md) |
| D-018 | 2026-12-20 | Introduce a `GameSession` abstraction (`LocalSession`, `HostSession`, `ClientSession`) so the UI is built before networking | RECOMMENDED | F-13 | [session-abstraction](../02-architecture/session-abstraction.md) |
| D-019 | 2026-12-20 | Protocol and rules versions must match exactly between players; app version may differ (R-05) | RECOMMENDED | F-07 | [message-protocol](../04-networking/message-protocol.md) |
| D-020 | 2026-12-20 | Target Android SDK 36 (not 37) until local-network permission behaviour is verified | RECOMMENDED | F-09 | [android-and-capacitor](../07-platforms-and-distribution/android-and-capacitor.md) |
| D-021 | 2026-12-20 | Use a codename ("Hexlan") and original naming, art and wording; never the reference game's names or assets | RECOMMENDED | F-10 | [ADR-009](../02-architecture/architecture-decisions/adr-009-original-ip-and-branding.md) |
| D-022 | 2026-12-20 | Enforce module boundaries with ESLint rules and a documented import matrix | RECOMMENDED | Multi-agent development | [application-structure](../02-architecture/application-structure.md) |
| D-023 | 2026-12-20 | No service worker inside Capacitor; assets bundled in the APK | RECOMMENDED | F-15 | [service-worker-and-offline](../07-platforms-and-distribution/service-worker-and-offline.md) |
| D-024 | 2026-12-20 | Two-player mode ships as **experimental**; rules chosen by simulation | RECOMMENDED | F-19 | [two-player-rules](../03-game-engine/two-player-rules.md) |
| D-025 | 2026-12-20 | Android distribution through signed APK on GitHub Releases, with developer verification route chosen early | RECOMMENDED | F-08 | [ADR-008](../02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md) |
| D-026 | 2026-12-20 | Scan with `barcode-detector` backed by bundled and precached zxing-wasm; text fallback | RECOMMENDED | F-17 | [qr-connection-flow](../04-networking/qr-connection-flow.md) |
| D-027 | 2026-12-20 | Host autosaves after every accepted action using double-slot writes; export/import for backups | RECOMMENDED | F-16 | [game-recovery](../08-storage-and-data/game-recovery.md) |
| D-028 | 2026-12-20 | No analytics, telemetry or third-party calls | RECOMMENDED | G-5, privacy | [privacy](../11-security-and-reliability/privacy.md) |
| D-029 | 2026-12-20 | Docs are the source of truth; PRs update docs; status labels and ids are mandatory | RECOMMENDED | G-9 | [agent-workflow](../10-development-and-workflow/agent-workflow.md) |
| D-030 | 2026-12-20 | Verdict: **Conditional GO**: proceed through Phases 0–2 only until Gate G2 | RECOMMENDED | Risk | [architecture-review](../00-review/architecture-review.md) |

## Owner decisions recorded in Phase 0 (2026-12-20)

| ID | Date | Decision | Status | Why | Source |
|---|---|---|---|---|---|
| D-031 | 2026-12-20 | The repository is **public** (needed so the PWA can be downloaded from GitHub Pages). The reference game is called **"voldemort"** in all repository content; its real name never appears in any file, filename, URL, commit message or issue. | DECIDED | Q-11. Public hosting is free; the codename keeps the name out of the public repo | [legal-and-ip](../01-project-overview/legal-and-ip.md#naming-the-reference-game-in-this-repository-decided-see-d-031) |
| D-032 | 2026-12-20 | Keep **"Hexlan"** as the codename for now. The final product name is not chosen (new question Q-23). Repo name, `appId` and Pages URL use the codename and are treated as disposable; a later rename means re-installing the PWA. | DECIDED | Q-01 answered with the working default | [brand-direction](../13-assets-and-branding/brand-direction.md) |
| D-033 | 2026-12-20 | **No licence chosen yet** for our own code and art. `package.json` says `UNLICENSED`. Without a licence file others may view but not reuse the code. Choosing one is new question Q-24. | DECIDED | Q-22 answered with the working default | [licensing-and-attribution](../13-assets-and-branding/licensing-and-attribution.md) |
| D-034 | 2026-12-20 | Test devices: **Samsung Galaxy S22** (Android), **iPad 10th generation**, and a **borrowed iPhone 13** (belongs to the owner's partner). OS versions are not yet known. The iPad is used for early PWA checks; any result labelled "iPhone" needs the iPhone 13. | DECIDED (OS versions PROVISIONAL) | Q-02 | [real-device-testing](../09-testing-and-quality/real-device-testing.md) |
| D-035 | 2026-12-20 | The **supported OS floor is the OS version those three devices run**. The Capacitor build floor (Android API 24) stays in the build config because the toolchain needs it, but is not promised or tested. iOS 18.4+ is still advised for hosting (wake lock). Exact floor numbers are PROVISIONAL until the versions are recorded. | DECIDED (numbers PROVISIONAL) | Q-03 (kept open for the numbers) | [platform-compatibility](../04-networking/platform-compatibility.md) |
| D-036 | 2026-12-20 | Android distribution plans for the **free limited-distribution** developer-verification route (up to 50 devices). Eligibility and registration steps are unconfirmed and nothing has been registered. | DECIDED | Q-04 | [ADR-008](../02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md) |
| D-037 | 2026-12-20 | Performance reference devices: the **Galaxy S22** (Android) and the **iPhone 13** (iPhone). The S22 is a 2022 flagship, so budgets calibrated on it may be optimistic for low-end phones. | DECIDED | Q-17 | [performance-budgets](../09-testing-and-quality/performance-budgets.md) |
| D-038 | 2026-12-20 | Phase 1 starts on the owner's instruction before Gate G0 is formally closed. Open G0 items: the GitHub remote was not yet created (done later, see D-040), tooling is not yet verified on a clean machine (P0-M3-T5), device OS versions are unknown (Q-03), and Q-09 and Q-12 are deferred to their milestones. Work needing the remote waited for the owner's go-ahead, which came with D-040. | DECIDED | Owner instruction | [phase-1-foundation](phases/phase-1-foundation.md) |
| D-039 | 2026-12-20 | Phase 1 toolchain: Node 24 installed on the dev machine via winget (owner approved); TypeScript pinned to 6.0.3 because typescript-eslint does not yet support 7; Vitest 5, ESLint 10, Vite 8, Tailwind 4, React 19; boundary rules via `@typescript-eslint/no-restricted-imports`; `eslint-plugin-jsx-a11y` deferred to Phase 4 (no ESLint 10 support); inline `eslint-disable` forbidden. Full list in [technology-stack](../02-architecture/technology-stack.md#pinned-versions-verified-2026-12-20-p1-m1). | DECIDED | P1-M1; owner chose Node 24 | [technology-stack](../02-architecture/technology-stack.md) |
| D-040 | 2026-12-20 | The public GitHub repository `KyleMcCalgan/hexlan` was created and pushed with the owner's approval (the repo name uses the codename, D-032). Commits are authored with the owner's GitHub noreply address so the personal email is not public. The project root was simplified at the owner's request: six tsconfig files became four (`config/` holds three), engine and protocol compile as one pure project, and `.editorconfig`, `.java-version`, `.prettierignore`, `prettier.config.js` and `eslint/` were removed or folded into `package.json` and `tools/lint/`. | DECIDED | Owner instruction | [application-structure](../02-architecture/application-structure.md) |
| D-041 | 2026-12-20 | CI contradiction resolved: [phase-1-foundation](phases/phase-1-foundation.md) (a merged commit deploys to Pages) wins over the earlier `ci-cd.md` text (deploy on tags only). Pages deploys from `main` during Phases 1 to 5 and from tags from P6-M2, and stays disabled until the owner sets `PAGES_ENABLED`. P1-M2-T2 (debug APK job) moves to P1-M4 because it needs the Capacitor `android/` project. | DECIDED | Doc conflict found in P1-M2 | [ci-cd](../10-development-and-workflow/ci-cd.md) |
| D-042 | 2026-12-20 | P1-M3: the 4 moderate `glob`/`minimatch` advisories reached through `workbox-build` are accepted (build-time only, no untrusted input, no non-breaking fix). Placeholder icons come from a dependency-free generator (`tools/make-icons.mjs`). Installability is verified with Chrome's CDP check because Lighthouse 13.9.1 no longer has a PWA category or installability audit (verified). The service worker does not claim clients, so a first visit is uncontrolled and updates apply on the next launch or on **Update now**. | DECIDED | P1-M3 | [pwa-overview](../07-platforms-and-distribution/pwa-overview.md) |
| D-043 | 2026-12-20 | Plan order changed at the owner's request: the iPad/iPhone PWA device check (the iPhone half of P1-M5) comes first; the Android shell (P1-M4 and the Android half of P1-M5) is **parked**, so Gate G1 stays open; P4-M1 (design tokens, fonts, base components, a design preview screen) starts before Gate G2. The owner accepts that a networking no-go at G2 could change the product. The design preview screen ships in the web build during Phases 1 to 5 so it can be viewed on phones, and is removed from release builds in Phase 6. | DECIDED | Owner instruction; [phase-plan](phase-plan.md) allows Phase 4 before G2 if the owner accepts the risk | [phase-plan](phase-plan.md) |
| D-044 | 2026-12-20 | Q-09: the visual direction ("survey map, printed in two inks", Fraunces and Atkinson Hyperlegible, themed resource names) is approved as the **starting point**; details stay open to change. | DECIDED | Q-09 | [visual-direction](../05-interface-and-design/visual-direction.md) |
| D-045 | 2026-12-20 | Q-10: light theme only for now; tokens stay structured so a dark theme can be added later (FE-09). | DECIDED | Q-10 | [design-system](../05-interface-and-design/design-system.md) |
| D-046 | 2026-12-20 | Q-20: generative tools **may** help create art or audio, but only after the tool's terms are reviewed and recorded per asset in the asset register, and only with the owner's say-so each time. None has been used so far. | DECIDED | Q-20 | [asset-inventory-and-guidelines](../13-assets-and-branding/asset-inventory-and-guidelines.md) |
| D-047 | 2026-12-20 | The first 2D look was rejected by the owner. A standalone 3D board prototype is explored in `prototypes/board-3d/` (Three.js and Blender-made GLBs), outside the app, root lint, tests and CI. Adopting it requires an ADR (new runtime dependency; reverses the rejection of Three.js in the stack doc; budgets). The SVG board stays the fallback and the 2D look is not polished further for now. | DECIDED | Owner request | [board-3d-prototype](../05-interface-and-design/board-3d-prototype.md) |
| D-048 | 2026-12-20 | Blender modelling is deferred to a later session on the owner's machine, which has Blender; this machine has none. A TODO list is in the prototype README. The third-party `blender-web-3d` skill was reviewed (commit 858762f, MIT, no hooks or commands) but not installed. | DECIDED | Owner answer | [prototype README](../../prototypes/board-3d/README.md) |
| D-049 | 2026-12-20 | Identity: the owner said the mockup is distinct enough and, for a private game for the owner and their partner, imitating it closely would be fine. The repository and the Pages site are **public** (D-031), so AGENTS.md rule 5 and [legal-and-ip](../01-project-overview/legal-and-ip.md) stay in force: the prototype keeps the style but not the reference game's identity-bearing elements. Whether the project is private is Q-25. | DECIDED (stands until Q-25 changes it) | Owner statement conflicts with D-031 | [board-3d-prototype](../05-interface-and-design/board-3d-prototype.md) |

## Template

See [templates](../10-development-and-workflow/templates.md#3-decision-log-entry). Add new rows at the end of the relevant table; never renumber.

## Related Documents

[open-questions](open-questions.md) · [adr index](../02-architecture/architecture-decisions/README.md) · [changes-from-handoff](../00-review/changes-from-handoff.md)
