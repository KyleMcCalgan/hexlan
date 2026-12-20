# voldemort — Project Handoff & Technical Planning Brief

**Document type:** Initial project handoff / planning specification  
**Status:** Pre-development  
**Purpose:** Establish the product direction, technical architecture, requirements, development phases and documentation structure for a cross-platform, offline-first multiplayer voldemort-style board game.

---

# 1. Project Overview

## 1.1 Objective

Build a polished, cross-platform digital adaptation of a voldemort-style multiplayer board game, primarily intended for groups of 2–4 people playing together in the same physical location.

The application must support local multiplayer without requiring an internet connection during gameplay.

The intended distribution model is:

- **iOS:** Installable Progressive Web App (PWA), distributed through a website.
- **Android:** Downloadable and installable APK, built from the same underlying application codebase.
- **Both platforms:** Must support the same game rules, game interface, saved-game functionality and local multiplayer protocol.

The application should feel like a proper standalone board-game product rather than a basic web application.

It should have a polished interface, a coherent visual identity, intuitive gameplay and robust multiplayer functionality.

## 1.2 Primary use case

A group of friends wants to play a multiplayer board game together without relying on mobile data, an internet connection or an externally hosted game server.

Example:

1. Everyone downloads and installs the application beforehand.
2. One player opens the application and creates a game.
3. The host enables their phone's mobile hotspot.
4. Other players connect to the hotspot.
5. Players join the game through the application's lobby.
6. The game runs entirely over the local network.
7. The host manages the authoritative game state.
8. Players can complete an entire game without internet access.

Any supported device should be capable of hosting:

- Android hosting an Android client.
- Android hosting an iOS client.
- iOS hosting an Android client.
- iOS hosting an iOS client.

The project must not assume that Android is always the host.

## 1.3 Core product principles

1. **Offline-first:** Internet access must not be necessary during gameplay.
2. **Cross-platform:** Android and iOS users must be able to play together.
3. **Single codebase:** Avoid maintaining two independent game implementations.
4. **Host-authoritative:** One device manages and validates the game state.
5. **No mandatory accounts:** Players should be able to start a game immediately.
6. **Local persistence:** Game settings and saved games should be stored locally.
7. **Low operational cost:** Avoid paid backend infrastructure and recurring hosting costs.
8. **Modular architecture:** Game logic, networking, interface and platform-specific functionality must remain separated.
9. **Maintainability:** Every major technical and product decision must be documented.
10. **Polished experience:** The application should feel like a finished board-game product.

---

# 2. Distribution Strategy

## 2.1 iOS — Progressive Web App

The iOS version will be distributed as an installable PWA.

Users will:

1. Visit the application's website in Safari.
2. Select the Add to Home Screen option.
3. Launch the application through its home-screen icon.
4. Use the application after its initial installation without internet access.

The PWA must implement:

- A web application manifest.
- Service worker registration.
- Offline asset caching.
- An appropriate application icon.
- A standalone display mode.
- A suitable theme and background colour.
- Offline application loading.
- Local data persistence.

The application must not depend on a live website connection to load its interface after installation.

The service worker should cache all essential application assets, including JavaScript, CSS, fonts, images and other resources needed to launch and play.

Updates should be downloaded when an internet connection is available. The application should communicate when a new version is available and avoid unexpectedly interrupting an active game.

**Important:** A PWA is not equivalent to a native iOS application. Browser restrictions, local networking behaviour and background execution must be accounted for.

## 2.2 Android — Downloadable APK

The Android version should be distributed as a standalone APK.

Users should be able to:

1. Visit the application's website.
2. Download the APK.
3. Allow installation from the relevant source if prompted.
4. Install the application.
5. Launch it from their Android home screen.

The Android application should be packaged using Capacitor.

The Android APK should use the same React application, game engine and networking implementation as the PWA wherever possible.

Android-specific functionality may be added through Capacitor plugins when necessary.

The final Android application should include:

- A proper application name.
- A unique application ID.
- A custom application icon.
- A splash screen.
- Appropriate Android permissions.
- A signed release APK.
- A sensible versioning system.
- A documented update and release process.

Google Play distribution is not an initial requirement. Direct APK distribution is sufficient.

## 2.3 Shared application

The PWA and APK must not become separate products.

The preferred architecture is:

**React + TypeScript application → PWA deployment and Capacitor Android packaging.**

Both distribution formats should consume the same application source code.

Platform-specific differences should be isolated behind platform adapters rather than duplicated throughout the application.

---

# 3. Technology Stack

The following is the proposed initial stack. The planning agent should validate compatibility and document any recommended changes before implementation.

