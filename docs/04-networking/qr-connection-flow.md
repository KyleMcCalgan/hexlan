# QR Connection Flow (User Experience)

> **Maturity:** Planning baseline v0.1 · **Area:** Networking · **Phases:** 2, 4, 5 · **Last reviewed:** 2026-12-20

## Purpose

Specify the screens, states, timeouts and error messages for joining a game by QR, from both sides, for first joins and for rejoin.

## Preconditions shown to the user (pre-flight)

Before the host can create a game or a client can join, the app checks and explains:

| Check | If it fails |
|---|---|
| Camera available and permission **granted** (needed to scan; also enables real IPs) | Offer "Allow camera" or the text fallback. |
| On a local network (Wi-Fi connected, or the device is a hotspot) | "Connect to the same Wi-Fi as the other players, or turn on a hotspot." Airplane mode alone is not enough. |
| Screen kept awake | Request wake lock; the host screen shows "keep this screen on". |
| Host on power (optional hint) | Show a hint when the Battery API reports low charge (where available). |

## Join sequence (one client)

```mermaid
sequenceDiagram
    actor HP as Host player
    participant H as Host app
    participant C as Client app
    actor CP as Client player
    HP->>H: Tap "Add player"
    H->>H: Create PeerLink, pairing mode on, gather ICE
    H-->>HP: Show "Scan from the joining phone" + QR(OFFER) + 120 s timer
    CP->>C: Tap "Join game"
    C-->>CP: Camera view "Scan the host's code"
    CP->>H: Point camera at host screen
    C->>C: Decode, validate, build ANSWER
    C-->>CP: Show QR(ANSWER) "Show this to the host" + camera still on
    H-->>HP: Camera view "Scan the joining phone's code"
    HP->>C: Point host camera at client screen
    H->>H: Decode, validate, acceptAnswer()
    Note over H,C: Connecting... (progress)
    C->>H: HELLO
    H-->>C: WELCOME (seat assigned)
    H-->>HP: "Name joined" in lobby
    C-->>CP: Lobby screen
```

Two scans: **client scans host**, then **host scans client**. Each step shows a progress indicator and a Cancel button.

## Host screens and states

| State | UI | Exit |
|---|---|---|
| `OFFER_READY` | QR(OFFER), countdown (120 s), "Keep brightness up", **Show text code**, Cancel | The host has no way to know the client scanned the offer (there is no channel yet), so it taps **Scan joining phone**; the screen also switches by itself after 8 s. Both paths are visible |
| `SCANNING_ANSWER` | Camera, frame overlay, "Scan the joining phone's code", tips after 5 s, **Paste text** | Valid ANSWER → `CONNECTING`; timeout → expired |
| `CONNECTING` | Spinner, step text, 15 s cap | Channel open + HELLO → joined; else `FAILED` |
| `FAILED` | Reason + suggestions + **Try again** (new OFFER) | Retry or cancel |

The host keeps the lobby usable while pairing is in progress: the pairing UI is a full-screen sheet with Cancel.

## Client screens and states

| State | UI | Exit |
|---|---|---|
| `SCANNING_OFFER` | Camera, "Scan the host's code", **Paste text** | Valid OFFER → `ANSWER_READY` |
| `ANSWER_READY` | QR(ANSWER), "Hold this in front of the host's camera", countdown 120 s from OFFER time | Host connects → `CONNECTING` |
| `CONNECTING` | Spinner | HELLO/WELCOME → lobby; failure → `FAILED` |
| `FAILED` | Reason and **Try again** | |

The client's camera is kept active while the ANSWER is displayed (candidate visibility, F-03).

## Rejoin (same flow, with identity)

A client that lost its connection (or whose app was killed) taps **Rejoin** on the home screen (if a rejoin record exists) and repeats the flow. The OFFER carries the `seat hint`; the client's HELLO carries its `seatToken`. The host binds the new connection to the existing seat ([session-and-identity](session-and-identity.md), [disconnection-and-reconnection](disconnection-and-reconnection.md)). The host starts the rejoin from the **seat's "Reconnect" button** in the paused-game overlay, which pre-selects the seat.

