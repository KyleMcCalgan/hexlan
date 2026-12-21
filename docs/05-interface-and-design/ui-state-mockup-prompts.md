# UI State Mockup Prompts (grouped, 8 images)

> **Maturity:** Working note v0.2 · **Area:** Interface · **Phases:** 4 · **Last reviewed:** 2026-12-21

## Purpose

Prompts for an external image generator (for example ChatGPT) to produce mockups of **every game state in 8 images**. Each image is a grid of 4 to 6 landscape phone panels showing related states, all in the same glossy style and layout, based on two approved reference images. Everything here is exploration, not DECIDED. If the glossy direction is adopted it needs a decision-log entry, because it differs from [visual-direction](visual-direction.md).

Names use the standard game terms (Brick, Lumber, Wool, Grain, Ore; Settlement, City, Robber; Knight, Victory Point, Road Building, Year of Plenty, Monopoly; Longest Road), per D-052. This follows the exploration round in [ui-mockup-prompts](ui-mockup-prompts.md) (Steps 8 and 9). State content follows [game-board-and-player-info](../06-application-features/game-board-and-player-info.md), [building-and-robber-interface](../06-application-features/building-and-robber-interface.md), [trading-interface](../06-application-features/trading-interface.md), [development-card-interface](../06-application-features/development-card-interface.md) and [layout-and-navigation](layout-and-navigation.md).

## How to use

1. Start a **new** chat. Attach the **two reference images**: the one captioned "Trade modes" / "Incoming offers" and the one captioned "Build on board" / "Trade".
2. Paste the **master brief** below. Wait for the reply "Ready".
3. Paste **one image prompt at a time** (images 1 to 8). Attach nothing more.
4. If the text in a grid is too small to read, use the "too small" fix-up at the end to redo part of the grid larger.

## What is covered

| Image | Panels | States |
|---|---|---|
| 1. Turn flow | 4 | Your move (idle), before the roll, dice result and production, waiting for another player |
| 2. Setup | 4 | First settlement, road, second settlement with starting resources, waiting for others |
| 3. Building | 4 | Build and buy dialog, placing a road, upgrading to a city, Road Building free roads |
| 4. Trading | 6 | Players tab, Bank / Harbour tab, offer sent, receiving an offer, offer I cannot afford, trade completed |
| 5. Rolling a 7 | 5 | Discard, waiting for discards, move the Robber, choose who to steal from, steal result |
| 6. Development cards | 6 | Cards sheet, buying a card, play Knight, play Year of Plenty, play Monopoly, Monopoly result |
| 7. Info and menus | 5 | Opponent details, scoreboard, hex info, pause menu, Longest Road award |
| 8. Special screens | 4 | Waiting for a player to reconnect, pass the device (hot-seat), game won, game summary |

Not drawn separately because they are only a message or status change on an existing panel: "Nobody accepted" (a status line in the offer-sent panel), "I accepted, waiting for the proposer" (the receiving-an-offer card changes text), "Waiting during setup" is included in image 2. The counter-offer idea is not in v1.0 (Q-13) and is dropped.

## Known conflicts the prompts resolve

| Topic | Reference images | What the prompts use |
|---|---|---|
| Bottom-right buttons | One shows Trade, Bank, End turn; the other Trade, Build, End turn | **Trade, Build, End turn.** Bank lives inside the Trade dialog as the "Bank / Harbour" tab ([trading-interface](../06-application-features/trading-interface.md)) |
| Counter-offers | "Incoming offers" shows Counteroffer and Adjust | Not in v1.0 (only the active player proposes; Q-13). Offers show **Accept and Decline** only |
| Player identity | Opponents shown with face portraits in one image | Colour **and** unique shape medallions everywhere ([accessibility-and-i18n](accessibility-and-i18n.md)) |
| Dialog placement | Trade dialog covers the dice and bottom-right buttons | Dialogs must not cover the resource tokens, the dice or the bottom-right buttons |

---

## Master brief (paste once, with the two reference images attached)

