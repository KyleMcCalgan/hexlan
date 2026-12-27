# Threat Model

> **Maturity:** Planning baseline v0.1 · **Area:** Security · **Phases:** 2, 5, 6 · **Last reviewed:** 2026-12-20

## Purpose

State who might attack or break the system, what they could gain, and which defences are in scope. The product is a living-room game among acquaintances; the model is proportionate.

## Assets

| Asset | Why it matters |
|---|---|
| Hidden game information (hands, deck order, RNG state) | Fairness |
| Seat identity (seat token) | Stops another player taking your seat |
| Host's availability and integrity | Game continues, rules enforced |
| Players' device safety | No malicious code, no exposure of device data |
| Saved games | Contain all secrets |
| Distribution channel (site, APK) | Users must receive the genuine app |

## Trust assumptions

- Players are physically together and broadly cooperative; casual cheating is the main threat, not organised attack.
- **The host device can see everything** (authoritative state). Hosts are trusted not to peek; this is the same as someone who shuffles real cards ([ADR-002](../02-architecture/architecture-decisions/adr-002-host-authoritative.md)).
- Networks (hotspot, home Wi-Fi) may contain other people's devices; **they are untrusted**.

## Actors

| Actor | Capability |
|---|---|
| Curious player | Browser dev tools on their own phone (Android with USB debugging, Safari Web Inspector) |
| Cheating client | Modified client sending crafted messages |
| Nearby device on the same network | Can try to connect or sniff (WebRTC is encrypted) |
| Bystander with a camera | Can photograph QR codes |
| Malicious save/import file | Delivered by a friend or the web |
| Supply-chain attacker | Compromised dependency or CI |
| Rights holder / platform (not an attacker, a business risk) | Takedown, policy ([legal-and-ip](../01-project-overview/legal-and-ip.md)) |

## Threats and mitigations (STRIDE-style)

| # | Threat | Mitigation | Residual |
|---|---|---|---|
| T-01 | A client reads other players' cards from received data | Per-seat projections by allow-list; no secrets sent; tests ([game-state](../03-game-engine/game-state.md)) | A host-side bug; tested heavily |
| T-02 | A client sends illegal or out-of-turn actions | Host validates everything with the engine; actor taken from the connection, not the message | None for rules; abuse limits handle floods |
| T-03 | Impersonation: a client claims another seat | Seat token (128-bit) required to rejoin; token rotates; host eyes on lobby | A token stolen from a device |
| T-22 | Online: somebody guesses or finds a room code | 31^6 codes, few attempts a minute for each address; it only leads to a free seat in an open lobby, where the host sees and can remove them. A running game needs a seat token | A stranger in the lobby |
| T-23 | Online: somebody uses up the free allowance, or takes over a code | Only the app's own address is let in by browsers, limits for size, speed and players; a code belongs to the key of its host | Online play is off until the next day; local play is not affected |
| T-04 | Rogue device joins the game | The host only accepts an ANSWER it scanned itself; one-time OFFER; DTLS fingerprint pinning; lobby visible to all | A bystander who also controls a device in the room can still be admitted by a careless host |
| T-05 | Photographing and replaying a QR | OFFER is single-use, 120 s TTL; ANSWER bound to the pairing id and consumed; the host sees the lobby | Minimal |
| T-06 | Network sniffing or tampering | DTLS-encrypted data channel; fingerprint authentication | None practical |
| T-07 | Message flood or oversize message (DoS of host) | Size limit, rate limit, strict schema, disconnect on abuse ([message-validation-and-session-integrity](message-validation-and-session-integrity.md)) | Wi-Fi-level DoS not addressed |
| T-08 | Prototype pollution / malformed JSON | Safe decode (`JSON.parse` + Zod `.strict()`), no object merging of untrusted data; reject `__proto__` and similar keys | |
| T-09 | Malicious saved game or backup import | Strict schema, size cap, invariants check, no code execution, refuse newer formats | A crafted valid-but-silly state is just a game |
| T-10 | XSS via player names | React escapes; length/charset validation; no `dangerouslySetInnerHTML`; CSP | |
| T-11 | Supply-chain compromise | Lockfile, pinned CI actions, audit, licence and install-script review, minimal dependencies, reproducible builds, provenance for releases | Nonzero; accept |
| T-12 | Fake app distributed with the same name | Publish signing certificate fingerprint and checksums; PWA served only from the official URL; Android developer verification | Users may still install fakes |
| T-13 | Tampered APK on third-party sites | Checksums, signature; guidance to download only from the official release page | |
| T-14 | Cheating by the host | Out of scope; documented trust assumption | Accept |
| T-15 | Camera misuse | Camera used only in pairing screens; indicator; closes on leave; no frames stored or sent | |
| T-16 | Local data theft from the device | Not defended beyond OS sandboxing; tokens and saves are low value | Accept |
| T-17 | Replay of old network messages on a new connection | New DTLS session per connection; `n` sequence numbers; actionId idempotency | |
| T-18 | Predictable randomness for dice | Dice derive from the PRNG whose seed comes from `crypto.getRandomValues` on the host | PRNG is not cryptographic. The seed is in every player's view, so a modified app could work out the dice and the deck to come; the owner accepts this among friends (2026-12-23) |
| T-19 | Seat token leakage via logs/diagnostics | Never logged; diagnostics redacts; exports exclude tokens | |
| T-20 | A changed app sends invented finished games, or claims another player's id to read theirs (D-081) | Only games in which both sides took part are sent or accepted; strict schema; bounded number; nothing stored is replaced | Somebody you play with can invent wins between the two of you. The id proves nothing; accepted for a score among friends. A host can also give a player's phone another id (D-083), which is meant for a phone that has lost its own |
| T-21 | A replay gives away hidden cards during the game, or a changed app sends an invented or enormous one (D-096) | The host sends moves only after the winning move (leak test over whole random games); parts are bounded and taken in order; the game is rebuilt by the receiver's own rules and must match the record it already has | |

## Out of scope

Nation-state adversaries, rooted devices, side channels, a malicious operating system, anti-cheat against a determined modified host, account security (no accounts), and anything involving remote network attackers (the game never accepts inbound internet connections).

## Security requirements traceability

REQ-NET-08, REQ-NET-10, REQ-NET-11, REQ-SEC-01 to REQ-SEC-05 map to T-01 to T-19 as above. The PoC verifies T-04 to T-06 on real devices (fingerprint mismatch rejected, expired OFFER rejected).

## Review cadence

Revisit at every gate and whenever a new input channel (import, text pairing, deep link) is added.

## Related Documents

[message-validation-and-session-integrity](message-validation-and-session-integrity.md) · [privacy](privacy.md) · [failure-handling](failure-handling.md)