| Area | Technology | Purpose |
|---|---|---|
| Frontend | React | Application interface |
| Language | TypeScript | Shared application and game logic |
| Build tooling | Vite | Development and production builds |
| Styling | Tailwind CSS | Interface styling |
| PWA | Vite PWA Plugin | Installation and offline support |
| Android packaging | Capacitor | Native Android wrapper |
| Networking | WebRTC DataChannels | Local peer-to-peer communication |
| State management | Zustand | Interface and application state |
| Local persistence | IndexedDB | Saved games and settings |
| Game engine | Pure TypeScript | Game rules and state transitions |
| Unit testing | Vitest | Game logic and utility testing |
| Browser testing | Playwright | Application and interface testing |
| Version control | Git / GitHub | Source control |
| Deployment | GitHub Pages | Free PWA hosting |
| Automation | GitHub Actions | Builds, tests and deployment |

## 3.1 Important architectural distinction

The game engine must be independent of React and the networking implementation.

It should be possible to run the game engine in isolation in unit tests without rendering an interface or opening a network connection.

Similarly, the game engine must not depend on Android, iOS, Capacitor or browser-specific APIs.

## 3.2 No initial backend

The initial application should not require:

- User authentication.
- User accounts.
- Cloud databases.
- Cloud game hosting.
- Paid servers.
- Online matchmaking.
- External game-session management.

The local host device is responsible for managing the active multiplayer session.

GitHub Pages is only used to distribute the PWA and updates. It is not part of the actual game networking architecture.

---

# 4. Core Architecture

The project should be divided into five primary layers.

## 4.1 Presentation layer

Responsible for:

- Screens.
- Navigation.
- Game board rendering.
- Player interfaces.
- Menus.
- Dialogues.
- Animations.
- Visual feedback.
- Settings.

It should not contain game-rule validation or direct networking implementation.

## 4.2 Game engine

Responsible for all game rules and state transitions.

It should handle:

- Board generation.
- Resource distribution.
- Dice results.
- Turn progression.
- Player actions.
- Building rules.
- Trading.
- Development cards.
- Robber mechanics.
- Victory conditions.
- Configurable game rules.

The engine should expose predictable, testable operations.

Conceptually:

`applyAction(currentState, playerAction) → result`

The engine should validate the action and produce a new state or a structured rejection.

It should not directly update the interface or send network messages.

## 4.3 Networking layer

Responsible for communication between devices.

The proposed networking mechanism is WebRTC DataChannels.

Responsibilities include:

- Establishing peer connections.
- Managing connection negotiation.
- Sending and receiving messages.
- Maintaining player connections.
- Handling disconnections.
- Reconnection attempts.
- Session identification.
- Protocol version compatibility.
- Message validation.
- Host/client communication.

The networking layer should expose a common interface so that the game engine and interface do not need to know which platform is being used.

## 4.4 Persistence layer

Responsible for storing local information.

Use IndexedDB for:

- Saved games.
- Game settings.
- Player display names.
- Local preferences.
- Session recovery information.
- Application metadata.

The storage design must account for browser storage quotas and the fact that clearing browser data can remove locally stored information.

## 4.5 Platform layer

Responsible for platform-specific behaviour.

Examples:

- PWA installation.
- Service worker management.
- Android application lifecycle.
- Capacitor integrations.
- Screen-awake behaviour.
- Platform-specific permissions.
- Native application metadata.

Platform-specific code should not leak into the game engine.

---

# 5. Multiplayer Architecture

## 5.1 Host-authoritative model

The application will use a host-authoritative multiplayer architecture.

One player creates the game and becomes the host.

The host:

- Maintains the authoritative game state.
- Validates incoming player actions.
- Controls turn progression.
- Processes dice rolls.
- Validates building and trading.
- Updates the game state.
- Broadcasts state changes to connected players.

Clients:

- Display the current game state.
- Submit player actions.
- Receive authoritative updates.
- Display errors and rejected actions.
- Maintain a local copy of the most recently received game state.

Clients must never be trusted to independently determine whether an action is valid.

## 5.2 WebRTC

WebRTC DataChannels are the proposed transport mechanism.

The intended architecture is direct communication between devices over the local Wi-Fi network.

The application should not require a cloud relay, external signalling service or internet-hosted game server.

However, WebRTC connection establishment normally requires signalling.

The initial proposal is to implement local signalling through QR codes.

A possible flow:

1. Host creates a game.
2. Host generates a connection offer.
3. Offer is encoded into a QR code.
4. Client scans the offer.
5. Client generates a connection response.
6. Response is returned to the host.
7. ICE candidate exchange is completed.
8. The peer connection is established.

The planning agent must investigate the exact signalling flow, including how ICE candidates are exchanged without internet access.

QR-based negotiation is a proposed design, not yet a validated implementation.

Consider whether QR codes alone are sufficient or whether a secondary local exchange mechanism is needed.

## 5.3 Local networking constraints

The project must investigate:

