# Feature Inventory

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** 3-6 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** hot-seat (pass and play) is **cut**; do not build it. Read every 'hot-seat' row below as removed.

## Purpose

Every feature with its release scope, delivery phase and documentation home. Use it to see at a glance what is in v1.0 and where a feature is specified.

**Scope:** **v1.0** ships in the first release. **Later** is DEFERRED. **Test-only** is built but not user-facing.

| Feature | Scope | Phase | Spec |
|---|---|---|---|
| Main menu, settings, about | v1.0 | 4 | [main-menu-and-settings](../06-application-features/main-menu-and-settings.md) |
| Create game, lobby, colours, names, ready | v1.0 | 4, 5 | [lobby-and-player-setup](../06-application-features/lobby-and-player-setup.md) |
| QR pairing (offer/answer scans) | v1.0 | 2, 5 | [qr-connection-flow](../04-networking/qr-connection-flow.md) |
| Text-paste pairing fallback | v1.0 (and dev tool) | 2 | [signalling](../04-networking/signalling.md) |
| Rejoin after disconnect | v1.0; the seat outlives the app (D-082); not yet tried on a device | 5 | [disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md) |
| Seeded board generation, harbours | v1.0 | 3 | [board-generation](../03-game-engine/board-generation.md) |
| Setup placement (snake order) | v1.0 | 3, 4 | [setup-phase](../03-game-engine/setup-phase.md) |
| Dice, production, bank limits | v1.0 | 3, 4 | [dice-and-turns](../03-game-engine/dice-and-turns.md), [resource-system](../03-game-engine/resource-system.md) |
| Build road, settlement, city | v1.0 | 3, 4 | [building-rules](../03-game-engine/building-rules.md), [building-and-robber-interface](../06-application-features/building-and-robber-interface.md) |
| Trading: player, bank, harbour | v1.0 | 3, 4 | [trading-rules](../03-game-engine/trading-rules.md), [trading-interface](../06-application-features/trading-interface.md) |
| Development cards (5 types) | v1.0 | 3, 4 | [development-cards](../03-game-engine/development-cards.md), [development-card-interface](../06-application-features/development-card-interface.md) |
| Robber, discard, steal | v1.0 | 3, 4 | [robber-rules](../03-game-engine/robber-rules.md) |
| Longest Road, Largest Army, victory | v1.0 | 3, 4 | [scoring-and-victory](../03-game-engine/scoring-and-victory.md) |
| Configurable rules (target, discard, friendly robber...) | v1.0 | 3, 4 | [configurable-rules](../03-game-engine/configurable-rules.md) |
| Own harbour rates, preset Busy harbours | Built (D-080); not yet tried on a device | | [configurable-rules](../03-game-engine/configurable-rules.md) |
| 3 and 4 player games | v1.0 | 3 | [rules-reference](../03-game-engine/rules-reference.md) |
| 2 player games | v1.0 flagged *experimental* until validated; the default of a new lobby (D-080) | 3, 6 | [two-player-rules](../03-game-engine/two-player-rules.md) |
| Hot-seat (pass and play, one device) | Cut (D-051) | | [session-abstraction](../02-architecture/session-abstraction.md) |
| Activity log, dice history, end summary | v1.0 | 4 | [game-history-and-summary](../06-application-features/game-history-and-summary.md) |
| Profile on the device: name, colour, random player id | Built (D-081); not yet tried on a device | | [main-menu-and-settings](../06-application-features/main-menu-and-settings.md) |
| Leaderboard over all finished games | Built (D-081); not yet tried on a device | | [game-history-and-summary](../06-application-features/game-history-and-summary.md) |
| Replays of finished games, kept on every player's phone | Built (D-096 to D-098); not yet tried on a device | | [replays](../06-application-features/replays.md) |
| Save and resume an unfinished game | Built (D-082); not yet tried on a device | 5 | [saved-games](../06-application-features/saved-games.md) |
| Multiple saved games, export, import | v1.0; up to five unfinished games are kept, export and import are not built | 4, 5 | [saved-games](../06-application-features/saved-games.md) |
| In-app rules reference and tooltips | v1.0 | 4 | [tutorial-and-help](../06-application-features/tutorial-and-help.md) |
| Interactive tutorial | Later (OPEN) | | [tutorial-and-help](../06-application-features/tutorial-and-help.md) |
| Sound effects, volume, ticking | Built (D-077, D-092, D-093); the slider and the tick not yet tried on a device | 6 | [interaction-and-animation](../05-interface-and-design/interaction-and-animation.md) |
| Music | Later | | |
| Avatars | Later (OPEN; default: colour + glyph only) | | [visual-direction](../05-interface-and-design/visual-direction.md) |
| Multiple board presets (beginner layout, random) | v1.0: *random* and *beginner fixed* | 3 | [board-generation](../03-game-engine/board-generation.md) |
| Diagnostics screen and copyable report | v1.0 | 2, 4 | [networking-testing](../09-testing-and-quality/networking-testing.md) |
| Update available notice | v1.0 | 6 | [release-and-update-process](../07-platforms-and-distribution/release-and-update-process.md) |
| Map editor, own collection of maps, keeping another player's map | Built (D-084); not yet tried on a device | | [map-editor](../06-application-features/map-editor.md) |
| Supplies as a rule (bank, pieces, development cards) | Built (D-084); not yet tried on a device | | [configurable-rules](../03-game-engine/configurable-rules.md) |
| Accessibility: colour-blind safe, reduced motion, large text | v1.0 | 4 | [accessibility-and-i18n](../05-interface-and-design/accessibility-and-i18n.md) |
| Localisation scaffold | v1.0 (English only) | 4 | [accessibility-and-i18n](../05-interface-and-design/accessibility-and-i18n.md) |
| Bots (random, heuristic) | Test-only | 3 | [simulation-and-bots](../03-game-engine/simulation-and-bots.md) |
| Playing against the computer, two opponents | Planned (D-104), not started | after S1 | [playing-against-the-computer](../06-application-features/playing-against-the-computer.md) |
| Host migration | Later | | [future-enhancements](../12-project-management/future-enhancements.md) |
| 5-6 players, expansions, spectators | Later | | [future-enhancements](../12-project-management/future-enhancements.md) |
| Undo | Later (OPEN) | | [future-enhancements](../12-project-management/future-enhancements.md) |
| Turn timer | Built (D-077); not yet tried on a device | | [future-enhancements](../12-project-management/future-enhancements.md) |

## Related Documents

[requirements](requirements.md) · [roadmap](roadmap.md)