```
I'm designing the mobile UI for an original digital hex-island trading and building board game for 2-4 players on phones in the same room. The two attached images are my approved BASELINE. I will ask you for a series of images, ONE AT A TIME. Each image is a GRID of several landscape phone panels, one panel per game state. First read this brief and reply only with "Ready".

REFERENCE IMAGES: one is captioned "Trade modes" (top) and "Incoming offers" (bottom); the other is "Build on board" (top) and "Trade" (bottom). Keep their visual style EXACTLY: glossy, dimensional gel buttons with a bright top highlight and a darker bottom lip; ribbon-header dialogs in a teal frame with a cream inset panel; round glossy icon tiles; pill counters with a round medallion at one end; chunky rounded display type for buttons, numbers and titles; the same blue sea, the same placeholder board, the same gem-edged resource tokens. Do not restyle anything. Do not copy any real-world game's art; keep everything original.

WHERE THE REFERENCES DISAGREE OR DIFFER FROM THIS BRIEF, FOLLOW THIS BRIEF: the bottom-right buttons are always Trade, Build and End turn (the "Bank" button in the "Trade modes" image is replaced by Build; banking lives inside the Trade dialog as the tab "Bank / Harbour", next to the tab "Players"). Offers have only Accept and Decline buttons (no "Counteroffer" and no "Adjust"). Players are shown as colour+shape medallions, never as face portraits. Use these resource names: Brick, Lumber, Wool, Grain, Ore.

OUTPUT FORMAT FOR EVERY IMAGE: ONE high-resolution image containing a GRID of landscape iPhone-style phone panels (each panel about 844x390, rounded corners, camera cut-out on the left edge as in the references), in 2 columns and as many rows as needed, on a plain light neutral background with an even gap. Every panel is a complete, separate mockup of one state, all panels the same size, no hands, front-on. Under each panel, a short bold caption with its number and state name, for example "1. Before the roll". Choose a canvas shape that fits the grid (wide for 2x2, tall for 2x3). Every panel must stay crisp and readable: if text would be unreadable, simplify the text instead of shrinking it.

PERSISTENT LAYOUT (the canon; every panel keeps these in the same places unless the panel says otherwise):
 - Board: the same placeholder island in every panel, centred, same layout and number tokens as the references.
 - Top-left: round glossy teal menu tile.
 - Top-centre: two glossy 3D dice with a ribbon "Your move" beneath them. Last roll: 5 and 3.
 - Top-right: three separate opponent counter-pills, each with a colour+shape medallion, name, a star and public victory points: Sam (red triangle) 7, Idris (blue hexagon) 5, Wren (green diamond) 6, each with a small chevron. I am Mara, a purple circle. My own pieces are purple.
 - Left edge: five separate gem-edged resource tokens with illustrated icons and count badges, top to bottom: Brick 2, Lumber 3, Wool 1, Grain 2, Ore 0 (the 0 token is dimmed).
 - Bottom-left: a card-back stack tile with a count badge "2" (my development cards).
 - Bottom-right: three glossy buttons: a round "Trade" tile (arrows icon), a round "Build" tile (hammer icon), and a large gold "End turn" button.
 - No permanent log or ticker. Transient messages appear as a small toast.
 - Mid-game panels show each player's pieces on the board: 2 to 3 settlements and 2 to 4 roads per player in their colour, each player with a distinct silhouette. Use the SAME piece placement in every mid-game panel. The Robber stands on the desert tile unless a panel moves it.
 - Setup panels start with an empty board, all resource counts 0 and all victory points 0.

DIALOG RULES: dialogs are ribbon-header cream panels in a teal frame with a round glossy red close button. They must NOT cover the resource tokens on the left, the dice at top-centre, or the bottom-right buttons. The board behind a dialog is dimmed. Buttons that cannot be used are grey and flat, with the reason in small text.

CONSISTENCY: in every panel change ONLY what that state needs. Do not move, rename or restyle anything else. All panels in one image must look like the same app.

TEXT RULES: all text must be real, short, correctly spelled and readable, using only the labels given in the prompt. No gibberish text. No real-world game names or logos anywhere. Card names such as "Monopoly" are text labels only: do not draw any board-game branding, mascot, top hat, banknotes or board. No emoji as icons.

Reply only with "Ready".
```

---

## Image 1: Turn flow (4 panels, 2x2)