- Android hotspot behaviour.
- iOS hotspot behaviour.
- Client isolation.
- Local network permissions.
- Safari WebRTC support.
- Android WebView WebRTC support.
- Local ICE candidate discovery.
- mDNS candidate handling.
- QR payload size.
- DataChannel reliability.
- Browser lifecycle restrictions.
- Host screen locking.
- Background suspension.
- Connection recovery.

A successful connection between two desktop browsers does not prove that the architecture works on actual phones.

Real-device testing is mandatory.

## 5.4 Host lifecycle

The host should remain active while the game is running.

The application should attempt to keep the screen awake where supported.

If the host disconnects, clients should clearly communicate that the host is unavailable.

Host migration is not an initial requirement. However, the architecture should avoid making it impossible to add later.

## 5.5 Network protocol

The agent should create a documented message protocol.

Potential message categories:

- Connection negotiation.
- Player joining.
- Player leaving.
- Lobby updates.
- Game start.
- Player action.
- Action accepted.
- Action rejected.
- Game state update.
- Turn notification.
- Host heartbeat.
- Reconnection.
- Session recovery.
- Protocol version negotiation.

Messages should be typed and versioned.

The protocol should include sufficient validation to prevent malformed or stale messages from corrupting game state.

---

# 6. Game Features and Requirements

The following is the proposed initial feature scope.

The exact implementation details and rule interpretations should be documented in a separate game-rules specification.

## 6.1 Main menu

The main menu should provide access to:

- Create game.
- Join game.
- Resume saved game, where supported.
- Settings.
- Rules / how to play.
- About / application information.

The main menu should be simple and polished.

Avoid adding unnecessary online-oriented features such as accounts, matchmaking or social profiles.

## 6.2 Lobby

The lobby should support:

- Creating a multiplayer session.
- Displaying the host.
- Displaying connected players.
- Player display names.
- Player colour selection.
- Joining and leaving.
- Ready status.
- Connection status.
- Host controls.
- Starting the game.
- Configuring game settings.

The host should be able to start the game once the required players are ready.

The lobby should clearly communicate connection failures.

## 6.3 Board generation

The board should contain a procedurally generated hexagonal layout.

The board should support:

- Hexagonal terrain tiles.
- Resource types.
- Number tokens.
- Desert tile.
- Robber starting position.
- Intersections.
- Edges.
- Roads.
- Settlements.
- Cities.
- Harbour locations.

The board-generation system should enforce valid layouts and avoid invalid number-token arrangements according to the selected rules.

Board generation should be deterministic when given the same seed and configuration.

This will assist debugging, testing and game recovery.

## 6.4 Resources

The standard resource types should be represented:

- Brick.
- Lumber.
- Wool.
- Grain.
- Ore.

Each player should have an individual resource inventory.

The application must display resource counts clearly and update them after valid game actions.

## 6.5 Dice

Implement two six-sided dice.

Dice results should trigger the appropriate resource distribution.

A roll of seven should activate the robber rules.

The game should display the dice result clearly and provide appropriate visual feedback.

The host must validate dice outcomes.

## 6.6 Building

Players should be able to build:

- Roads.
- Settlements.
- Cities.

The engine must enforce:

- Resource costs.
- Building availability.
- Placement legality.
- Distance rules.
- Road connectivity.
- Building piece limits.
- Turn restrictions.

## 6.7 Trading

Trading should include:

- Player-to-player trades.
- Bank trades.
- Harbour trades.
- Resource selection.
- Trade offers.
- Trade acceptance and rejection.

The interface should make proposed exchanges clear and prevent invalid trades.

## 6.8 Development cards

Implement the standard categories of development cards:

- Knight.
- Road Building.
- Year of Plenty.
- Monopoly.
- Victory Point.

The game engine must enforce card purchase costs, card usage rules and applicable timing restrictions.

Development-card quantities and deck behaviour should be documented.

## 6.9 Robber

Implement:

- Robber movement.
- Seven-related discard requirements.
- Player selection for stealing.
- Resource theft.
- Robber placement restrictions.
- Production blocking.

The rules should be configurable where appropriate.

## 6.10 Victory conditions

The game should support a configurable victory-point target.

The initial default should be the standard ten-point target.

The engine should track:

- Settlement points.
- City points.
- Victory Point development cards.
- Longest Road.
- Largest Army.

The game should correctly determine the winner.

## 6.11 Player information

Each player should have access to:

- Display name.
- Player colour.
- Resource inventory.
- Development cards.
- Victory points.
- Buildings.
- Roads.
- Current turn status.
- Connection status.

The interface should distinguish public information from information that should only be visible to the owning player.

Hidden information must not be exposed through client messages unnecessarily.

## 6.12 Game history and feedback

Consider implementing:

- Recent game actions.
- Dice-roll history.
- Trading history.
- Building notifications.
- Player turn notifications.
- Victory announcement.
- Game-end summary.

The interface should communicate important events without overwhelming the board.

## 6.13 Configurable rules

The initial game should support a configurable game-settings system.

