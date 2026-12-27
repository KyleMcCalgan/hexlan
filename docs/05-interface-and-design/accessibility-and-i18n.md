# Accessibility and Internationalisation

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4, 6 · **Last reviewed:** 2026-12-20

## Purpose

The handoff does not mention accessibility or localisation. Retrofitting either is expensive, so this document sets modest, concrete targets for v1.0 (F-21).

## Accessibility targets (REQ-UI-10, REQ-UI-14)

Target: **WCAG 2.2 AA where it applies to a game**. A board game cannot be fully usable with a screen reader without a dedicated effort, so the goal is *broad* accessibility with a clearly defined scope.

| Area | Requirement |
|---|---|
| Colour | Never use colour alone: player colours have shapes/letters; terrain has patterns; legal spots have halo shapes; resources have icons. Contrast AA ([design-system](design-system.md)). |
| Colour-blind | Palette verified under three simulations; a high-contrast setting. |
| Text | Respect user font size (80% to 150%) and OS text scaling; layout tolerates 150%. |
| Motion | `prefers-reduced-motion` and an in-app option; no flashing over 3 Hz. |
| Touch | 44 px minimum targets; no precision gestures required (pinch has a +/- button alternative); no time-limited input. |
| Focus and keyboard | Visible focus ring; every action reachable by keyboard for desktop and switch access. |
| Screen reader | All controls have names; dynamic updates announced via a polite live region ("Sam rolled 8", "Your turn"); the board has **no text equivalent**. Playing with a screen reader is **not a goal** (D-119): the owner knows of nobody who needs it. The names and announcements stay, because the tests and the keyboard use them. |
| Haptics and sound | Optional and never the only feedback. |
| Cognitive | Plain language, consistent layout, undoable choices where rules allow, a rules reference always at hand. |
| QR pairing | Text-paste alternative for anyone who cannot scan or show a QR ([signalling](../04-networking/signalling.md)). |

Checks: axe-core on key screens in CI; a manual checklist (VoiceOver on iOS, TalkBack on Android, keyboard-only, 150% text, colour-blind simulation) in P4-M9 and P6-M3.

## Internationalisation (REQ-UI-11)

v1.0 ships **English only**, but all text goes through an i18n layer so adding a language is a data task.

| Topic | Decision |
|---|---|
| Library | A small library or hand-rolled catalogue with ICU-style plurals via `Intl.PluralRules`; decide in P4-M1 (candidates: `i18next`, `@lingui`, or a minimal typed catalogue). Prefer the smallest that supports typed keys and plurals. |
| Keys | Typed keys; missing key fails the type check and the CI check |
| Strings | In `src/i18n/en.ts` (one object per area); no concatenated sentences; named placeholders |
| Numbers and dates | `Intl.NumberFormat`, `Intl.DateTimeFormat` |
| Layout | Allow +40% length; no fixed-width labels; logical CSS properties (`margin-inline-start`) so right-to-left can be added |
| Fonts | The bundled fonts cover Latin extended; other scripts require new font bundles (later) |
| Game terms | Resource, card and award names are catalogue entries, so renaming or localising does not touch engine code ([ADR-009](../02-architecture/architecture-decisions/adr-009-original-ip-and-branding.md), D-052) |
| Engine | Emits codes and data only, never display text |
| Language choice | Follows the OS language when supported; override in settings |

## Out of scope for v1.0

Full voice control, Braille output, dyslexia-specific fonts (Atkinson Hyperlegible helps), captioned audio (there is no speech), a translated rulebook.

## Testing and Validation

Automated axe checks; lint rule banning raw string literals in JSX (allow-list for non-user text); pseudo-localisation mode (long accented strings) to find overflow; manual assistive-technology pass.

## Related Documents

[visual-direction](visual-direction.md) · [interaction-and-animation](interaction-and-animation.md) · [acceptance-criteria](../09-testing-and-quality/acceptance-criteria.md)

## Open Questions

Q-18 which second language (if any) after v1.0.
