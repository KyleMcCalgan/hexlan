# Privacy

> **Maturity:** Planning baseline v0.1 · **Area:** Security · **Phases:** all · **Last reviewed:** 2026-12-20  
> Engineering guidance, not legal advice. A published privacy notice should be reviewed if the app is distributed widely.

## Purpose

State what data the app touches and the promise it makes: **it collects nothing**.

## Principles

1. **No collection.** No analytics, crash reporting, advertising, tracking, accounts or remote logging.
2. **Local only.** Everything is stored on the device; nothing leaves it except gameplay data and finished games you played together, with their replays (D-081, D-096), sent to the other players' devices on the local network.
3. **Minimal permissions.** Camera (pairing). Nothing else is requested.
4. **Transparent.** A plain-language statement in About and in the README.

## Data inventory

| Data | Where it lives | Leaves the device? | Notes |
|---|---|---|---|
| Player id (D-081) | Random, made on the device, in IndexedDB | Sent to the host and shown to the apps in the same lobby; stored in the finished games of the people you played with | Says nothing about the person or the phone; stays the same between games, so that the leaderboard can match them |
| Finished games (D-081) | IndexedDB on every phone that played | Only to phones of people who were in that game | Names, points, totals, date, length and rules; no cards from the game |
| Badges (D-111) | Worked out from the finished games; the three picked ones in IndexedDB | The three a player shows, to the others in the lobby; a new Starlight badge, to the others in that game | Nothing about the person |
| Hidden game (D-123) | Best score, who flew it and who flies next, in IndexedDB | Only its badge with the grade, when the player shows it; the other phones show it as a secret. Never the score or who flew it | Nothing about the person |
| Replays (D-096) | IndexedDB on every phone that played | Only to phones of people who were in that game, and only after its end | All moves and everybody's cards of a finished game; can be turned off and deleted |
| Display name, colour | Settings on the device; shown to the other players | Sent to the host/players in the game | Chosen by the player; may be a nickname |
| Game state and actions | Host device (and views on clients) | Sent over the local data channel, encrypted | Not sent anywhere else |
| Saved games | IndexedDB on the host/local device | No (unless the user exports a file) | Contain all players' hidden cards |
| Seat token and session id | Client IndexedDB | Sent only to the host it belongs to | |
| Own room code and its key, the room joined last (ADR-014) | `localStorage` | The code to whoever it is shared with; both to the relay, which keeps them for 60 days | Random, says nothing about the person |
| Camera frames | Memory only, during pairing | No; processed locally for QR decoding, never stored or transmitted | Camera closes after use |
| Local IP addresses | In the QR payload shown on screen | Seen by whoever scans it (same room) | Needed for connectivity; private addresses only |
| Diagnostics log | IndexedDB ring buffer, in memory | Only if the user copies/shares a report | No tokens, no card contents |
| Installation id (not built) | Random id in IndexedDB | **Never sent** | Used only for local bookkeeping; may be dropped if unused |

## Network contacts

| Contact | When | Data |
|---|---|---|
| The hosting site (GitHub Pages) | Loading or updating the web app | Standard HTTP request; GitHub sees IP/User-Agent per its own policy |
| GitHub Releases API | Only if the **optional update check** is enabled (Android) | An unauthenticated request; no app data |
| The relay for online play (Cloudflare) | Only after a player has chosen to play online | Everything the phones say to each other: names, moves, cards. Encrypted on the way, but the relay could read it. It passes it on, stores and logs nothing of it, and sees IP addresses |
| Other players' devices | During pairing and play | Game data over a DTLS-encrypted channel on the LAN |

No other third-party requests exist; the CSP and the offline test (no external requests during a game) enforce this ([offline-testing](../09-testing-and-quality/offline-testing.md)).

## Children and sensitive data

The app does not ask for ages or personal details. Names are free text chosen by players; the UI suggests nicknames.

## User controls

Settings → Data: view storage use, export, delete saved games, delete all data (clears IndexedDB, caches, service worker registration). Uninstalling the APK or removing the home-screen app removes the local data. Camera permission can be revoked in OS settings; the app falls back to text pairing.

## Statement for About (draft)

"This app has no accounts, no ads and no analytics. Your name and your games are stored only on your device. During play, your phone talks directly to the other players' phones on your local network. If you play online, a relay passes the messages on and keeps none of them. The camera is used only to scan connection codes and its images are never stored or sent."

## Compliance notes (informational)

With no collection by the developer, many obligations (consent banners, data-processing agreements) do not arise; GitHub Pages is a third-party host and the user's IP is visible to it when the app is loaded or updated. If the project later adds telemetry, accounts or a server, this document and the legal position must be revisited first (a new ADR).

## Related Documents

[threat-model](threat-model.md) · [persistence-overview](../08-storage-and-data/persistence-overview.md) · [legal-and-ip](../01-project-overview/legal-and-ip.md)