Potential options:

- Victory-point target.
- Number of players.
- Randomised board.
- Starting resources.
- Game difficulty or house-rule presets.
- Discard rule behaviour.
- Trading restrictions.
- Optional rules.

Do not implement every possible house rule immediately.

The agent should define a configuration schema that can be extended later without rewriting the game engine.

## 6.14 Two-player mode

Two-player games should be investigated separately.

Standard multiplayer rules may not produce a balanced or enjoyable two-player experience.

Do not simply enable two players and assume the normal rules are sufficient.

Research possible adaptations and document a recommended ruleset.

Two-player support should be explicitly tested.

---

# 7. Persistence and Recovery

## 7.1 Local saved games

The application should support saving games locally.

The host should be able to persist the authoritative game state.

The application should consider saving:

- Game ID.
- Game configuration.
- Board seed.
- Current board state.
- Player states.
- Current turn.
- Development-card state.
- Robber position.
- Game history.
- Save timestamp.
- Protocol and game-engine version.

## 7.2 Recovery

If the host application is accidentally closed, the user should be able to reopen the application and attempt to restore the saved game.

However, restoring the saved game and restoring active multiplayer connections are separate concerns.

A restored host should be able to establish new connections with players.

The application should not promise seamless recovery until this has been implemented and tested.

## 7.3 Client recovery

Clients should retain enough session information to attempt reconnection.

The host should be able to provide an authoritative current state after a client reconnects.

Stale client state must never overwrite authoritative host state.

---

# 8. Visual and UX Direction

## 8.1 General direction

The application should feel like a premium digital tabletop board game.

The exact visual identity is an open decision.

Two possible directions:

**Option A — Traditional tabletop adaptation**

- Familiar voldemort-inspired visual language.
- Wood, paper and natural materials.
- Clear, traditional board-game presentation.
- Familiar resource iconography.

**Option B — Modern premium board-game application**

- A distinctive original visual identity.
- Refined typography.
- Polished board rendering.
- Smooth transitions and animations.
- Custom resource illustrations.
- More contemporary menus and interfaces.

The project should not automatically imitate the original game's artwork, branding or proprietary assets.

## 8.2 Responsive design

The game must work on:

- Smaller Android phones.
- Larger Android phones.
- iPhones.
- Different screen aspect ratios.
- Portrait and landscape orientations, subject to the chosen board layout.

The planning agent should investigate the best orientation strategy.

The game board is a major UX challenge on small screens.

Potential solutions include:

- Zooming and panning.
- Contextual action panels.
- Collapsible player information.
- Touch-friendly selection.
- Adaptive layouts.
- Separate board and player-information views.

## 8.3 Interaction design

The interface should support:

- Touch input.
- Clear selection states.
- Legal placement previews.
- Invalid-action feedback.
- Accessible touch targets.
- Smooth animations.
- Clear turn indicators.
- Useful confirmation prompts.

Avoid making the board unnecessarily cluttered.

## 8.4 Visual assets

All artwork should be original or properly licensed.

Potential asset categories:

- Resource icons.
- Terrain tiles.
- Roads.
- Settlements.
- Cities.
- Development cards.
- Player avatars.
- Game backgrounds.
- Application icons.
- Splash screens.

The asset pipeline and visual style should be documented separately.

---

# 9. Security and Reliability

Even though this is a local multiplayer game, the networking implementation should be designed carefully.

Requirements:

- Validate all incoming actions on the host.
- Validate message structure.
- Reject invalid game actions.
- Prevent duplicate action processing where relevant.
- Track player identities within a session.
- Handle unexpected disconnections.
- Avoid trusting client-reported resources or scores.
- Version the network protocol.
- Keep hidden player information private.
- Ensure game-state updates are consistent.

The application does not need a sophisticated authentication system for its initial local use case.

However, it should not allow arbitrary malformed messages to corrupt a game.

---

# 10. Development Phases

The following phases should guide implementation.

The planning agent should expand each phase into individual milestones, tasks, dependencies, risks and acceptance criteria.

## Phase 0 — Requirements and Technical Investigation

**Objective:** Finalise the technical architecture and identify major feasibility risks.

Tasks:

1. Review this handoff.
2. Identify unclear requirements.
3. Validate the proposed technology stack.
4. Research iOS PWA networking restrictions.
5. Research Android WebView networking behaviour.
6. Investigate WebRTC DataChannels over mobile hotspots.
7. Investigate local QR-based signalling.
8. Investigate ICE candidate exchange without internet.
9. Establish PWA offline caching requirements.
10. Establish Capacitor packaging requirements.
11. Define the game-rules scope.
12. Document architecture decisions.

Deliverables:

- Architecture overview.
- Requirements specification.
- Technology decision record.
- Risk register.
- Detailed documentation structure.
- Networking proof-of-concept plan.

