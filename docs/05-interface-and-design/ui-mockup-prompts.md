# UI Mockup Prompts (image generation)

> **Maturity:** Working note v0.1 · **Area:** Interface · **Phases:** 4 · **Last reviewed:** 2026-12-21

## Purpose

Copy-paste prompts for an external image generator (for example ChatGPT image generation) to produce five UI mockup variants of the mobile game screen. The goal is to explore **UI layout and chrome** (bars, panels, hand, buttons, sheets, typography, colour), not board art. The mockups are inspiration only; nothing here is DECIDED. Any direction adopted from them goes through [visual-direction](visual-direction.md) and the [decision-log](../12-project-management/decision-log.md).

Content in the prompts follows [layout-and-navigation](layout-and-navigation.md), [game-board-and-player-info](../06-application-features/game-board-and-player-info.md), [trading-interface](../06-application-features/trading-interface.md) and the standard game terms in [visual-direction](visual-direction.md#game-terms-standard-names-d-052) (D-052).

## How to use

Do the steps in order, in **one** chat so the context carries over. Each prompt is in its own code block: copy one block at a time.

1. **Step 0:** generate the placeholder board. Re-roll until it is plain and clean. Save the image.
2. **Step 1:** paste the shared brief and attach (a) the placeholder board and (b) any layout reference screenshots. Wait for "Ready for variant 1".
3. **Steps 2 and 3:** paste variants 1 and 2 one at a time. **Attach the placeholder board image again to each variant message**, because image models forget attachments after a few turns.
4. **Step 4:** before variants 3 to 5, paste the density and interaction override. Variants 1 and 2 came out crowded, so 3 to 5 use different structures and a calm, board-first rule set.
5. **Steps 5 to 7:** paste variants 3, 4 and 5 one at a time (board image attached each time).
6. **Steps 8 and 9 (second design round):** after seeing variants 3 to 5, use the glossy landscape prompts. They take the landscape layout and add richer, dimensional UI, and they cover Build and buy (including buying development cards and pieces left), Trade and Development cards. Attach the UI-kit reference images to Step 8.
7. Use the **fix-up prompts** at the end when something drifts.

## Rules for the reference screenshots

Reference screenshots of other games are used **only to understand general structure** (top bar, opponent row, board, hand, action buttons). Do not ask the generator to copy their art, colours, icons or logos, and do not put the reference game's real name in any prompt or file in this repository (use the codename `voldemort`; see [legal-and-ip](../01-project-overview/legal-and-ip.md)). The prompts below already say this.

## The placeholder board

The board in every mockup is a **generic placeholder**, identical across variants, so only the UI changes. It will be replaced by the real board (see [board-3d-prototype](board-3d-prototype.md)). Do not judge the mockups on the board art.

---

## Step 0: placeholder board (generate first)

```
Create ONE image: a generic, simple, slightly tactile 3D hex-island board, shown from a gentle top-down angle (about 60-70 degrees, nearly straight on), used as a PLACEHOLDER for a UI mockup. Keep it basic and clean, not ornate. Plain neutral or transparent background, square canvas, NO UI, no phone, no text except the number tokens and harbour ratios.

BOARD: 19 hexes in the standard 3-4-5-4-3 island arrangement, surrounded by a flat, calm blue sea, with a simple rounded frame around the island. Tiles are chunky hexes with soft bevelled edges and slight thickness, like painted wood or matte plastic. Five simple terrain colours plus one desert tile, each with a clearly different colour and one very simple, subtle texture or motif so they are distinguishable at small size: Brick, Lumber, Wool, Grain, Ore, Desert. No detailed illustrations, no scenery, no characters.
NUMBER TOKENS: plain round discs with a bold number and small dots beneath; 6 and 8 in a heavier weight.
HARBOURS: simple small markers on the coast with "3:1" or "2:1".
PIECES: 4 player colours (clearly distinguishable), each with a few simple blocky roads, settlements (small houses) and cities (larger houses with a tower), placed plausibly mid-game. A simple dark pawn for the Robber on the desert tile.
STYLE: soft even lighting, very light contact shadows, no glow, no gradients beyond gentle material shading, no heavy detail. Original look: must not resemble any existing commercial board game's tiles, number discs, colours or art.
```

---

## Step 1: shared brief (paste once, attach the board image and any layout reference screenshots)

```
I'm designing the mobile UI for an original digital hex-island trading and building board game for 2-4 players, played on phones in the same room. I'll ask you for 5 different UI mockup variants, ONE IMAGE AT A TIME. First read this brief and reply only with "Ready for variant 1".

REFERENCE SCREENSHOTS (attached, if any): use them ONLY to understand the general structure of a good mobile board-game UI: a top bar, a row of opponent panels, a central hex board, a hand of resource cards along the bottom, and big action buttons. Do NOT copy their artwork, colours, tile illustrations, number discs, icons, card art, characters or logo. Everything you draw must be visually original and distinct from them.

WHAT EVERY IMAGE MUST SHOW
Output a single high-resolution presentation image on a plain neutral background containing TWO modern iPhone-style portrait phones side by side (about 390x844 proportion, rounded corners, Dynamic Island, home indicator, safe areas respected, nothing under the island):
 - LEFT phone: the main GAME SCREEN, "your turn, main phase".
 - RIGHT phone: the same game with a TRADE bottom sheet open (the board is dimmed behind it, the player's hand stays visible).
Small caption under each phone in clean type: "Game screen" and "Trade sheet". Realistic, flat, front-on UI mockup quality (like a Figma/Dribbble case study), no hands holding the phone, no perspective tilt.

GAME SCREEN CONTENT (all of it must be present and legible):
 1. Top bar: menu button, scoreboard button, rules button, last dice result (5 and 3) shown as two dice, and a turn label "Your move".
 2. Opponent strip: 3 opponent panels (Sam, Idris, Wren). Each shows name, a player colour AND a unique shape/glyph (colour-blind friendly), public victory points, resource card count, development card count, and a small connection dot (green/amber/grey). One panel has a "Longest Road" badge. A subtle marker shows whose turn it is.
 3. Board: use the ATTACHED BOARD REFERENCE IMAGE exactly. It is a generic placeholder that will later be replaced by a custom board, so keep it identical in every variant and do not redesign it. Only scale it to fit and place it on whatever background the variant's UI uses. Only the UI around it changes between variants. Legal building spots may be shown as small highlighted dots over the board.
 4. Activity ticker (one line): "Sam built a road".
 5. My hand: 5 resource cards grouped by type with counts (Brick 2, Lumber 3, Wool 1, Grain 2, Ore 0), and a separate row of development cards (names: Knight, Victory Point, Road Building, Year of Plenty, Monopoly) with one shown as "not yet playable".
 6. Action bar in the thumb zone: Build, Trade, Cards, and a large primary "End turn" button at the right.
 The player's own name is "Mara".

TRADE SHEET CONTENT (right phone): a bottom sheet titled "Trade" with tabs "Players | Bank | Harbour"; "You give" row (2 Lumber) and "You get" row (1 Ore) with +/- steppers; a row of 3 player avatars to offer to (Sam, Idris, Wren) with a "Propose" primary button; a small "Open to all" toggle. My hand remains visible beneath the sheet.

HARD RULES
 - No real-world game names, logos or brand marks anywhere. The app name shown, if any, is "Hexlan".
 - All text must be real, spelled correctly, short and readable. Use only the labels given above; do not invent gibberish text. If tiny text would be unreadable, simplify it instead of garbling it.
 - No emoji as icons. Use a custom, consistent-stroke icon set.
 - No purple-to-blue gradients, no glassmorphism or frosted glass, no neon glow, no stacks of heavy drop shadows.
 - Flat/clean UI render quality, pixel-crisp edges, consistent spacing, 4 player colours that are clearly distinguishable.
 - The board art is never part of the design exploration. Only the UI around it (bars, panels, buttons, cards, sheets, typography, colour, layout) varies.

Reply only with "Ready for variant 1".
```

---

## Step 2: Variant 1, Survey Chart UI (the current direction, baseline)

```
Variant 1 - "Survey Chart UI". Board: use the attached reference unchanged.
UI STYLE: warm off-white paper panels, near-black blue ink text, one warm orange-red accent for primary actions only. Small corner radius, hairline borders, no shadows. Headings in a characterful serif (like Fraunces), UI text in a highly legible humanist sans (like Atkinson Hyperlegible).
LAYOUT: classic stacked portrait: slim top bar, opponent strip of 3 compact panels, large board, one-line ticker, hand, 4-button action bar. Trade sheet slides up as a paper-coloured sheet with a hairline top edge.
```

## Step 3: Variant 2, Night Chart Room UI (dark theme)

```
Variant 2 - "Night Chart Room UI". Board: use the attached reference unchanged (it may sit on a dark surface with a thin brass frame, but do not recolour it).
UI STYLE: deep navy-ink backgrounds, brass/amber accent for primary actions, off-white text, thin brass hairline borders, subtle paper grain, NO glow, no neon. Serif headings, sans body.
LAYOUT: opponents are small vertical chips docked on the left edge of the board (name, VP, counts, connection dot) instead of a top strip, so the board gets more height. Hand is a horizontal row of resource tiles at the bottom; a floating circular End-turn button at bottom-right; a compact segmented action bar (Build, Trade, Cards) at bottom-left. Dark trade sheet with brass dividers.
```

## Step 4: density and interaction override (paste once, before variants 3 to 5)

Variants 1 and 2 came out crowded, with buttons grouped into boxed control panels. This override replaces the "must show everything" rule in the Step 1 brief for the remaining variants and forces genuinely different structures, not restyles.

```
UPDATE TO THE BRIEF for variants 3, 4 and 5. This replaces the "GAME SCREEN CONTENT" and "TRADE SHEET CONTENT" rules in the brief; everything else (two phones, captions, placeholder board, hard rules) stays.

PROBLEM WITH VARIANTS 1 AND 2: they were crowded, and grouped every button into a boxed "control panel". Do not repeat that. Variants 3 to 5 must NOT be restyles of the same layout. Each one uses a different screen structure and a different way for the player to interact, as described in the variant prompt.

CALM, BOARD-FIRST RULES:
 - The board gets at least 60% of the screen area and is the visual hero.
 - At most 8 persistent UI elements on the game screen.
 - Buttons float directly over the scene. Never put them inside a bordered bar, panel or card that groups them into a "control panel" (the only exception is a plain navigation tab bar if the variant calls for one).
 - Only essentials are always visible: the board, my five resource counts (Brick 2, Lumber 3, Wool 1, Grain 2, Ore 0), ONE primary action button for the current phase, the dice result (5 and 3), and minimal opponent presence (Sam, Idris, Wren: colour + shape + victory points only).
 - Everything else is ONE tap, drag or swipe away, with a small visible hint of how (a drag handle, a chevron, a small avatar, a tab): development cards (Knight, Victory Point, Road Building, Year of Plenty, Monopoly), opponent details (resource and dev card counts, connection dot, "Longest Road" badge), scoreboard, rules, menu, build menu, activity log.
 - No permanently visible ticker or log line. A short transient toast "Sam built a road" may appear.
 - At most about 12 words of visible text outside the board and the buttons. Generous spacing (at least 12 px gaps), large touch targets (at least 48 px), nothing under the Dynamic Island or home indicator.
 - STYLE: to isolate layout from look, keep the same simple dark-navy and warm-gold palette with a serif heading / sans body pairing as variant 2 in all three remaining variants, only cleaner and with far fewer borders and lines. Only the structure and interaction change.
 - RIGHT PHONE: show the TRADE interaction the way this variant's interaction model handles it (it does not have to be a bottom sheet). Content: I give 2 Lumber, I get 1 Ore, offer to Sam, Idris or Wren, an "Open to all" option, a "Propose" button, and Bank / Harbour as a small secondary option. Caption it "Trade".

Reply only with "Ready for variant 3".
```

## Step 5: Variant 3, Tab Modes (full-screen modes, calm board)

Different structure: the game is split into full-screen modes switched by a plain tab bar. The board screen stays nearly empty because details live on other tabs.

```
Variant 3 - "Tab Modes". Board: use the attached reference unchanged.
STRUCTURE: a plain bottom navigation tab bar with 4 tabs: Board, Players, Trade, Cards. Each tab is a full, uncluttered screen. This tab bar is the ONLY grouped bar in the design; the rest floats.
BOARD TAB (left phone): the board is nearly full-bleed. Floating on the scene with no containers: a small menu button top-left, a small pill top-centre showing "Your move" and the two dice (5 and 3), opponents as three tiny avatar badges (colour + shape + victory points only) in a row under it, my five resource counts as a single slim row of small chips just above the tab bar, and ONE large primary button bottom-right above the chips ("End turn"). Nothing else.
TRADE TAB (right phone): the Trade tab is selected and shows a full screen, not a sheet: a big "You give" card (2 Lumber, with + and -), a swap arrow, a big "You get" card (1 Ore), a row of three large avatars to choose who to offer to (Sam, Idris, Wren) plus a small "Open to all" switch, a large "Propose" button, and a small secondary link "Bank or harbour". My resource chips stay visible at the bottom above the tab bar.
(The Players tab would list each opponent as a large, spacious row with their details, and the Cards tab would hold development cards. You do not need to draw those, but the tab icons must be clearly labelled.)
```

## Step 6: Variant 4, Direct Manipulation (tap the board, no action bar)

Different interaction: there is no action bar and no tab bar. The player acts by tapping the thing on the board, and the UI appears next to their thumb.

```
Variant 4 - "Direct Manipulation". Board: use the attached reference unchanged.
STRUCTURE: NO bottom action bar and NO tab bar. The board fills the screen edge to edge. The player interacts by tapping things on the board and by one floating thumb button.
LEFT PHONE (game screen, mid-action): the player has just tapped an empty corner of a hex on the board. A small contextual popover anchored right next to that spot (with a tiny pointer) offers "Build settlement" with the cost shown as 4 small resource chips and a round tick button to confirm and a small cross to cancel. Other legal spots glow as soft dots. Persistent elements are only: small menu button top-left; the dice (5 and 3) top-right; three small round opponent avatar bubbles (colour + shape + victory points) tucked around the top edge of the board, tappable; my five resource counts as small floating chips in a single row at the bottom with a small drag handle above them (swipe up reveals the development cards); and ONE round primary button bottom-right ("End turn") with a tiny "..." hint that opens a short arc of three small round buttons (Build, Trade, Cards) for the thumb when tapped. No panels, no bars.
RIGHT PHONE (trade): the player tapped Sam's avatar bubble. A single focused, compact trade card appears in the lower half over the dimmed board with the header "Trade with Sam": "You give 2 Lumber" and "You get 1 Ore" with + and - steppers, a large "Propose" button, a small "Open to all" switch, and a small "Bank or harbour" link. The board and my resource chips stay visible above it.
```

## Step 7: Variant 5, Landscape Two-Thumb (landscape, controls under the thumbs)

Different orientation and ergonomics: landscape, held with two hands, with everything the thumbs need in the two lower corners and a clear board in the middle.

```
Variant 5 - "Landscape Two-Thumb". Board: use the attached reference unchanged.
STRUCTURE: LANDSCAPE. Show two phones in landscape (about 844x390), stacked vertically in the image (game screen above, trade below), with the same captions. The board is centred and large with plenty of sea around it. No bars across the top or bottom.
GAME SCREEN (top phone): the controls sit under the player's two thumbs and float directly over the scene with no containers. LEFT THUMB, bottom-left corner: my five resource counts as a vertical stack of five small chips. RIGHT THUMB, bottom-right corner: ONE large round primary button ("End turn") with a small round "+" next to it that opens Build, Trade and Cards. TOP-LEFT: a small menu button. TOP-CENTRE: a slim pill with "Your move" and the two dice (5 and 3). TOP-RIGHT: three small opponent avatar badges (colour + shape + victory points only); tapping one opens details. Nothing else is visible; development cards open from a small tab on the left edge.
TRADE (bottom phone): a centred, compact trade card in the middle of the landscape screen over the dimmed board, arranged as a horizontal row: "You give: 2 Lumber" on the left, a swap arrow, "You get: 1 Ore" on the right; under it three avatars to pick who to offer to (Sam, Idris, Wren), an "Open to all" switch and a large "Propose" button at the end. My resource chips stay in the bottom-left corner and the primary button in the bottom-right corner stay visible and in place.
```

## Step 8: Glossy Landscape, part 1 (game screen and Build and Buy)

Second design round. Takes the landscape layout from variant 5 and gives it richer, dimensional, game-like UI using stock mobile-game UI kits as **style references only**. Attach: (a) the placeholder board image and (b) the UI-kit reference images (glossy gel buttons, ribbon dialogs, pill counters, glass buttons).

Notes before you use it:

- The UI kits are third-party stock assets. Use them only as visual reference; nothing from them ships. Do not trace or reuse them without checking their licences ([licensing-and-attribution](../13-assets-and-branding/licensing-and-attribution.md)).
- This glossy direction differs from the "survey chart" direction in [visual-direction](visual-direction.md) (which avoids glass, glow and heavy shadows). It is exploration only. If it is adopted, log it as a decision first.
- Fonts named in the prompt (Lilita One, Fredoka, Nunito) are open-licence faces that can be bundled locally, but verify the licences before adoption.

```
NEW DESIGN ROUND - "Glossy Landscape". Keep from the original brief: the attached placeholder board used unchanged, two phones with captions, and all HARD RULES (no real-world game names or logos, real short correctly spelled text, no emoji icons, no gibberish). The earlier layout rules about calm, board-first screens still apply. Ignore the earlier palette instruction (dark navy and warm gold); the style below replaces it.

ATTACHED STYLE REFERENCES: several stock mobile-game UI kits. Use them ONLY to understand how the pieces are constructed: glossy gel buttons with a bright top highlight and a thick darker bottom lip; pill counters with a round icon medallion overlapping one end; ribbon-banner headers on dialogs; chunky rounded dialogs with an inner inset panel; bevelled round icon-only tiles. Do NOT copy any asset, layout, colour set or text from them (no "Lorem ipsum", no ads, no promo text). Make everything original, cohesive and fitting a tabletop island-trading game.

OUTPUT: one high-resolution presentation image with TWO modern iPhone-style phones in LANDSCAPE (about 844x390), stacked vertically on a plain neutral background. Captions: "Game screen" (top) and "Build and buy" (bottom). Flat front-on mockup, no hands.

STYLE:
 - DIMENSIONAL, NOT FLAT. Every interactive element is a physical-looking object: a bright specular highlight along the top edge, a subtle inner bevel, a darker "lip" on the bottom edge that gives it thickness, and a soft contact shadow beneath. Non-interactive info (dice result, labels) is matte so buttons clearly stand out.
 - PALETTE: bright but harmonious, tuned to sit on a calm blue sea. Rich teal-navy for dialog bodies with warm cream inset panels, warm gold for the primary action, glossy green for confirm, glossy red for cancel. No purple-to-blue gradients, no neon glow, no frosted-glass blur.
 - TYPOGRAPHY: chunky, rounded, friendly display type (like Lilita One or Fredoka SemiBold) for buttons, numbers and ribbon titles, with subtle inner shadow or outline so it pops; a clean rounded sans (like Nunito) for small text. No thin fonts, no serif, no default system font.
 - NO GROUPING. Every element is its own standalone object floating directly over the scene, spread toward the screen edges and corners with breathing room. No shared bars, panels or "control panel" containers. The only containers allowed are modal dialogs.
 - RESOURCES: five individual chunky tokens, each its own object, shaped like a small gem-edged card in its resource colour with a clear, original, slightly 3D illustrated icon (Brick: stacked bricks; Lumber: logs; Wool: a woolly sheep; Grain: a wheat sheaf; Ore: grey rocks) and a round count badge at its bottom-right corner. Counts: Brick 2, Lumber 3, Wool 1, Grain 2, Ore 0 (the 0 token is slightly dimmed). Spaced evenly down the left edge.

GAME SCREEN (top phone):
 - Centre: the board (placeholder, unchanged), large, with plenty of sea around it.
 - Top-left: a round, glossy, bevelled menu tile.
 - Top-centre: two glossy 3D dice showing 5 and 3, with a small ribbon banner "Your move" beneath them.
 - Top-right: three separate opponent counter-pills (Sam, Idris, Wren). Each has a round medallion overlapping its left end showing player colour AND a unique shape, with the name and a victory-point number (Sam 7, Idris 5, Wren 6) and a small star icon. A tiny chevron hints that tapping reveals details.
 - Left edge: the five resource tokens.
 - Bottom-left corner: a small card-back stack tile with a count badge "2" (tap to open development cards).
 - Bottom-right: a large, glossy gold "End turn" button, with a glossy round tile with a hammer icon labelled "Build" to its left.
 - Nothing else is visible.

BUILD AND BUY (bottom phone): the player tapped "Build". The board dims. A single dialog sits centre-right with a ribbon header "Build and buy" and a round glossy red close button on the ribbon corner. The resource tokens on the left and the End turn button stay visible. Inside the dialog, four rows, each with an icon, cost chips and a button:
   1. Road: cost 1 Brick, 1 Lumber. "11 left". Enabled glossy green "Build" button.
   2. Settlement: cost 1 Brick, 1 Lumber, 1 Wool, 1 Grain. "3 left". Enabled glossy green "Build" button.
   3. City: cost 2 Grain, 3 Ore. "4 left". Disabled grey button; the missing cost shows in red ("Ore 0/3").
   4. Development card: cost 1 Wool, 1 Grain, 1 Ore. "14 in deck". Disabled grey "Buy" button; missing cost in red ("Ore 0/1").
 The "left" numbers are the pieces I have remaining; show a small piece icon next to each.
```

## Step 9: Glossy Landscape, part 2 (Trade and Development cards)

Send after part 1 in the same chat, attaching the placeholder board again. It reuses the same style so the two images match.

```
Same design round, same style, same rules, same board and same style references as the previous image: dimensional glossy objects, no grouping, chunky rounded type, resource tokens down the left edge. Produce a NEW image with TWO landscape phones stacked vertically, captions "Trade" (top) and "Development cards" (bottom). Keep the persistent game screen elements from the previous image (menu tile, dice and "Your move" ribbon, opponent counter-pills, resource tokens, End turn and Build buttons, card-stack tile) visible and in the same places behind each dialog, with the board dimmed.

TRADE (top phone): a single dialog centred over the dimmed board, ribbon header "Trade" with a round red close button. Inside, laid out horizontally: a "You give" card showing 2 Lumber with glossy minus and plus buttons; a glossy swap arrow in the middle; a "You get" card showing 1 Ore with glossy minus and plus buttons. Below: three selectable round player medallions (Sam, Idris, Wren; Sam selected with a gold ring), a glossy "Open to all" toggle, a small text link "Bank or harbour", and a large glossy gold "Propose" button.

DEVELOPMENT CARDS (bottom phone): the player tapped the card-stack tile. The board dims. A ribbon header "Your cards" with a close button. Five tall, illustrated development cards fanned across the centre with original simple art and a name each: Knight, Victory Point, Road Building, Year of Plenty, Monopoly. The Road Building card is dimmed with a small tag "Not yet playable". The other four have a small glossy green "Play" button under them (Victory Point shows "Keep hidden" instead). At the right end, a glossy gold "Buy card" button with its cost shown as 3 small resource chips (Wool, Grain, Ore); it is disabled because Ore is 0.
```

---

## Fix-up prompts (use only when needed)

**The board got redrawn or restyled**

```
The board must be a faithful copy of the attached reference. Only scale it. Redo the UI around it and keep the board identical to the other variants.
```

**Text is garbled or unreadable**

```
Regenerate with fewer, larger labels. Keep only: top bar, player names, numbers, and the four button labels (Build, Trade, Cards, End turn).
```

**The UI looks too much like a known game's app**

```
More distinct from the reference screenshots: different panel shapes, different icon style, different button style, different palette. Keep the layout requirements.
```

**The placeholder board is too detailed (Step 0)**

```
Simplify: fewer textures, flatter colours, remove any illustrated scenery or characters. Keep chunky bevelled hex tiles.
```

**The placeholder pieces look like a famous game's (Step 0)**

```
Make the settlements and cities blockier and more abstract, and change the player colours so they are clearly different from any famous board game.
```

**Still too crowded (any variant)**

```
Too crowded. Remove everything except: the board, my five resource chips, one primary button, the dice result, and the minimal opponent avatars. Hide everything else behind a visible tap or swipe hint. No boxed panels around buttons.
```

**Flat UI on a 3D board looks mismatched (Variants 1, 2)**

```
The UI may be flat; the board stays 3D exactly as in the reference. Do not flatten the board.
```

## Follow-up screens to request once a direction is picked

Use the same style words as the chosen variant, and attach the chosen mockup:

- Home screen (Create game, Join game, Resume; settings, rules, about; offline-ready indicator).
- Lobby with seats, ready toggles and a QR join code ([qr-connection-flow](../04-networking/qr-connection-flow.md)).
- Building placement mode (legal spots highlighted, confirm and cancel).
- Robber move and victim picker ([building-and-robber-interface](../06-application-features/building-and-robber-interface.md)).
- Development cards sheet ([development-card-interface](../06-application-features/development-card-interface.md)).
- Game summary screen ([game-history-and-summary](../06-application-features/game-history-and-summary.md)).

## Related Documents

[ui-state-mockup-prompts](ui-state-mockup-prompts.md) (every game state in 8 grouped images, built on the glossy landscape baseline) · [visual-direction](visual-direction.md) · [layout-and-navigation](layout-and-navigation.md) · [design-system](design-system.md) · [board-3d-prototype](board-3d-prototype.md) · [legal-and-ip](../01-project-overview/legal-and-ip.md)
