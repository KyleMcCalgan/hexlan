# Design System

> **Maturity:** Planning baseline v0.1 · **Area:** Interface · **Phases:** 4 · **Last reviewed:** 2026-12-20

## Purpose

The tokens, primitives and component rules that make every screen consistent. Values are starting points that the owner and Phase 4 M1 finalise. P4-M1 started early (D-043): the colour, type, radius and motion tokens below are implemented in `src/ui/theme/tokens.css` and validated by `npm run check:contrast` (WCAG AA pairs, and player colours separable under three kinds of colour-blindness). Tailwind's default colours, radii and sizes are removed, so only these tokens exist.

## Style (DECIDED, D-064)

A **glossy game kit**, following the owner's mockups ([ui-mockup-review](ui-mockup-review.md)): sea background, dark green pills and ribbons with a gold edge, cream dialogs, glossy buttons. One gold primary button per screen, green confirms, red cancels or leaves, grey means unavailable and says why when tapped. Colours are in `src/ui/theme/tokens.css`, shapes and shading in `src/ui/theme/kit.css`, and pictures behind the components in `src/ui/art/`, so rendered images can replace them later. Where the older rules below on radius, borders and elevation disagree, this section wins. The portrait screens add a drawn backdrop, a page panel and form controls in `src/ui/theme/menus.css` (D-068). The design preview still has the plain look.

## Tokens

Defined once as CSS variables, exposed to Tailwind through the theme (`@theme` in Tailwind v4), never hard-coded in components.

### Spacing and sizing

4 px base unit: 4, 8, 12, 16, 24, 32, 48. **Minimum touch target 44 x 44 CSS px** (REQ-UI-03), 48 preferred for primary actions. Gap between adjacent targets at least 8 px.

### Radius, border, elevation

Radius: 2, 4, 8 px only (small). Borders: 1 px hairline ink at 20% opacity; 2 px for focus and selected states. Elevation: at most two levels, using borders first and a single short shadow second.

### Colour (names and intent; hex values chosen in P4-M1 and validated for contrast)

| Token | Intent |
|---|---|
| `paper-50/100/200` | Surfaces |
| `ink-900/700/500` | Text and strokes |
| `sea-300/500` | Water |
| `accent-600` | Primary action (one hue) |
| `terrain-*` | Six terrain fills plus patterns |
| `seat-1..4` | Player colours (colour-blind safe, see below) |
| `ok/warn/bad` | Status |

**Contrast:** text against background at least WCAG AA (4.5:1 body, 3:1 large text and UI strokes). Checked in CI with a script over the token table.

### Player colours

**Now (D-064, D-090):** circle, triangle, hexagon and square, always with an outline (ink on light surfaces, cream on dark ones). The shape comes with the seat; the colour is the player's own and free. Blue, red, pink and white are the classic colours of the four shapes, used until somebody chooses. The 3D board shows the colour only, which is why two colours in a game may not be too similar ([session-and-identity](../04-networking/session-and-identity.md#display-names-and-colours)).

In the code, `SeatPaints` sets `--color-seat-1` to `--color-seat-4` for everything inside it, so components keep using `seat-1..4` and never see a hex value. The 3D board gets the colours with its pieces.

The four classic colours are distinguishable under deuteranopia, protanopia and tritanopia (verified with a simulation), each with a **shape/letter pair** (for example circle A, square B, triangle C, diamond D) that appears on the player panel, pieces and log.

### Typography scale

Base 16 px; scale 12, 14, 16, 18, 22, 28, 36. Line height 1.4 body, 1.2 headings. User font-size setting multiplies the base (80% to 150%). Never below 12 px.

### Motion tokens

Durations 80, 160, 280, 480 ms; easing curves: `out-quick` and `settle`. `prefers-reduced-motion` or the in-app setting maps all durations to 0 or a fade.

## Primitives (components)

| Component | Rules |
|---|---|
| Button (primary, secondary, quiet, danger) | Label always text; icon optional; disabled state explains why in a hint when tapped |
| Icon button | 44 px; accessible name required |
| Panel / sheet | Bottom sheets for actions; full-screen sheets for pairing and settings |
| Toast | Short, polite live region; one at a time |
| Dialog | One at a time: ribbon title, dimmed background, scrolls inside, clear of the resource tokens on the game screen; the game summary is the one dialog that fills the screen, on the sea, with its pages at the left (D-075); focus trap; Esc closes it unless the player has to answer |
| Resource chip, resource hand | Shows icon + count; uses the resource pattern as well as colour |
| Player panel | Name, colour/shape, VP, card counts, connection state |
| Stepper | For quantities (trade, discard) with long-press repeat |
| Tab bar | Maximum four items |
| QR frame | Fixed white quiet zone, fixed size, brightness hint |

A living component gallery shows every state: default, pressed, disabled, focus, error, long text, large text, reduced motion. **Today** this is the *Design preview* screen reachable from Home (the app has no URL routing, so no `/#/gallery`). It ships in web builds during Phases 1 to 5 so it can be opened on phones, and is removed from release builds in Phase 6 (D-043). Implemented so far: Button (primary, secondary, quiet, danger; a disabled button explains why when tapped), Panel, ResourceChip, PlayerBadge, Stepper (long-press repeat), Dialog, and pictures for resources and actions. Not yet: Toast, Tabs.

## Iconography

Single consistent stroke style, 24 px grid, 1.75 px stroke. Source SVGs in `src/ui/icons/`, imported as components. Never use emoji or a third-party pack without recording its licence.

## i18n readiness

All strings via the catalogue; layouts must tolerate +40% text length; no text in images; numbers and plurals via `Intl`.

## Dependencies

[visual-direction](visual-direction.md) · [accessibility-and-i18n](accessibility-and-i18n.md)

## Testing and Validation

Visual regression snapshots of the gallery (Playwright), contrast check script, an axe-core pass on gallery and main screens.

## Related Documents

[layout-and-navigation](layout-and-navigation.md) · [board-rendering](board-rendering.md)