**Exit criteria:** No major architectural assumption remains undocumented.

## Phase 1 — Project Foundation

**Objective:** Establish the shared application and distribution infrastructure.

Tasks:

1. Create the GitHub repository.
2. Initialise the React and TypeScript project.
3. Configure Vite.
4. Configure Tailwind CSS.
5. Establish linting and formatting.
6. Establish test infrastructure.
7. Configure the PWA manifest.
8. Configure the service worker.
9. Implement initial offline caching.
10. Configure GitHub Pages deployment.
11. Integrate Capacitor.
12. Create the initial Android project.
13. Establish build scripts.

Deliverables:

- Running React application.
- Installable PWA.
- Basic offline launch.
- Initial Android APK.
- Automated build and deployment pipeline.

**Exit criteria:** Both distribution formats launch the same basic application.

## Phase 2 — Networking Proof of Concept

**Objective:** Prove local multiplayer works across the intended devices.

This is the highest-risk technical phase.

Tasks:

1. Implement a minimal WebRTC transport.
2. Implement local signalling.
3. Implement QR-based connection exchange.
4. Implement DataChannel messaging.
5. Test Android host to Android client.
6. Test Android host to iPhone client.
7. Test iPhone host to Android client.
8. Test iPhone host to iPhone client.
9. Test with mobile data and Wi-Fi internet disabled.
10. Test Android hotspot scenarios.
11. Test iPhone hotspot scenarios.
12. Test reconnection.
13. Test app backgrounding.
14. Document platform-specific restrictions.

Deliverable:

A minimal application in which one phone can host and exchange messages with another phone over a local network without internet access.

**Exit criteria:** All four host/client combinations have been demonstrated on physical devices.

If WebRTC proves unreliable, investigate alternative architectures before proceeding.

## Phase 3 — Game Engine

**Objective:** Build a complete and independently testable game engine.

Tasks:

1. Define game-state types.
2. Define player-state types.
3. Define board representation.
4. Implement seeded board generation.
5. Implement resource distribution.
6. Implement dice.
7. Implement turn management.
8. Implement building.
9. Implement trading.
10. Implement development cards.
11. Implement robber rules.
12. Implement scoring.
13. Implement victory detection.
14. Implement configurable rules.
15. Write extensive unit tests.

Deliverable:

A complete game engine that can execute a game without a graphical interface.

**Exit criteria:** Core rules are implemented and covered by automated tests.

## Phase 4 — Game Interface

**Objective:** Build the complete playable application interface.

Tasks:

1. Finalise visual direction.
2. Establish design system.
3. Implement main menu.
4. Implement lobby.
5. Implement player setup.
6. Implement board rendering.
7. Implement player information.
8. Implement dice interface.
9. Implement building interactions.
10. Implement trading.
11. Implement development-card interactions.
12. Implement robber interactions.
13. Implement turn progression.
14. Implement game-end screens.
15. Implement settings.
16. Implement responsive layouts.

Deliverable:

A fully playable game interface connected to the game engine.

**Exit criteria:** A complete game can be played locally through the interface, initially with simulated or local test players.

## Phase 5 — Multiplayer Integration and Reliability

**Objective:** Connect the complete game engine and interface to the multiplayer networking layer.

Tasks:

1. Implement host game creation.
2. Implement client joining.
3. Implement lobby synchronisation.
4. Implement player readiness.
5. Implement game-state synchronisation.
6. Implement action validation.
7. Implement authoritative state broadcasts.
8. Implement disconnection handling.
9. Implement reconnection.
10. Implement save and restore.
11. Test longer game sessions.
12. Test invalid and duplicated messages.
13. Test different device combinations.
14. Test host application interruptions.

Deliverable:

A complete local multiplayer game.

**Exit criteria:** A group can complete a game across mixed Android and iOS devices without an internet connection.

## Phase 6 — Final Polish and Release

**Objective:** Deliver a polished PWA and Android application.

Tasks:

1. Finalise application branding.
2. Create application icons.
3. Create splash screens.
4. Refine animations.
5. Improve performance.
6. Test offline installation.
7. Test updates.
8. Test Android APK installation.
9. Test iOS Home Screen installation.
10. Test persistence.
11. Test different screen sizes.
12. Complete release documentation.
13. Build signed Android APK.
14. Publish the PWA.
15. Document the release process.

Deliverables:

- Production PWA.
- Downloadable Android APK.
- Complete documentation.
- Release and maintenance instructions.

---

# 11. Open Questions and Decisions Required

The following questions must be tracked rather than silently assumed.

## 11.1 Product decisions

| Question | Current position |
|---|---|
| What is the final visual direction? | Open |
| Traditional tabletop or modern premium design? | Open |
| Exact supported player count? | Target 2–4 |
| Two-player rules? | Needs investigation |
| Should players have avatars? | Open |
| Should the application support multiple saved games? | Recommended |
| Should game history persist? | Recommended |
| Should there be sound effects? | Open |
| Should there be optional music? | Open |
| Should there be a tutorial? | Recommended |
| Should there be multiple board presets? | Open |
| Should there be an in-game rules reference? | Recommended |

