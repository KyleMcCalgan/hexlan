# Main Menu and Settings

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 1, 4, 6 · **Last reviewed:** 2026-12-20

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** **Create game** means *Host a network game* only; there is no 'Play on one device' option.

## Purpose

Specify the home screen and the settings the app stores locally (REQ-UI-01, REQ-PERS-01).

## As built (D-081)

**Opening the app (D-095):** a blue screen with the island of the icon rising from the sea and the name, about 1.5 seconds, then it fades into Home (`src/ui/Splash.tsx`). A tap or a key skips it and presses nothing underneath. It loads the 3D board meanwhile. It does not show after a reload or an update, nor when a game was left less than an hour ago, so it is never in the way of coming back to a game. With reduced motion the finished picture stands still.

Home remembers who plays on this device. The name field holds the last name, so **Host a game** and **Join a game** need no typing; a name is saved while it is typed, and also when it is changed in the lobby. The colour chosen in the lobby is asked for again next time, and given up without a word when somebody has it. Under the two buttons, once there is a name or a counted game, is **Leaderboard** with the score against the main opponent ([game-history-and-summary](game-history-and-summary.md)). Below it, **Replays** opens the finished games ([replays](replays.md), D-096). The settings screen below is not built.

## Home screen

| Element | Behaviour |
|---|---|
| **Create game** | Choose *Host a network game* or *Play on one device (hot-seat)*. |
| **Join game** | Starts the scan flow; if a rejoin record exists, offers **Rejoin [host label]** first. |
| **Resume** | Lists saved games ([saved-games](saved-games.md)). Hidden when there are none. |
| **Rules and help** | In-app rules and tips ([tutorial-and-help](tutorial-and-help.md)). |
| **Settings** | See below. |
| **About** | Name, version, build, protocol and rules versions, licences, attributions, link to source (if public). |
| Status line | "Ready to play offline" or "Not fully cached yet. Connect once to finish" (web build); app version; "Update available" when applicable ([release-and-update-process](../07-platforms-and-distribution/release-and-update-process.md)). |
| Install hint (iOS Safari, not standalone) | Visual steps: Share, Add to Home Screen. Dismissible, reappears rarely. |
| Storage warning | When persistent storage was denied: explain risk and offer export. |

## Settings

| Group | Setting | Default | Notes |
|---|---|---|---|
| Profile | Display name | empty → prompt | 1 to 20 chars; stored locally only |
| | Preferred colour | none | the colour chosen last; the next lobby gives it, or the nearest free one (D-090) |
| Display | Text size | 100% | 80% to 150% |
| | High contrast | off | |
| | Reduce motion | follows OS | override |
| | Theme | light | dark COULD (Q-10) |
| | Show number pips | on | |
| | Show legal-spot hints | on | |
| Sound and haptics | Volume of the sound effects | full | A slider in the menu of the home and game screens; the far left is silent (D-077, D-092) |
| | Haptics | on (where supported) | |
| Game | Confirm costly actions | on | REQ-UI-09 |
| | Auto-end turn when nothing to do | off | never default |
| | Language | system | English only in v1.0 |
| Network | Keep screen awake | on | |
| | Camera for pairing | status + button | permission helper |
| | Diagnostics | button | opens diagnostics ([ice-and-connectivity](../04-networking/ice-and-connectivity.md)) |
| Data | Storage status | read-only | persistent? usage/quota |
| | Export all data / Import | | file-based |
| | Reset settings | | confirmation |
| | Delete all saved games | | confirmation, cannot be undone |
| Advanced | Developer options | hidden | 7 taps on the version; shows text-paste pairing, logging level, inject network faults |

## Storage

Settings are a single versioned record in IndexedDB (`settings` store, [indexeddb-schema](../08-storage-and-data/indexeddb-schema.md)); changes apply immediately and persist after a short debounce. A migration function handles old versions.

## Rules for settings

1. No setting requires restarting the app.
2. Game-rule settings are **not** here: they live in the game config and are chosen by the host in the lobby.
3. Local-only: nothing in settings is sent to the host except the display name and preferred colour at `HELLO`/lobby time.
4. Settings that affect safety or honesty (for example hiding the connection indicator) do not exist.

## Testing and Validation

Component tests for each setting; persistence round-trip; reset; an e2e test that settings survive reload (web) and app restart (APK).

## Related Documents

[lobby-and-player-setup](lobby-and-player-setup.md) · [persistence-overview](../08-storage-and-data/persistence-overview.md) · [accessibility-and-i18n](../05-interface-and-design/accessibility-and-i18n.md)
