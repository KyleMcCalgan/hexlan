# Tutorial and Help

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 4, 6 · **Last reviewed:** 2026-12-24

## Purpose

Help new players learn the rules and help everyone connect devices. The handoff lists a tutorial as optional; networking help is not optional because pairing is unusual.

## Help content map

| Section | Content | Phase | Status |
|---|---|---|---|
| **Quick rules** | One-screen summary of a turn; costs card; what beats what | 4 | DECIDED (rules reference in-app, REQ-UI-08) |
| **Full rules** | Our own words, structured like [rules-reference](../03-game-engine/rules-reference.md) with diagrams | 4 | RECOMMENDED |
| **Tooltips and hints** | Contextual one-liners: why a button is disabled; what a harbour does | 4 | RECOMMENDED |
| **Connecting phones** | Illustrated guide: hotspot or Wi-Fi, who hosts, how to scan, troubleshooting list | 4-5 | RECOMMENDED |
| **Install guides** | iPhone (Add to Home Screen), Android (APK install, unknown sources, verification) | 1, 6 | RECOMMENDED |
| **Hosting tips** | Power, screen, foreground, DND | 5 | RECOMMENDED |
| **Interactive tutorial** | A guided practice game against scripted moves | 6 | OPEN (Q-08, COULD) |
| **About and licences** | Versions, attributions | 6 | DECIDED |

All help text lives in the i18n catalogue; images are SVG in the app bundle (offline). Rules help is written in our own words and diagrams ([legal-and-ip](../01-project-overview/legal-and-ip.md)).

## Connecting phones guide (outline)

1. **Pick the network.** Best: all phones on one Wi-Fi with no internet needed; or one phone creates a hotspot and the others join it. If the Wi-Fi is a guest or public network, it may block phones from seeing each other; use a hotspot instead.
2. **Pick the host.** Any phone. Plug it in. Keep the app open.
3. **Add players.** The host taps **Add player**; the new player taps **Join** and scans the host's code; then the host scans the new player's code.
4. **Trouble?** Brightness up, hold steady, try the text option, turn off VPN, check both are on the same network, update the app on the older phone, restart the pairing.
5. **Dropped?** The game pauses. The host taps **Reconnect** and shows a new code, the missing player taps **Rejoin your game** and scans it, then the host scans the answer.

## As built: the rulebook

`HelpScreen` (screen id `help`), with its parts in `src/ui/help/` and its style in `src/ui/theme/help.css`. Built are the quick rules, the full rules, connecting phones with troubleshooting, hosting tips and installing. Tooltips, hints and the tutorial are not part of it.

- **Contents:** 24 chapters in four groups: Quick rules; chapters 1 to 14 with numbered parts; chapters 15 to 18 on Seas (new rules, ships, the Pirate, Seas for two); five chapters of help without numbers. A narrow screen shows the contents or one chapter, from 760 px both stand side by side.
- **Text:** `src/i18n/help-en.ts`, a catalogue of its own that is loaded with the page and is not in the start bundle. The page is precached, so it works offline.
- **Numbers and diagrams:** costs, supplies, limits, presets and dice chances come from the engine through `src/ui/help/facts.ts`. Diagrams are positions as data (`diagrams.ts`) drawn with the pieces of the flat board. `tests/ui/help.test.ts` checks both against the engine.
- **The rules described are those the engine applies**, also where a rules doc still says [CONFIRM]. Whoever changes a rule changes its chapter too.
- **From a game:** Menu, then **Rulebook**. The game stays mounted out of sight below the page, and nothing is paused. The flat-board choice, a half-made trade (upright, where the menu can be opened over it), chosen discards and an open reconnect code are still there afterwards. No game window opens over the page; a line above the back button says when the game waits for the reader. A box "In your game" shows what the host chose for the rules of that chapter.
- **Way back:** `leaveHelp` in the screen store is the only place that decides it: to wherever the page was opened.
- **Networking:** the guide describes the screens as they are. It says that not every combination of phones and networks has been tried; no device test is recorded.
- **Android:** the install chapter describes the PWA in Chrome. It needs the APK steps when S1-M7 is done.

## Contextual hints

A **hints** setting (on for the first 3 games, then off) shows non-blocking tips: "You can build a Settlement on any glowing spot". Hints never block play and are logged as dismissed per hint id so they are not repeated.

## Interactive tutorial (OPEN)

If built: a scripted `LocalSession` game on a fixed board with a scripted opponent bot; steps: placing setup pieces, rolling and production, building, trading with the bank, robber, dev cards, winning. Implemented as data (`tutorial/steps.ts`) driving the same UI with highlights. Estimated 1 to 2 weeks. Deferred until the rest ships; the hint system and quick rules are the v1.0 baseline.

## Testing and Validation

Docs-as-tests: every rule statement in quick rules links to an engine test name via a table so the help cannot drift (checked manually at release); a usability run with two people who have never seen the game in P6-M4.

## Related Documents

[main-menu-and-settings](main-menu-and-settings.md) · [qr-connection-flow](../04-networking/qr-connection-flow.md) · [accessibility-and-i18n](../05-interface-and-design/accessibility-and-i18n.md)

## Open Questions

Q-08 build the interactive tutorial for v1.0 or later.
