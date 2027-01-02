# AGENTS.md: instructions for coding agents

Read this file completely before changing anything. It is short on purpose. The detail lives in `docs/`.

## 1. What this project is

**Hexlan** (working codename) is an offline-first, local-multiplayer hex-island trading and building board game for 2 to 4 players in one room. One React + TypeScript codebase ships as:

- an installable **PWA** (iPhone, hosted on GitHub Pages), and
- a **Capacitor Android APK** (GitHub Releases).

Players connect device-to-device with **WebRTC data channels**, signalled by **QR codes**, over a phone hotspot or local Wi-Fi. The host device runs the authoritative game. There is **no backend, no account system and no internet need during play**.

Current state (2026-12-28): **slice S1 is playable from pairing to the winner screen; work is paused while the owner playtests.** Built and on `main`: protocol, lobby, pairing, sessions and rules engine (S1-M1 to S1-M6), all seven stages of the interface rebuild (D-063 to D-073) and the owner's feedback on it up to D-082 (rules for two, leaderboard, saving and resuming), D-084 (map editor), D-087 (the game upright as well as sideways) and the first playtest list, D-090 to D-098 (own colours, volume, ticking, new flat board, splash screen, replays) and the second, D-099 to D-103 (rulebook, home screen of three cards, new development cards, one way to leave every page) and the third, D-109 and D-110 (own numbers, longest route on a tap, statistics during the game) and badges (D-111) and the fourth, D-112 to D-116 (several bank trades at once, the flat board as the default, a new About page, three more pages of statistics) and emotes (D-117, D-118) and a hidden game (D-123) and a daily island with shapes of its own (D-127, D-128) and hidden tiles (fog, D-129 to D-131). Online play through a relay is live since 0.8.0 and waits for a game on two phones (D-121, [plan](docs/06-application-features/playing-online.md)). The PWA is live on GitHub Pages. **Two expansions are being built since 2027-01-02 (D-132): [expansions-handoff](docs/12-project-management/expansions-handoff.md) says where that work stands and how to go on. The first part, Seas with one scenario, is live since 0.14.0 (D-133) and waits for the owner's playtest.** A game against the computer is built and live, waiting for the owner's playtest (BOT-M8 is left; D-104 to D-108, [plan](docs/06-application-features/playing-against-the-computer.md)). **No device test has been recorded**, and the Android APK (S1-M7) and gate S1-G are not started. Read [slice-s1-handoff](docs/12-project-management/slice-s1-handoff.md) first: it says what comes next. Check [docs/12-project-management/milestone-tracker.md](docs/12-project-management/milestone-tracker.md) for what is actually done. There is no hot-seat mode (D-051).

## 2. Non-negotiable rules