## 11.2 Networking decisions

| Question | Current position |
|---|---|
| WebRTC DataChannels? | Proposed |
| QR-based signalling? | Proposed |
| ICE candidate exchange? | Needs validation |
| Can all devices host? | Required |
| Is host migration necessary? | Not in MVP |
| Should players reconnect after interruptions? | Required where practical |
| Should the host remain active in the background? | Not assumed |
| Should the application prevent screen locking? | Recommended |
| Is a local WebSocket alternative needed? | Investigate if WebRTC fails |

## 11.3 Game rules

The agent should prepare a detailed rules specification.

Open questions include:

- Exact board-generation rules.
- Starting settlement placement.
- Starting resources.
- Development-card deck composition.
- Development-card timing.
- Robber discard handling.
- Trade rules.
- Harbour rules.
- Longest Road calculation.
- Largest Army calculation.
- Victory-point timing.
- Two-player adaptations.
- Optional house rules.

All rule decisions should be documented and covered by tests.

## 11.4 Distribution and maintenance

Questions:

- Where should the APK be hosted?
- Should APK releases be published through GitHub Releases?
- Should the PWA check for updates automatically?
- How should users be notified of new APK versions?
- Should the application have a version compatibility check in the multiplayer protocol?
- Should older saved games be migrated when the game engine changes?

The initial preference is GitHub Pages for the PWA and GitHub Releases for APK distribution.

---

# 12. Required Documentation Structure

**This is a major deliverable of the initial planning work.**

The project must have a well-organised `docs/` directory containing separate Markdown documents for every major aspect of the application.

Do not place all technical information in one enormous document.

The documentation should be the project's source of truth and should be suitable for future coding agents to read before working on individual areas.

The initial agent should create the structure below, populate the documents and identify any information that still requires a decision.

Suggested structure:

```text
project-root/
│
├── README.md
├── AGENTS.md
├── package.json
├── vite.config.ts
├── capacitor.config.ts
│
├── src/
│
├── android/
│
├── public/
│
├── tests/
│
└── docs/
    │
    ├── README.md
    ├── PROJECT_HANDOFF.md
    │
    ├── 01-project-overview/
    │   ├── overview.md
    │   ├── goals-and-non-goals.md
    │   ├── requirements.md
    │   ├── feature-inventory.md
    │   ├── terminology.md
    │   └── roadmap.md
    │
    ├── 02-architecture/
    │   ├── system-architecture.md
    │   ├── application-structure.md
    │   ├── technology-stack.md
    │   ├── data-flow.md
    │   ├── platform-abstraction.md
    │   ├── dependency-management.md
    │   └── architecture-decisions/
    │       ├── adr-001-shared-codebase.md
    │       ├── adr-002-host-authoritative.md
    │       ├── adr-003-webrtc.md
    │       ├── adr-004-pwa-distribution.md
    │       └── adr-005-capacitor-android.md
    │
    ├── 03-game-engine/
    │   ├── engine-overview.md
    │   ├── game-state.md
    │   ├── board-representation.md
    │   ├── board-generation.md
    │   ├── resource-system.md
    │   ├── dice-and-turns.md
    │   ├── building-rules.md
    │   ├── trading-rules.md
    │   ├── development-cards.md
    │   ├── robber-rules.md
    │   ├── scoring-and-victory.md
    │   ├── configurable-rules.md
    │   └── two-player-rules.md
    │
    ├── 04-networking/
    │   ├── networking-overview.md
    │   ├── host-authoritative-model.md
    │   ├── webrtc-architecture.md
    │   ├── signalling.md
    │   ├── qr-connection-flow.md
    │   ├── ice-and-connectivity.md
    │   ├── message-protocol.md
    │   ├── lobby-synchronisation.md
    │   ├── game-state-synchronisation.md
    │   ├── disconnection-and-reconnection.md
    │   ├── host-lifecycle.md
    │   ├── security-and-validation.md
    │   └── platform-compatibility.md
    │
    ├── 05-interface-and-design/
    │   ├── visual-direction.md
    │   ├── design-system.md
    │   ├── typography.md
    │   ├── colour-system.md
    │   ├── iconography.md
    │   ├── layout-and-responsiveness.md
    │   ├── navigation.md
    │   ├── interaction-patterns.md
    │   ├── animation-guidelines.md
    │   └── accessibility.md
    │
    ├── 06-application-features/
    │   ├── main-menu.md
    │   ├── lobby.md
    │   ├── player-setup.md
    │   ├── game-board.md
    │   ├── player-information.md
    │   ├── building-interface.md
    │   ├── trading-interface.md
    │   ├── development-card-interface.md
    │   ├── game-history.md
    │   ├── saved-games.md
    │   └── settings.md
    │
    ├── 07-platforms-and-distribution/
    │   ├── pwa-overview.md
    │   ├── service-worker-and-caching.md
    │   ├── offline-functionality.md
    │   ├── ios-compatibility.md
    │   ├── android-overview.md
    │   ├── capacitor-integration.md
    │   ├── apk-build-and-signing.md
    │   ├── github-pages-deployment.md
    │   └── release-and-update-process.md
    │
    ├── 08-storage-and-data/
    │   ├── persistence-overview.md
    │   ├── indexeddb-schema.md
    │   ├── saved-game-format.md
    │   ├── game-recovery.md
    │   ├── data-migration.md
    │   └── storage-limitations.md
    │
    ├── 09-testing-and-quality/
    │   ├── testing-strategy.md
    │   ├── unit-testing.md
    │   ├── integration-testing.md
    │   ├── end-to-end-testing.md
    │   ├── game-engine-testing.md
    │   ├── networking-testing.md
    │   ├── real-device-testing.md
    │   ├── offline-testing.md
    │   └── acceptance-criteria.md
    │
    ├── 10-development-and-workflow/
    │   ├── development-setup.md
    │   ├── repository-conventions.md
    │   ├── coding-standards.md
    │   ├── branching-and-commits.md
    │   ├── environment-configuration.md
    │   ├── build-commands.md
    │   ├── ci-cd.md
    │   └── agent-workflow.md
    │
    ├── 11-security-and-reliability/
    │   ├── threat-model.md
    │   ├── message-validation.md
    │   ├── session-integrity.md
    │   ├── failure-handling.md
    │   └── privacy.md
    │
    ├── 12-project-management/
    │   ├── phase-plan.md
    │   ├── milestone-tracker.md
    │   ├── task-breakdown.md
    │   ├── risk-register.md
    │   ├── open-questions.md
    │   ├── decision-log.md
    │   └── future-enhancements.md
    │
    └── 13-assets-and-branding/
        ├── brand-direction.md
        ├── asset-inventory.md
        ├── asset-guidelines.md
        ├── application-icons.md
        └── licensing-and-attribution.md
```