```
IMAGE 1 - "Turn flow". A 2x2 grid of 4 landscape panels, captions "1. Your move", "2. Before the roll", "3. Dice result", "4. Waiting for Sam".

PANEL 1 - "Your move": the idle baseline, persistent layout exactly as in the brief with mid-game pieces on the board. Dice show 5 and 3, ribbon "Your move". Trade, Build and End turn all enabled; End turn is the glossy gold primary. Tiny chevrons on the opponent pills and a small hint on the card-stack tile show they can be tapped.

PANEL 2 - "Before the roll": start of my turn. The dice show blank question-mark faces, ribbon "Your turn". The End turn button is REPLACED by a very large glossy gold "Roll dice" button with a small dice icon. Trade and Build are dimmed grey with a tiny label "Roll first". The card-stack tile has a soft gold pulse (a Knight can be played before rolling).

PANEL 3 - "Dice result": I rolled 5 and 3 = 8. Dice show 5 and 3, ribbon "Rolled 8". The hexes numbered 8 glow gold. Small resource cards fly from the glowing hexes to the Brick and Grain tokens, each with a round "+1" badge; counts now read Brick 3 and Grain 3. The button is the gold "End turn" again.

PANEL 4 - "Waiting for Sam": it is Sam's turn. Ribbon "Sam's turn", dice show 4 and 2. Sam's pill has a bright gold ring. Trade, Build and End turn are dimmed with one small label "Waiting for Sam". A small toast near the top-centre: "Sam built a road".
```

## Image 2: Setup (4 panels, 2x2)

```
IMAGE 2 - "Setup". A 2x2 grid of 4 landscape panels, captions "1. First settlement", "2. Road", "3. Starting resources", "4. Waiting". Setup rules: empty board at the start, all resource counts 0, all victory points 0, the Trade, Build and End turn buttons hidden, no dice.

PANEL 1 - "First settlement": ribbon "Place your first settlement" with a small round counter "1 of 2". All legal settlement spots on the board glow as soft pulsing white dots, with tiny probability pips beside the best ones. One spot is tapped: a translucent purple settlement preview with a small popover pointer showing a glossy green tick and a red cross. A small glossy round "pips" toggle tile at bottom-right.

PANEL 2 - "Road": my first purple settlement is placed. Ribbon "Place a road next to it", counter "1 of 2". Only the 2 or 3 edges touching my settlement glow. One is tapped: a translucent purple road preview with a tick and cross popover.

PANEL 3 - "Starting resources": second round. I have just confirmed my SECOND settlement and its road. Ribbon "Starting resources". Small resource cards fly from the three hexes touching that settlement (Lumber, Grain, Wool) to the matching tokens, each with a "+1" badge; counts now read Lumber 1, Grain 1, Wool 1, the others 0. The board shows my 2 settlements and 1 road plus the others' earlier placements.

PANEL 4 - "Waiting": ribbon "Idris is placing a settlement". Idris's pill has the gold ring, my buttons are hidden, my resource counts are 0, victory points show 1 each (Sam 1, Idris 1, Wren 1). A small toast "Waiting for Idris".
```

## Image 3: Building (4 panels, 2x2)

```
IMAGE 3 - "Building". A 2x2 grid of 4 landscape panels, captions "1. Build and buy", "2. Place a road", "3. Upgrade to a city", "4. Road Building".

PANEL 1 - "Build and buy": I tapped Build. The board dims. A centred-right ribbon dialog "Build and buy" with a round red close button. Four rows, each with an icon, cost chips, pieces left, and a button:
   Road: 1 Brick, 1 Lumber. "11 left". Enabled glossy green "Build".
   Settlement: 1 Brick, 1 Lumber, 1 Wool, 1 Grain. "3 left". Enabled glossy green "Build".
   City: 2 Grain, 3 Ore. "4 left". Grey disabled button; the missing cost in red "Ore 0/3".
   Development card: 1 Wool, 1 Grain, 1 Ore. "14 in deck". Grey disabled "Buy"; missing cost in red "Ore 0/1".
 The resource tokens at left and the End turn button stay visible.

PANEL 2 - "Place a road": I chose Road; the dialog is closed. All legal road edges next to my pieces glow as soft pulsing outlines. A small floating glossy red "Cancel" chip at bottom-centre. One edge is tapped: a translucent purple road preview with a popover "Build road" showing cost chips (1 Brick, 1 Lumber) and a green tick and red cross. Trade and Build are hidden; End turn is dimmed.

PANEL 3 - "Upgrade to a city": for this panel my resources are Brick 0, Lumber 0, Wool 0, Grain 2, Ore 3. I chose City. My three purple settlements pulse gold as upgrade targets. One is selected: a translucent larger purple city with a tower over it, and a popover "Build city" with cost chips (2 Grain, 3 Ore), a green tick and a red cross. Red "Cancel" chip at bottom-centre.

PANEL 4 - "Road Building": ribbon "Place 2 free roads" with a round counter "2 free roads left". Legal road edges glow gold; one is selected with a translucent purple road preview and a tick and cross popover. A glossy "Finish early" button at bottom-right replaces End turn. Trade and Build are hidden.
```

