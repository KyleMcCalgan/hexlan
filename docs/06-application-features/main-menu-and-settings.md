# Main Menu and Settings

> **Maturity:** Planning baseline v0.1 · **Area:** Features · **Phases:** 1, 4, 6 · **Last reviewed:** 2026-12-27

> **Superseded in part by [D-051](../12-project-management/decision-log.md):** **Create game** means *Host a network game* only; there is no 'Play on one device' option.

## Purpose

Specify the home screen and the settings the app stores locally (REQ-UI-01, REQ-PERS-01).

## As built (D-081)

**Opening the app (D-095):** a blue screen with the island of the icon rising from the sea and the name, about 1.5 seconds, then it fades into Home (`src/ui/Splash.tsx`). A tap or a key skips it and presses nothing underneath. It loads the 3D board meanwhile. It does not show after a reload or an update, nor when a game was left less than an hour ago, so it is never in the way of coming back to a game. With reduced motion the finished picture stands still.

**The home screen (D-100)** is `src/ui/screens/HomeScreen.tsx` with its parts in `src/ui/home/` and `src/ui/theme/home.css`. From top to bottom, or on a phone held sideways with everything but the cards at the left:

| Part | What it does |
|---|---|
| Menu button | Volume, about and versions, install guide |
| Name of the game, update notice | Two dice stand by the name and roll when they are tapped ([secret-game](secret-game.md)). The notice shows only when there is an update |
| **A game to go on with** | An unfinished game (D-082), a seat in somebody else's, or the session that is open. It has the only gold button of the screen and is one tap away. Older games are in a fold; throwing one away can be undone |
| **Play, Maps, Replays** | Three large cards. Play opens a dialog with the name and the ways to play, alone or together ([daily-island](daily-island.md#the-play-window)), or leads back to the session that is open. Maps and Replays go to their screens and say how many there are |
| Smaller ways on | A row (`home-links`) that shares its width between what is in it: **Leaderboard** with the score against the main opponent ([game-history-and-summary](game-history-and-summary.md)), once there is a name or a counted game; **Badges** ([badges](badges.md)) |
| Offline badge, Install | As before |

- **Swiping** is the browser's own scrolling with snapping (`Carousel.tsx`), one card at a time, with the next card peeping in. Dots, arrow buttons and the arrow keys do the same. A tap on the edge of a neighbouring card brings it to the middle; a tap on the card in the middle opens it. Play comes first when the app opens; after that the card last looked at stays in the middle until the app is closed. From 1000 px wide all three stand side by side and there is nothing to swipe.
- **Taps with a known name:** host 2, join 2 (1 each before D-100), resume or rejoin 1, as before.
- **The name** is asked for in the Play dialog. The field holds the last name, so nobody types twice; only without a name does it take the focus, which opens the keyboard. A name is saved while it is typed, and also when it is changed in the lobby. The colour chosen in the lobby is asked for again next time, and given up without a word when somebody has it.
- **The pictures** are islands photographed from our own 3D models by `tools/make-home-pictures.mjs` (WebP, `src/ui/home/pictures/`); sky, sea and what stands in front are drawn in code. The 3D board is not loaded for them. Only the card in the middle moves, and nothing does with reduced motion. Where the browser can (scroll-driven animations), the side cards step back while swiping; elsewhere they simply slide.

**About and versions (D-114)** is `src/ui/screens/VersionScreen.tsx` with its parts in `src/ui/about/`, its text in `src/i18n/about-en.ts` and its look in `src/ui/theme/about.css`, all loaded on demand. From top to bottom, or from 600 px wide with the first part standing still at the left:

| Part | What it does |
|---|---|
| The app | The island of the icon, name, version, offline badge. When an update waits it says so and names the button on the home screen; it has no update button of its own |
| **What's new** | The release notes as stops on a sea route, newest first and open, older ones folded. Each has a number, a day, a title and three to six lines with a picture. A golden sign, also on a folded one, says that everyone has to update |
| What stays with you | The privacy statement in short ([privacy](../11-security-and-reliability/privacy.md)) |
| For support | Folded: commit, protocol, rules, save format, platform, build target, storage, and that the name is a codename |

How to add a release note: [release-and-update-process](../07-platforms-and-distribution/release-and-update-process.md#version-numbers-and-release-notes-as-built-d-114).

The settings screen below is not built.

## Home screen

| Element | Behaviour |
|---|---|
| **Create game** | Choose *Host a network game* or *Play on one device (hot-seat)*. |
| **Join game** | Starts the scan flow; if a rejoin record exists, offers **Rejoin [host label]** first. |
| **Resume** | Lists saved games ([saved-games](saved-games.md)). Hidden when there are none. |
| **Rules and help** | In-app rules and tips ([tutorial-and-help](tutorial-and-help.md)). |
| **Settings** | See below. |
| **About** | Name, version, build, protocol and rules versions, licences, attributions, link to source (if public). Built without licences, attributions and the link, see above. |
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