The exact structure may be adjusted if the planning agent identifies a more coherent organisation. However, every major project area must have a clearly identifiable documentation home.

---

# 13. Documentation Standards

Every Markdown document should follow a consistent structure.

Recommended template:

```markdown
# Document Title

## Purpose

What this document covers.

## Scope

What is and is not included.

## Overview

High-level explanation.

## Requirements

Detailed functional and technical requirements.

## Architecture / Implementation

How the feature or system works.

## Dependencies

Related components and systems.

## Constraints and Limitations

Known restrictions and assumptions.

## Testing and Validation

How correctness will be verified.

## Related Documents

Links to other relevant documentation.

## Open Questions

Outstanding decisions.
```

Not every document needs every heading, but documents should be consistent and easy to navigate.

## 13.1 Source-of-truth rules

1. Avoid duplicating the same technical explanation across several documents.
2. Link to the canonical document instead.
3. Update documentation when architectural decisions change.
4. Keep implementation details accurate as the codebase evolves.
5. Distinguish confirmed decisions from proposals.
6. Record significant decisions in architecture decision records.
7. Keep open questions visible until resolved.
8. Never silently make major architectural changes.
9. Use diagrams where they materially improve understanding.
10. Include concrete examples where appropriate.

## 13.2 Status labels

Use consistent status labels:

- **DECIDED:** Confirmed project decision.
- **PROPOSED:** Preferred direction awaiting validation.
- **OPEN:** Requires a decision.
- **INVESTIGATING:** Technical feasibility is being researched.
- **DEFERRED:** Intentionally postponed.
- **IMPLEMENTED:** Completed and verified.
- **BLOCKED:** Cannot proceed until another issue is resolved.

Do not describe proposed networking behaviour as implemented or proven.

---

# 14. Instructions for the Initial Planning Agent

The initial agent receiving this document should act as a technical architect and project planner first, not immediately as a feature developer.

Its primary responsibility is to turn this handoff into a complete, internally consistent project plan and documentation system.

## Step 1 — Analyse the brief

Read this document completely.

Identify:

- Confirmed decisions.
- Proposed technologies.
- Technical assumptions.
- Missing requirements.
- Architectural risks.
- Dependencies.
- Conflicting or ambiguous requirements.

Do not silently invent answers to unresolved questions.

## Step 2 — Validate the architecture

Investigate the feasibility of the proposed architecture, especially:

- WebRTC on iOS Safari.
- WebRTC inside Android WebView.
- Local peer-to-peer connectivity.
- Android mobile hotspots.
- iPhone mobile hotspots.
- Local signalling without internet.
- QR-based connection negotiation.
- ICE candidate handling.
- PWA offline installation.
- Capacitor packaging.
- Application lifecycle restrictions.