## Timeouts

| Timer | Value | Meaning |
|---|---|---|
| OFFER TTL | 120 s | The host rejects an ANSWER that arrives more than 120 s after it created the OFFER (see below) |
| Gathering cap | 5 s | Max wait for ICE candidates |
| Connect cap | 15 s | From ANSWER accepted to channel open |
| HELLO cap | 5 s | From channel open to HELLO |

OFFER age is measured on the **host** only (it knows when it created the offer and rejects late ANSWERs). The client has no trusted clock reference, so it is not told the age; its own countdown starts when it scans.

## Error messages (user-facing, from stable codes)

| Code | Meaning | Message idea |
|---|---|---|
| `QR_UNREADABLE` | No valid code after 10 s | "Can't read the code. Try more brightness or use text." |
| `QR_WRONG_APP_VERSION` | Protocol version unsupported | "The other phone has a different version. Update the app on the older device." |
| `QR_EXPIRED` | Offer older than TTL | "That code expired. Ask the host for a new one." |
| `QR_WRONG_PAIRING` | Pairing id does not match the pending offer | "That code is not from this pairing. Start again." |
| `NO_CANDIDATES` | Gathering produced none | "Couldn't find a network. Check Wi-Fi or hotspot." |
| `ICE_FAILED` | Connectivity checks failed | "Phones can't see each other. The Wi-Fi may isolate devices. Try a hotspot." |
| `CHANNEL_TIMEOUT` | Connected but no HELLO | "Connected but no reply. Try again." |
| `SESSION_FULL` | No free seat | "This game is full." |
| `REJECT_*` | Handshake refusals | See [message-protocol](message-protocol.md) |

## Accessibility

- Every QR step has a **text alternative** (copy/paste), a visible countdown and large touch targets.
- Instructions are short sentences with icons; screen-reader labels for every state ([accessibility-and-i18n](../05-interface-and-design/accessibility-and-i18n.md)).

## Open points for the PoC

- Whether auto-switching the host to `SCANNING_ANSWER` after a delay is better than a manual button (measure confusion in the beta).
- Whether a **single** bidirectional exchange could reduce taps (for example the host's camera reads the client's QR while the client camera reads the host's, simultaneously, as both screens and cameras face each other). Technically possible: both show and scan at once. Test in P2-M4.

## Scanning as built (D-079)

**No taps between the host's code and the lobby.** This replaces the confirm step of D-058 and, where they differ, the tables above.

1. Host: **Add a player** shows the code with the live camera under it (beside it when the phone lies down). There is no switch between showing and scanning.
2. Joining phone: **Join a game** opens the camera at once. The first good read of the host's code shows this phone's own code.
3. The host's camera reads that code, the phones connect, and both land in the lobby (or back in the game, for a reconnect).

A code counts only when it is one of ours, intact (checksum), from a compatible version and **of the kind this step needs**. Anything else is ignored with the reason on screen, and scanning goes on. If a good code is refused later (for example because it expired), the reason and **Scan again** appear. Pasted text gets the same check and is also used at once. The four-digit confirmation code is no longer shown; the sessions still compute it. Scanned codes carry both security fingerprints in plain sight, but text sent through another app now has no check by eye.

## Implementation status (S1-M4)

Built, desktop-browser evidence only: the host sheet (QR, text, scan or paste the answer, confirmation code, cancel, failure with try again, 120 s expiry from the session), the client screen (scan or paste the offer, answer QR and text, confirmation code, waiting). Not built: the client camera staying on while the answer is shown, the pre-flight table. The owner reports no problems scanning on phones (2026-12-23), but no device-matrix result is recorded, so R-04 and R-02 stay OPEN. See [slice-s1-handoff](../12-project-management/slice-s1-handoff.md).

## Related Documents

[signalling](signalling.md) · [lobby-and-player-setup](../06-application-features/lobby-and-player-setup.md) · [real-device-testing](../09-testing-and-quality/real-device-testing.md)