1. **Docs are the source of truth.** Read the relevant docs (section 4) before editing. If code and docs disagree, stop and say so; do not silently pick one.
2. **Status labels matter.** DECIDED, RECOMMENDED, PROPOSED, OPEN, INVESTIGATING, DEFERRED, IMPLEMENTED, BLOCKED, SUPERSEDED (see [docs/README.md](docs/README.md#status-labels)). Never describe PROPOSED, RECOMMENDED or INVESTIGATING networking behaviour as proven. Only a physical-device result moves a networking item to IMPLEMENTED.
3. **No silent architecture changes.** A change to anything DECIDED, or to a boundary in section 3, needs an ADR and a decision-log entry first.
4. **No backend, no accounts, no analytics, no runtime calls to the internet** except the explicit, user-triggered update check and the relay of online play, which is only contacted after a player has chosen to play online ([ADR-014](docs/02-architecture/architecture-decisions/adr-014-online-play-through-a-relay.md)). The relay must stay free, and never knows rules or stores a game. No CDN assets at runtime: everything needed to play must be in the bundle and precached.
5. **No reference-game names or assets.** Do not use the reference game's name, artwork, rulebook text, icons or card art anywhere (code, strings, assets, commit messages that ship, store text). The repository is public, so refer to the reference game only by its codename **`voldemort`** in docs, code, comments and commit messages, and never write its real name or put it in a URL. See [legal-and-ip](docs/01-project-overview/legal-and-ip.md).
6. **Never trust the client.** Every action is validated by the host engine. Never send hidden information to a client that should not have it.
7. **Do not invent answers to open questions.** Add them to [open-questions.md](docs/12-project-management/open-questions.md) and use the documented working default.
8. **Real devices are the truth for networking.** Desktop-browser success proves nothing about phones.

## 3. Architecture boundaries (enforced by lint and tsconfig)

```
engine      -> (nothing)                      pure TypeScript, no DOM, no Date, no Math.random, no I/O
protocol    -> engine (schemas and types)     message schemas, codecs, versioning (ADR-010)
bot         -> engine                         the computer opponent's decisions; pure like the engine, sees one seat's view only (ADR-012)
badges      -> engine (types)                 which badges a player has, counted from finished games; pure (ADR-013)
transport   -> protocol                       Transport interface; WebRTC, relay (ADR-014) and in-memory implementations
session     -> engine, protocol, transport, persistence   GameSession: Local, Host, Client (only the host saves); types only from bot, which `app` loads with import()
persistence -> engine (types), platform       IndexedDB repositories
platform    -> (nothing)                      PWA / Capacitor adapters behind interfaces
stores      -> session, persistence, platform Zustand; types only from badges, which `app` loads with import()
board3d     -> (nothing)                      three.js board renderer; plain data in, no rules (ADR-011)
ui          -> stores, session (interfaces)   React; loads board3d with import() only; never imports engine rules, transport or persistence directly
```

- The engine is deterministic: `applyAction(state, action, actor) -> { ok, state, events } | { ok: false, error }`. Randomness only through the engine's own serialisable PRNG held in state.
- The UI talks only to a `GameSession`. It must run unchanged against `LocalSession`, `HostSession` and `ClientSession`.
- Platform code (service worker, Capacitor plugins, wake lock) lives only in `src/platform/`.

Full detail: [system-architecture](docs/02-architecture/system-architecture.md), [application-structure](docs/02-architecture/application-structure.md).

## 4. Read before you touch an area

| If you are changing... | Read first |
|---|---|
| Anything (first time) | [docs/README.md](docs/README.md), [overview](docs/01-project-overview/overview.md), [terminology](docs/01-project-overview/terminology.md) |
| Game rules, engine, board | [engine-overview](docs/03-game-engine/engine-overview.md), [rules-reference](docs/03-game-engine/rules-reference.md), the specific rules doc, [game-engine-testing](docs/09-testing-and-quality/game-engine-testing.md) |
| The expansions, `seas` and `castles` in the engine | [phase-7](docs/12-project-management/phases/phase-7-expansions.md), [ADR-016](docs/02-architecture/architecture-decisions/adr-016-expansions-as-rule-modules.md), [expansion-rulings](docs/03-game-engine/expansion-rulings.md) |
| The screens of Seas, `src/ui/seas` | [playing-seas](docs/06-application-features/playing-seas.md) |
| Hidden tiles, `src/engine/fog.ts` | [fog](docs/03-game-engine/fog.md) |
| The computer opponent, `src/bot`, `tools/sim` | [playing-against-the-computer](docs/06-application-features/playing-against-the-computer.md), [ADR-012](docs/02-architecture/architecture-decisions/adr-012-computer-opponent.md), [simulation-and-bots](docs/03-game-engine/simulation-and-bots.md) |
| Badges, `src/badges`, `src/ui/badges` | [badges](docs/06-application-features/badges.md), [ADR-013](docs/02-architecture/architecture-decisions/adr-013-badges.md) |
| The hidden game, `src/ui/flight` | [secret-game](docs/06-application-features/secret-game.md), [ADR-015](docs/02-architecture/architecture-decisions/adr-015-a-badge-from-the-hidden-game.md) |
| The daily island, `src/session/daily*.ts`, `src/ui/daily` | [daily-island](docs/06-application-features/daily-island.md) |
| Emotes, `src/ui/emotes` | [emotes](docs/06-application-features/emotes.md) |
| Online play, `relay/`, `src/transport/relay` | [playing-online](docs/06-application-features/playing-online.md), [ADR-014](docs/02-architecture/architecture-decisions/adr-014-online-play-through-a-relay.md), [relay/README](relay/README.md) |
| Hidden information, state sync | [game-state](docs/03-game-engine/game-state.md), [game-state-synchronisation](docs/04-networking/game-state-synchronisation.md), [ADR-007](docs/02-architecture/architecture-decisions/adr-007-deterministic-engine-and-projections.md) |
| WebRTC, QR, lobby, reconnect | [networking-overview](docs/04-networking/networking-overview.md), [signalling](docs/04-networking/signalling.md), [qr-payload-codec](docs/04-networking/qr-payload-codec.md), [ice-and-connectivity](docs/04-networking/ice-and-connectivity.md), [message-protocol](docs/04-networking/message-protocol.md), [platform-compatibility](docs/04-networking/platform-compatibility.md) |
| Network messages or validation | [message-protocol](docs/04-networking/message-protocol.md), [message-validation-and-session-integrity](docs/11-security-and-reliability/message-validation-and-session-integrity.md) |
| UI, screens, board rendering | [design-system](docs/05-interface-and-design/design-system.md), [layout-and-navigation](docs/05-interface-and-design/layout-and-navigation.md), [board-rendering](docs/05-interface-and-design/board-rendering.md), [accessibility-and-i18n](docs/05-interface-and-design/accessibility-and-i18n.md), the matching file in `06-application-features/` |
| Saves, IndexedDB | [persistence-overview](docs/08-storage-and-data/persistence-overview.md), [saved-game-format](docs/08-storage-and-data/saved-game-format.md), [data-migration](docs/08-storage-and-data/data-migration.md) |
| PWA, service worker, offline | [pwa-overview](docs/07-platforms-and-distribution/pwa-overview.md), [service-worker-and-offline](docs/07-platforms-and-distribution/service-worker-and-offline.md), [ios-compatibility](docs/07-platforms-and-distribution/ios-compatibility.md) |
| Android, Capacitor, signing | [android-and-capacitor](docs/07-platforms-and-distribution/android-and-capacitor.md), [apk-build-and-signing](docs/07-platforms-and-distribution/apk-build-and-signing.md), [ADR-008](docs/02-architecture/architecture-decisions/adr-008-android-distribution-and-signing.md) |
| Screen lock, backgrounding | [app-lifecycle-and-keep-awake](docs/07-platforms-and-distribution/app-lifecycle-and-keep-awake.md) |
| Build, CI, release | [development-setup](docs/10-development-and-workflow/development-setup.md), [ci-cd](docs/10-development-and-workflow/ci-cd.md), [release-and-update-process](docs/07-platforms-and-distribution/release-and-update-process.md) |
| Art, icons, names, licences | [legal-and-ip](docs/01-project-overview/legal-and-ip.md), [asset-inventory-and-guidelines](docs/13-assets-and-branding/asset-inventory-and-guidelines.md), [licensing-and-attribution](docs/13-assets-and-branding/licensing-and-attribution.md) |
| Security | [threat-model](docs/11-security-and-reliability/threat-model.md), [privacy](docs/11-security-and-reliability/privacy.md) |
| Starting a milestone | its phase file in [docs/12-project-management/phases/](docs/12-project-management/phases/phase-0-requirements-and-investigation.md) |

## 5. Stack (pinned in Phase 1; see [technology-stack](docs/02-architecture/technology-stack.md))

React, TypeScript (strict), Vite, Tailwind CSS, Zustand, three.js (3D board, loaded on demand), `vite-plugin-pwa` (prompt mode), Capacitor 8 (Android), WebRTC data channels, IndexedDB via `idb`, Zod, Immer, Vitest, `fast-check`, Playwright, ESLint with import-boundary rules, Prettier, GitHub Actions. Toolchain: Node 22+, JDK 21.

`dev`, `build`, `lint`, `typecheck`, `test`, `build:web` exist (P1-M1). The rest are planned for their Phase 1 milestone. Check `package.json`.

```
npm run dev | build | preview | lint | typecheck | test | test:e2e
npm run build:web        # PWA build (service worker on, base path for GitHub Pages)
npm run build:android    # web assets without service worker, then cap sync, then Gradle
```

## 6. Coding conventions (summary)

- TypeScript `strict`; no `any` without a comment explaining why; no non-null assertions in engine code.
- Engine and protocol code is pure and synchronous; no `Date.now()`, `Math.random()`, `crypto` or DOM types inside `src/engine`.
- Immutable state (use Immer inside the engine; never mutate input state).
- Every protocol message and every saved structure has a Zod schema and a version.
- Small modules, named exports, no default exports, no circular imports.
- User-visible strings go through the i18n layer; no hard-coded English in components.
- Details: [repository-and-coding-conventions](docs/10-development-and-workflow/repository-and-coding-conventions.md).

## 7. Testing requirements

- Engine and protocol changes need unit tests **and** property tests where an invariant exists ([game-engine-testing](docs/09-testing-and-quality/game-engine-testing.md)).
- A rule is not "done" until it has tests for the normal case and at least the listed edge cases in its rules doc.
- Networking changes need an in-memory transport test; anything that touches a real WebRTC path also needs a recorded device-matrix result ([real-device-testing](docs/09-testing-and-quality/real-device-testing.md)).
- UI changes need a Playwright flow or a documented manual check on a small phone viewport (360 x 640) and a large one.
- Run `lint`, `typecheck`, `test` before reporting work complete.

## 8. How to document decisions

- Small decision: add a row to [decision-log](docs/12-project-management/decision-log.md).
- Architecturally significant decision: new ADR from [templates](docs/10-development-and-workflow/templates.md), linked from the ADR index.
- Unresolved question: [open-questions](docs/12-project-management/open-questions.md), with a working default.
- Something the owner noticed or wishes for while playing: [playtest-feedback](docs/12-project-management/playtest-feedback.md). Write it down there; do not start on it unasked.
- New risk: [risk-register](docs/12-project-management/risk-register.md).
- Update the **canonical** doc for the topic and link to it from elsewhere. Do not copy the same explanation into several docs.

## 9. Reporting completed work

End every task with a report in this shape (full template: [templates](docs/10-development-and-workflow/templates.md)):

```
Milestone/task: <ID and title>
Summary: <2-3 sentences, what changed and why>
Files changed: <list>
Docs updated: <list, or "none needed" with reason>
Acceptance criteria: <each criterion: met / not met / not applicable, with evidence>
Tests: <what was added or run, results>
Device testing: <devices and results, or "not applicable">
Status label changes: <e.g. X moved from PROPOSED to IMPLEMENTED>
New open questions / risks: <IDs>
Follow-ups: <next steps, blockers>
```

**Pictures for the owner:** while you work on something that can be seen, put the pictures worth looking at in `previews/<date>-<task>/` (for example `previews/2026-12-23-playtest-round/`), with clear names, as you go and not only at the end. The folder is ignored by git: the repository is public, so never commit it. Keep it to a few pictures per task, and leave older tasks' folders alone.

**Temporary files** (test builds, logs, scripts, raw screenshots) stay out of the project, in your scratch folder. Delete your own when the task is done; never delete those of another session without asking the owner.

## 10. Stop and ask the owner when

- an acceptance criterion cannot be met as written;
- a DECIDED item looks wrong or unachievable;
- you need a new runtime dependency that is not in the stack doc;
- a change would alter the network protocol, the saved-game format or the QR codec (these need version bumps and migration notes);
- you find a legal or licensing concern (names, art, fonts, libraries).