Use current technical documentation and real compatibility evidence where possible.

Clearly distinguish between documented platform support and behaviour that still requires physical-device testing.

If a proposed technology is unsuitable, recommend an alternative and explain why.

## Step 3 — Create the documentation system

Create the complete `docs/` folder structure.

Populate the documents with meaningful content.

Do not create dozens of empty Markdown placeholders.

Each document should contain:

- Its purpose.
- Relevant requirements.
- Known architectural decisions.
- Dependencies.
- Constraints.
- Testing considerations.
- Related documentation.
- Outstanding questions.

The documents should be detailed enough that a future coding agent can work on a specific part of the project without needing to rediscover the entire architecture.

## Step 4 — Create the project-level agent instructions

Create a root-level `AGENTS.md`.

It should explain:

- What the project is.
- Which technologies are used.
- Where the documentation lives.
- Which documents must be consulted before modifying specific areas.
- Coding conventions.
- Testing requirements.
- Architectural boundaries.
- How decisions should be documented.
- How agents should report completed work.

Agents should be instructed to read the relevant documentation before making changes.

## Step 5 — Create the implementation roadmap

Break the six development phases into logical milestones.

For each milestone, provide:

- Objective.
- Prerequisites.
- Tasks.
- Dependencies.
- Expected deliverables.
- Acceptance criteria.
- Testing requirements.
- Potential risks.

The tasks should be sufficiently detailed to be assigned to individual coding agents later.

Avoid creating an enormous unstructured task list.

## Step 6 — Prioritise the networking proof of concept

The networking proof of concept is the primary technical risk.

The planning agent should produce a separate implementation plan for validating it.

Do not begin building the full game interface before this has been investigated.

## Step 7 — Establish a decision and risk register

Create:

- `decision-log.md`
- `open-questions.md`
- `risk-register.md`

Every significant unresolved technical question should appear in one of these documents.

## Step 8 — Review documentation consistency

Before declaring planning complete:

- Check that the architecture documents agree.
- Check that the technology stack is consistent.
- Check that requirements are not contradictory.
- Check that every major feature has a documentation home.
- Check that every development phase has acceptance criteria.
- Check that unresolved questions are visible.
- Check that links between documents work.

---

# 15. Definition of Project Success

The project will be considered successful when the following conditions are met.

## Distribution

- An iPhone user can install the PWA.
- The PWA can launch without an internet connection after installation.
- An Android user can download and install the APK.
- The APK can launch without internet access.
- Both versions use the same game implementation.

## Multiplayer

- Android and iOS devices can communicate locally.
- Any supported device can host.
- The host can manage an authoritative game session.
- Clients receive consistent game updates.
- A complete game can be played without internet access.
- Disconnections are handled predictably.

## Gameplay

- The board is generated correctly.
- Core game rules are enforced.
- Players can build, trade and use development cards.
- Resource management works correctly.
- Victory conditions are correctly calculated.
- The game can be completed.

## Persistence

- Settings persist locally.
- Saved games can be restored.
- Host recovery is handled as documented.
- Game data remains consistent.

## Quality

- The interface is polished and responsive.
- The game is usable on real mobile devices.
- Important functionality is covered by automated tests.
- The networking implementation is tested on physical devices.
- The documentation reflects the actual implementation.

---

# 16. Scope Boundaries and Future Possibilities

The initial release should remain focused.

Do not introduce these features unless they become necessary for the core experience:

- Internet-based multiplayer.
- Global matchmaking.
- User accounts.
- Cloud synchronisation.
- Social networks.
- Online leaderboards.
- In-app purchases.
- Advertising.
- Paid hosting.
- Large-scale server infrastructure.

Potential future enhancements include:

- Host migration.
- Additional player counts.
- Alternative game modes.
- More board configurations.
- Additional house rules.
- AI opponents.
- Online multiplayer.
- Cloud-based game saves.
- Game statistics.
- Player profiles.
- Additional original board-game variants.

These should be documented as future possibilities rather than included in the initial implementation scope.

---

# 17. Final Instructions

Treat this document as the initial product and architecture brief.

The immediate objective is not to build a game as quickly as possible.

The immediate objective is to establish a sound architecture, validate the most important technical assumptions and create a documentation system that can guide the entire development process.

The resulting project should be:

- Technically sound.
- Fully documented.
- Modular.
- Testable.
- Offline-first.
- Cross-platform.
- Affordable to distribute.
- Easy for future coding agents to understand and extend.

**The documentation should become the project's source of truth.**

Future implementation agents should be able to consult the relevant documentation, understand the intended behaviour, identify dependencies, implement a feature and update the documentation without having to reconstruct the project's design decisions from previous conversations.

Start by analysing this handoff, validating the architecture and building the documentation system. Only after that should implementation work begin.