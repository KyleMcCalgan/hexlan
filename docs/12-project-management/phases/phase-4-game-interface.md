# Phase 4: Game Interface

> **Maturity:** Planning baseline v0.1 · **Area:** Project management · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

Build the complete, accessible, touch-first interface on top of the `GameSession` abstraction, played locally (hot-seat and bots) so the interface does not depend on networking.

## Objective

Reach Gate G4: a full 3- or 4-player game is playable on phones from setup to victory against `LocalSession`.

## Prerequisites

G2 decided (at least GO or GO with constraints); engine through P3-M5 for early milestones, complete engine (G3) for P4-M6 onwards; Q-09 visual direction approved; Q-01 may remain a codename. Design details: [05-interface-and-design](../../05-interface-and-design/visual-direction.md), [06-application-features](../../06-application-features/main-menu-and-settings.md).

## Milestones

### P4-M1 Shell, navigation and theme
**Objective:** App chrome, routing, design tokens and base components.
**Tasks**
- P4-M1-T1 Tokens, themes, fonts ([design-system](../../05-interface-and-design/design-system.md)); asset register created.
- P4-M1-T2 Screens skeleton: menu, lobby, game, settings, help ([layout-and-navigation](../../05-interface-and-design/layout-and-navigation.md)); back handling on Android; safe areas on iOS.
- P4-M1-T3 Base components (Button, Sheet, Dialog, Toast, Tabs, Stepper) with keyboard and screen-reader support.
- P4-M1-T4 i18n scaffolding with one language ([accessibility-and-i18n](../../05-interface-and-design/accessibility-and-i18n.md)).
**Acceptance criteria:** Components documented in a dev gallery; axe clean; no hard-coded strings.
**Risks:** R-08.

### P4-M2 Session interface and LocalSession
**Objective:** The UI talks only to `GameSession`.
**Tasks**
- P4-M2-T1 `GameSession` interface and `LocalSession` (hot-seat, bots) ([session-abstraction](../../02-architecture/session-abstraction.md)).
- P4-M2-T2 Zustand stores subscribing to session views; derived selectors; no engine imports in UI.
- P4-M2-T3 Hot-seat privacy: "pass the phone" interstitial before hidden hands show.
**Acceptance criteria:** Contract tests pass against `LocalSession` (reused later for `HostSession`/`ClientSession`).
**Risks:** R-19.

### P4-M3 Board renderer
**Objective:** An SVG board that is crisp, performant and accessible.
**Tasks**
- P4-M3-T1 Render hexes, tokens, harbours, pieces, robber ([board-rendering](../../05-interface-and-design/board-rendering.md)).
- P4-M3-T2 Pan/zoom with pinch and double-tap; 44 px minimum targets for vertices/edges via enlarged hit areas.
- P4-M3-T3 Legal-placement highlighting driven by `getLegalActions`.
- P4-M3-T4 Accessible alternative (list of legal spots, focus order).
**Acceptance criteria:** 60 fps pan on reference devices ([performance-budgets](../../09-testing-and-quality/performance-budgets.md)); a mis-tap rate test with five users on a phone is acceptable.
**Risks:** R-14.

### P4-M4 Setup and turn UI
**Objective:** From lobby-less start to the first full turn.
**Tasks**
- P4-M4-T1 Local game setup (players, names, colours, config) ([lobby-and-player-setup](../../06-application-features/lobby-and-player-setup.md)).
- P4-M4-T2 Setup placements, dice roll with animation (skippable), turn banner, end turn ([interaction-and-animation](../../05-interface-and-design/interaction-and-animation.md)).
- P4-M4-T3 Player info and hand display ([game-board-and-player-info](../../06-application-features/game-board-and-player-info.md)).
**Acceptance criteria:** A scripted user can complete setup and 5 turns by touch only.

### P4-M5 Building and robber UI
**Tasks**
- P4-M5-T1 Build menu with costs and availability reasons ([building-and-robber-interface](../../06-application-features/building-and-robber-interface.md)).
- P4-M5-T2 Discard UI, robber placement and steal selection.
- P4-M5-T3 Undo for placement before confirm (tap-confirm pattern); no undo after commit.
**Acceptance criteria:** Every robber flow (no victims, one victim, many) demonstrated; disabled actions explain why.
**Risks:** R-07.

### P4-M6 Trading UI
**Tasks**
- P4-M6-T1 Bank/harbour trading ([trading-interface](../../06-application-features/trading-interface.md)).
- P4-M6-T2 Player trade composer, incoming offer sheet, accept/decline/counter.
- P4-M6-T3 Hot-seat flow for offers addressed to other local players.
**Acceptance criteria:** All trade paths covered by Playwright tests; clear feedback on resource insufficiency.

### P4-M7 Development cards, HUD and log
**Tasks**
- P4-M7-T1 Development card hand and play flows ([development-card-interface](../../06-application-features/development-card-interface.md)).
- P4-M7-T2 Victory points, longest road, largest army indicators; game-over summary ([game-history-and-summary](../../06-application-features/game-history-and-summary.md)).
- P4-M7-T3 Event log with redaction-aware text.
**Acceptance criteria:** A full game ends with a correct summary screen; log matches the event stream.

### P4-M8 Settings, saves and help
**Tasks**
- P4-M8-T1 Settings ([main-menu-and-settings](../../06-application-features/main-menu-and-settings.md)).
- P4-M8-T2 Save/resume local games with IndexedDB ([saved-games](../../06-application-features/saved-games.md), [indexeddb-schema](../../08-storage-and-data/indexeddb-schema.md)); export/import.
- P4-M8-T3 Help and tutorial per Q-08 working default ([tutorial-and-help](../../06-application-features/tutorial-and-help.md)).
**Acceptance criteria:** Kill-and-resume restores the exact state; import of a damaged file shows a clean error.
**Risks:** R-20.

### P4-M9 Accessibility, i18n pass and gate review
**Tasks**
- P4-M9-T1 Accessibility audit: screen reader walkthrough, 150% text, reduced motion, colour-blind check, contrast ([accessibility-and-i18n](../../05-interface-and-design/accessibility-and-i18n.md)).
- P4-M9-T2 Performance audit against budgets on reference devices.
- P4-M9-T3 Visual review for generic or reference-game resemblance ([legal-and-ip](../../01-project-overview/legal-and-ip.md)).
- P4-M9-T4 G4 report.
**Acceptance criteria:** G4 checklist complete.

## Gate G4

[Criteria](../../09-testing-and-quality/acceptance-criteria.md#g4-interface-phase-4).

## Interfaces to later phases

The session contract tests and the mock transport allow Phase 5 to be built without UI changes except lobby/connection screens.

## Related Documents

[phase-plan](../phase-plan.md) · [layout-and-navigation](../../05-interface-and-design/layout-and-navigation.md) · [testing-strategy](../../09-testing-and-quality/testing-strategy.md)
