# Failure Handling

> **Maturity:** Planning baseline v0.1 · **Area:** Reliability · **Phases:** 4, 5, 6 · **Last reviewed:** 2026-12-20

## Purpose

A catalogue of what can go wrong at run time, how the app detects it, what the user sees and how it recovers. The goal: **never lose a game silently, never leave the user guessing**.

## Principles

1. **Detect, explain, offer a next step.** Every error state has a message that says what happened, whether the game is safe, and what to tap.
2. **The game state is sacred.** Persistent errors never corrupt it; the host's autosave comes before nice-to-haves.
3. **Fail closed on trust, open on play.** Invalid messages are dropped; a failing animation or sound never blocks a move.
4. **No silent catch.** Every caught error is logged to diagnostics with a code.
5. **Graceful degradation.** Missing wake lock, haptics, sound, camera or storage persistence degrade features, not the game.

## Catalogue

| Area | Failure | Detection | User sees | Recovery |
|---|---|---|---|---|
| Pairing | No network | No candidates | "Connect to Wi-Fi or turn on a hotspot" | Retry |
| | Camera denied | `getUserMedia` rejects | "We need the camera to scan. Allow it or use text" | Settings link, text fallback |
| | QR unreadable | no valid decode in 10 s | Tips + text option | Retry |
| | Version mismatch | handshake | "Update the app on <device>" | Update |
| | ICE failed | 15 s timeout | Likely cause hint (isolation, VPN) | Try hotspot |
| Connection | Packet loss/jitter | heartbeat | "Unstable" dot | Automatic |
| | Peer silent 15 s | heartbeat | Pause overlay | Rejoin / wait |
| | Channel closed | event | "Connection lost" | Rejoin |
| Host | App backgrounded | lifecycle event | Banner on return, health check | Clients rejoin if needed |
| | Host killed | clients' heartbeat | "Host left" | Host resumes from save, all re-pair |
| | Wake lock unavailable | request fails | Amber indicator | Change Auto-Lock |
| Engine | Action rejected | `ok:false` | Toast with reason | User chooses another |
| | Engine exception (bug) | try/catch around `applyAction` | "Something went wrong. Your game was saved." | State unchanged; autosave retained; report copy; host can resync clients or save and quit |
| | Invariant violation (debug) | checks | Dev overlay | Fix bug |
| Sync | Version gap/hash mismatch | client check | Brief "Syncing..." | Automatic resync |
| Storage | Quota exceeded | write error | "Can't save. Free up space" | Export, delete old games |
| | Corrupt save | validation | "Game file damaged" | Other slot / export raw |
| | IndexedDB unavailable (private mode) | open fails | "Saving is unavailable" | Play without saves; warn |
| | Storage evicted | missing data | Empty saved list | Import export file |
| Platform | Service worker update fails | event | silent | Retry later |
| | Offline not ready | cache check | "Connect once to finish setup" | Go online |
| | WebView outdated | UA/feature checks | "Update Android System WebView" | Update |
| UI | Render exception | Error boundary | "That screen failed. Back to game" | Retry; state is outside the component tree |
| | Animation overruns | queue timer | none | Fast-forward |
| Resources | Low memory | rare | Reload loses UI state | Autosave; rejoin |

## Error boundary and crash policy

A top-level React error boundary shows a safe screen with: what failed (code), **Return to game** (re-mounts the UI from the session's current view), **Copy diagnostic report**, and **Restart app**. The session layer is outside React so a rendering bug does not drop connections. An uncaught exception in the host's message handler is caught per message; the host stays up and the action is rejected with `ERROR`.

## Diagnostics

A ring buffer of 200 lines (levels: info, warn, error), device/app info, versions, network state, last 20 protocol events (types and sizes, no payloads). The **diagnostic report** is plain text the user can copy or share; it contains no seat tokens, names (optionally), or cards ([privacy](privacy.md)).

## Timeouts and retries (defaults)

| Operation | Timeout | Retry |
|---|---|---|
| ICE gathering | 5 s | none (use what exists) |
| Connection after answer | 15 s | user-initiated |
| `HELLO` after channel open | 5 s | none |
| Action response | 10 s | one automatic resend with the same `actionId`, then offer Resync |
| Resync | 5 s | one retry |
| Save write | 2 s warning | retry once, then user-visible error |

## Testing and Validation

Fault injection (network, storage, engine exception injection in dev builds), chaos tests, and the manual lifecycle matrix ([real-device-testing](../09-testing-and-quality/real-device-testing.md)). Each catalogue row has a test or a recorded manual check.

## Related Documents

[disconnection-and-reconnection](../04-networking/disconnection-and-reconnection.md) · [game-recovery](../08-storage-and-data/game-recovery.md) · [threat-model](threat-model.md)