## Image 4: Trading (6 panels, 2 columns x 3 rows)

```
IMAGE 4 - "Trading". A 2-column by 3-row grid of 6 landscape panels on a tall canvas, captions "1. Players tab", "2. Bank / Harbour tab", "3. Offer sent", "4. Receiving an offer", "5. Offer I can't afford", "6. Trade completed".

PANEL 1 - "Players tab": I tapped Trade. A centred ribbon dialog "Trade" with a round red close button and two glossy tabs: "Players" (selected, gold) and "Bank / Harbour". Under them: three selectable recipient chips with colour+shape medallions (Sam, Idris, Wren, all selected) and a glossy "Open to all" switch. Below: a "You give" column of five small resource tiles with steppers (Lumber set to 2, others 0), a glossy swap arrow, and a "You get" column of five tiles (Ore set to 1, others 0). A large glossy green "Propose" button at the bottom.

PANEL 2 - "Bank / Harbour tab": same dialog with "Bank / Harbour" selected. Five rows, one per resource, each with the icon, my count and a ratio badge: Brick 4:1, Lumber 3:1 (small harbour icon), Wool 4:1, Grain 2:1 (small harbour icon), Ore 4:1. The Lumber row is selected as "give" with a stepper at 3; the Ore row is selected as "get". One large glossy green button: "Trade 3 Lumber for 1 Ore".

PANEL 3 - "Offer sent": dialog titled "Waiting for answers" with the offer summary at the top (2 Lumber to 1 Ore chips). One row per recipient with a medallion and a status: Sam "Waiting..." with a small spinner; Idris "Declined" with a red cross; Wren "Accepted" with a green tick and a glossy green "Trade with Wren" button. A glossy red "Cancel offer" button at the bottom.

PANEL 4 - "Receiving an offer": it is Sam's turn and he proposed a trade to me. Ribbon "Sam's turn", my buttons dimmed. A compact offer card slides in from the right over the empty sea (not over the board centre or my tokens): Sam's medallion, "Sam offers", chips "2 Brick" then an arrow then "1 Grain", and two big buttons: glossy green "Accept" and glossy red "Decline". I have Brick 2 and Grain 2, so Accept is enabled.

PANEL 5 - "Offer I can't afford": same as panel 4, but the offer is "Sam offers 2 Brick for 1 Ore". I have Ore 0, so the "Accept" button is grey and disabled with a small red reason "You don't have 1 Ore". "Decline" stays red and enabled.

PANEL 6 - "Trade completed": the dialog is closed. On the left tokens the Lumber token shows a red "-2" badge and reads 1; the Ore token shows a green "+1" badge and reads 1 (no longer dimmed). A toast near the top-centre: "Traded with Wren".
```

## Image 5: Rolling a 7 and the Robber (5 panels, 2 columns x 3 rows)

```
IMAGE 5 - "Rolling a 7". A 2-column by 3-row grid on a tall canvas with 5 landscape panels (the last row has one panel, centred), captions "1. Discard", "2. Waiting for discards", "3. Move the Robber", "4. Choose who to steal from", "5. Steal result". In all panels the dice show 4 and 3 and the ribbon reads "Rolled 7" unless the panel says otherwise.

PANEL 1 - "Discard": I hold 8 cards so I must discard 4. A blocking ribbon dialog "Too many cards" with the line "Discard 4". Five columns, one per resource, each with the icon, my count and glossy minus and plus steppers for the discard amount: I have set Brick 1 and Lumber 2, others 0. A running counter "3 of 4". A large glossy "Confirm" button that is grey and disabled until the count is exactly 4.

PANEL 2 - "Waiting for discards": a small centred ribbon card "Waiting for discards" listing Sam "Done" (green tick), Wren "Discarding..." (spinner) and Idris "Nothing to discard" (grey dash). My buttons are dimmed.

PANEL 3 - "Move the Robber": ribbon "Move the Robber". Every valid hex (all except the current one) has a soft gold pulsing outline. One Grain hex with token 8 is selected: a translucent ghost Robber pawn stands on it and a popover "Blocks Grain 8" with a green tick and red cross. The real Robber still stands on the desert tile. Trade, Build and End turn are hidden; there is no Cancel.

PANEL 4 - "Choose who to steal from": the Robber has moved; the board is dimmed. A ribbon dialog "Steal a card" lists the players with a settlement or city next to that hex: Sam with a medallion and "3 cards" as a small fan of 3 card backs, and Idris with "5 cards" as 5 card backs. Never show card contents. Each row has a glossy gold "Steal" button.

PANEL 5 - "Steal result": I stole from Sam. A single card flips face-up in the centre over the dimmed board showing a Wool card with the ribbon "You took 1 Wool from Sam"; it flies to the Wool token (count now 2, green "+1" badge). A small toast "Robber moved".
```

