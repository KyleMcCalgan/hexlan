# Video Channel

> **Maturity:** Pictures made, channel not opened yet · **Area:** Assets · **Phases:** 6 · **Last reviewed:** 2026-12-27

## Purpose

What the YouTube channel for Hexlan needs, where each picture is, and what to do on the day the release film goes up. The owner opens the channel and uploads; how the film itself is made is in [trailer-production](trailer-production.md).

## Pictures

`npm run channel:pictures` makes all four from the game's own icon, font and 3D models. For a later film, give the words on the thumbnail: `node tools/make-channel-pictures.mjs "v1.1" "what is new"`. The islands carry no numbers on purpose ([brand-direction](brand-direction.md#brand-sheet-to-complete-when-q-01-is-decided)).

| Picture | File | Size | Note |
|---|---|---|---|
| Profile picture | `assets-src/channel/profile.png` | 800 x 800 | Shown as a circle; the icon stays clear of its edge |
| Banner | `assets-src/channel/banner.jpg` | 2560 x 1440 | Televisions show all of it, computers the strip in the middle, phones the middle of that strip. The name and the line under it are inside the part that every device shows (1546 x 423) |
| Thumbnail | `assets-src/channel/thumbnail.jpg` | 1280 x 720 | Nothing important at the bottom right, where YouTube puts the length |
| Picture in the README | `docs/images/readme/video.jpg` | 1280 x 720 | The thumbnail with a play button |

## Words

- **Channel name:** Hexlan
- **Channel description:** Hexlan is a trading and building game for 2 to 4 phones in the same room. Scan a code and play: no internet needed during the game, no accounts, no ads.
- **Title of the film:** Hexlan v1.0 release
- **Description of the film:** An island, a pair of dice, and everybody in the room. Hexlan is a trading and building game for 2 to 4 phones that talk straight to each other. Then the link to the game, and a line that all phones need the same Wi-Fi or a hotspot.

What a film may and may not claim is in [trailer-production](trailer-production.md#what-the-trailer-may-say).

## On the day

1. Upload the film with its thumbnail, title and description.
2. In `README.md`, find the comment that starts with `The film`. Put the id of the video in the place of `VIDEO_ID` and take the comment marks away.

## To settle first

1. **The name.** [Q-23](../12-project-management/open-questions.md) says not to promote the address beyond the owner's circle until the name has been checked. A public channel is such promotion.
2. **The version.** The app says 0.7.2. It should be 1.0 before a film called "v1.0 release" goes up.
3. **The film.** The first cut is out of date and could not be found on 2026-12-27 ([trailer-production](trailer-production.md#where-the-files-are)).

## Related Documents

[trailer-production](trailer-production.md) · [brand-direction](brand-direction.md) · [asset-inventory-and-guidelines](asset-inventory-and-guidelines.md)