## Image 6: Development cards (6 panels, 2 columns x 3 rows)

```
IMAGE 6 - "Development cards". A 2-column by 3-row grid of 6 landscape panels on a tall canvas, captions "1. Your cards", "2. Buying a card", "3. Play Knight", "4. Play Year of Plenty", "5. Play Monopoly", "6. Monopoly result".

PANEL 1 - "Your cards": I tapped the card-stack tile. The board dims. A wide ribbon dialog "Your cards" with a close button. Five tall illustrated cards (original simple art) side by side with a name and state label each: Knight (green "Playable" and a glossy green "Play" button), Road Building (padlock and "Bought this turn"), Year of Plenty (dimmed, "Played"), Victory Point (label "Hidden point", no Play button), Monopoly (green "Playable" and "Play"). At the right end a glossy gold "Buy card" button with the cost as three small chips (Wool, Grain, Ore) and "14 in deck"; it is grey and disabled because Ore is 0, with the reason "Need 1 Ore". A small note "One card per turn".

PANEL 2 - "Buying a card": for this panel my resources are Wool 1, Grain 2, Ore 1. I confirmed a purchase. One large card flips face-up in the centre over the dimmed board showing the Knight card with its illustration and name, ribbon "You bought a Knight", and a small padlock tag "Can't play this turn". The Wool, Grain and Ore tokens show red "-1" badges. The card-stack tile now reads 3. A small note "13 in deck".

PANEL 3 - "Play Knight": a small centred ribbon dialog "Play Knight?" with the Knight card art on the left and the text "Move the Robber and steal a card". Two buttons: glossy green "Play" and glossy red "Cancel". Board dimmed.

PANEL 4 - "Play Year of Plenty": ribbon dialog "Year of Plenty" with the line "Take 2 resources from the bank". Five large selectable resource tiles in a row, each with glossy minus and plus steppers; Grain has 1 selected and Ore has 1 selected. Counter "2 of 2". Wool is dimmed with "Bank empty". A glossy green "Confirm" button.

PANEL 5 - "Play Monopoly": ribbon dialog "Monopoly" with the line "Choose a resource. Everyone gives you all of theirs." Five large selectable resource tiles in a row; the Grain tile is selected with a gold ring and tick. Glossy green "Confirm" and red "Cancel".

PANEL 6 - "Monopoly result": the dialog is closed. Grain cards fly from the Sam and Wren pills to my Grain token, which now reads 7 with a green "+5" badge. A ribbon toast "Took 5 Grain from 2 players".
```

## Image 7: Info and menus (5 panels, 2 columns x 3 rows)

```
IMAGE 7 - "Info and menus". A 2-column by 3-row grid on a tall canvas with 5 landscape panels (the last row has one panel, centred), captions "1. Opponent details", "2. Scoreboard", "3. Hex info", "4. Menu", "5. Longest Road".

PANEL 1 - "Opponent details": I tapped Sam's pill. A compact ribbon card expands from the pill (top-right) titled "Sam" with his red triangle medallion: victory points 7, resource cards "5" (card-back icon), development cards "1", knights played "2", longest road "6" with a "Longest Road" badge, and pieces left as three small counters: Roads 9, Settlements 2, Cities 3. A row "Played cards": a small Knight icon with "x2". A glossy gold "Trade with Sam" button. Never show card contents.

PANEL 2 - "Scoreboard": a large ribbon dialog "Scoreboard". Left: a victory-point table, one row per player (me, Sam, Idris, Wren) with medallions and a breakdown of settlements, cities, awards and public cards, ending in a total; my row has a small padlock line "includes 1 hidden point". Right: a small dice histogram bar chart for rolls 2 to 12 with the 6, 7 and 8 bars tallest. Below: bank counts per resource as five tiny icon counters, "14 in deck", and my pieces left (Roads 11, Settlements 3, Cities 4). Close button.

PANEL 3 - "Hex info": I long-pressed a Grain hex with token 8. A small popover with a pointer anchored to that hex shows a Grain icon and "Grain", a large "8" token, "5 in 36 rolls (14%)", and a short list of adjacent pieces: "Sam's settlement", "My road". The rest of the board is slightly dimmed.

PANEL 4 - "Menu": I tapped the menu tile. A ribbon dialog "Menu" at left-centre with five large glossy full-width buttons: "Resume" (gold), "Rules", "Settings", "Save and quit", "Diagnostics" (smaller, grey). Close button. Board dimmed.

PANEL 5 - "Longest Road": I just completed a road of 5. A celebratory ribbon banner across the top-centre of the board: a glossy gold medal icon, the title "Longest Road" and "+2 points". Subtle gold sparkles, no neon. Sam's pill shows his previous "Longest Road" badge fading.
```

## Image 8: Special screens (4 panels, 2x2)

```
IMAGE 8 - "Special screens". A 2x2 grid of 4 landscape panels, captions "1. Waiting for a player", "2. Pass the device", "3. Game won", "4. Game summary".

PANEL 1 - "Waiting for a player": the connection to Wren dropped. The board is dimmed. A centred ribbon card "Game paused" with "Waiting for Wren" and a small spinner; Wren's pill shows a grey connection dot. Two buttons: glossy gold "Wait" and a smaller grey "Menu".

PANEL 2 - "Pass the device": hot-seat mode, one shared phone. A full-screen cover hides everything: the sea background, a large ribbon "Pass the device to Sam", Sam's red triangle medallion, and a glossy gold "I'm Sam" button. No board, no resource tokens, no hands.

PANEL 3 - "Game won": the board is dimmed. A large celebratory ribbon dialog "Mara wins!" with a glossy gold trophy, my purple circle medallion, and final victory points in a row of medallion pills: Mara 10, Sam 8, Wren 6, Idris 5. A small line "Hidden point revealed". Two buttons: gold "See summary" and grey "Home". Subtle gold sparkles, no neon.

PANEL 4 - "Game summary": a full-screen summary with ribbon title "Game summary". Left: a final standings list with medallions and victory-point breakdown. Centre: a dice histogram (rolls 2 to 12). Right: a vertical timeline of 4 short items ("Sam took Longest Road", "Mara rolled 8", and similar). Bottom: glossy gold "Play again" and grey "Home" buttons.
```

---

## Fix-up prompts

**The text is too small to read**

```
Redo panels 1, 2 and 3 only, as three larger landscape panels stacked vertically, same content and style, much larger and fully legible.
```

**The style drifted from the baseline**

```
Redo this image keeping the exact visual style, button shapes, ribbon dialogs, resource tokens and board from the two reference images. Change only what each panel needs.
```

**A dialog covers things it should not**

```
Move or shrink the dialog in panel N so it does not cover the resource tokens on the left, the dice at top-centre, or the bottom-right buttons.
```

**The text is garbled**

```
Regenerate with fewer, larger labels. Use only the labels given in the panel descriptions and nothing else.
```

**The board changed between panels**

```
The board must be identical in every panel and identical to the reference images: same layout, number tokens, harbours and pieces. Redo the image with the original board in all panels.
```

**Player identity is wrong**

```
Keep player identity consistent: Mara purple circle, Sam red triangle, Idris blue hexagon, Wren green diamond, in every panel including dialogs. Use medallions, not face portraits.
```

## Related Documents

[ui-mockup-prompts](ui-mockup-prompts.md) · [visual-direction](visual-direction.md) · [layout-and-navigation](layout-and-navigation.md) · [game-board-and-player-info](../06-application-features/game-board-and-player-info.md) · [trading-interface](../06-application-features/trading-interface.md) · [building-and-robber-interface](../06-application-features/building-and-robber-interface.md) · [development-card-interface](../06-application-features/development-card-interface.md)
