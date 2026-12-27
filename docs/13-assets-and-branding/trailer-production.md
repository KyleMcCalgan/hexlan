# Trailer Production

> **Maturity:** First full cut made, paused · **Area:** Assets · **Phases:** 6 · **Last reviewed:** 2026-12-24

## Purpose

How the feature trailer for the first beta can be made: the tools that were compared, what was measured, what the trailer may claim, and what must be settled before it is published. The first full cut exists (see [What was made](#what-was-made)); it waits for the owner's approval and is not published.

## What is wanted

About 60 seconds, fast and bold, with music, sound effects and motion graphics, built on **real footage of the app**: connecting, playing, drawing a map. The story starts from having no signal.

## Recommendation

**HyperFrames for the film, our own capture script for the footage, and a licensed track chosen by the owner by ear.** An agent skill supplies method and code; none of the ones compared can record this game on its own, because a real game needs two connected players.

## Options compared

Facts were read from the projects' own pages on 2026-12-24, except where the table says otherwise.

| Option | For | Against | Verdict |
|---|---|---|---|
| **HyperFrames** skills (HTML and GSAP, rendered frame by frame) | Apache-2.0. Already installed; its required checks pass on the owner's PC. Takes real video clips, has beat detection, a mix, a visual editor and automatic checks. Uses the same web technology as the app, so our fonts, colours and SVG art can be used directly | Younger than Remotion. Breaks quietly when its timing rules are ignored. Music search needs a HeyGen account | **Use** |
| **Remotion** with its official skills (React) | Most mature, large community, good with real footage | Source-available, not open source: free for individuals and companies of up to 3 people, paid above. The skills repository names no licence. Adds a second React project | Fallback |
| `brag` / `brag-slim` skills | Installed; made for launch videos | Built for 15 to 25 seconds, not 60 | Use only its CC0 sound effects |
| `video-shotcraft` (Remotion, Apache-2.0) | Very popular; 124 shot recipes, cut to music | Animates **screenshots**; real recordings are not described. Tested on macOS and Linux only | Look at for ideas |
| `launch-video-kit` (Remotion, MIT) | The only one built around real recordings, 40 to 50 seconds | One commit, 18 stars. Records one browser tab; wants a paid image service | No |
| `product-launch-motion` (MIT) | Polished motion | Redraws the interface instead of showing it | No |
| AI video generators | Quick live-action mood shots | Short clips (roughly 8 to 30 seconds by vendor figures, which disagree). They would invent the app's screens, which fails "real gameplay" | Not for the app; not needed elsewhere |
| A person in a video editor (DaVinci Resolve, CapCut) | Best control by eye and ear | Manual work; no repeatable build when the app changes | Good for a last polish |

## Measured on the owner's PC

RTX 2060 (6 GB), Ryzen 7 8700F, 16 GB of memory. A throwaway script opened two browser pages, paired them over WebRTC and started a real game.

| Question | Result |
|---|---|
| Does the 3D board use the graphics card when no window is shown? | Yes; about 165 frames per second at 390 x 844 with 3x pixels |
| Playwright's own video recording | 1170 x 2532 but only 25 frames per second and about 2 Mbit/s: **not good enough** for a trailer |
| Stepping the app's clock by 1/60 s and taking a picture each time | Works: 48 of 48 frames were different while a house was placed, at 0.34 s per frame as PNG. Saved as JPEG it is 0.06 to 0.09 s per frame, so a 5-second shot at 60 frames per second takes under 30 seconds |
| Several shots at once | Crashed when tried. **One 3D capture at a time** |
| A long game with the stepped clock at 2x pixels | The page crashed after about 17 and 22 turns. Cause not known; at 1x pixels 26 turns ran without a crash. Capture in short sessions, from a saved game |
| HyperFrames render, 1920 x 1080 at 60 frames per second | 5.6 seconds of film with 8 clips, turning phones and motion blur: 22 seconds at delivery quality |

Stepping needs both clocks: Playwright's `page.clock` drives the 3D board, the dice and the timers, and every running CSS animation is paused and moved on by hand (`document.getAnimations()`), because the page clock does not reach those.

A stand-in camera that the app's own scanner reads already exists in `tests/e2e/lobby.spec.ts`.

**The 5-second proof (stage 0) is made** (2026-12-24): camera lean, dice, house, city, map editor, colour picker and home screen were all captured by stepping. A flat shape drawn over the real island from straight above lines up to within 2 pixels. All of it is a desktop browser, so it says nothing about phones.

**HyperFrames could not download its own browser here.** Set `HYPERFRAMES_BROWSER_PATH` to the headless shell that Playwright has already installed.

**Not tested yet:** stepped capture of the scanner, and a close shot of a city landing.

## Limits to plan for

- **Nobody hears the mix.** An agent can measure loudness and where hits land, not whether the music is good. The owner chooses the track and approves the sound.
- **A phone in a hand has to be filmed.** The capture shows the app, not two people. Filming is optional for the look, but see the claims below.
- **Upright footage in a wide film** fills about a quarter of the width. Use the game sideways for full-screen shots, and two or three upright phones side by side.
- **Text on a phone screen is small.** Every shot needs a push towards the one thing that matters.
- **Pairing codes are readable.** A code on screen holds the local network addresses of the computer it was captured on ([qr-payload-codec](../04-networking/qr-payload-codec.md)). Film only expired codes from a throwaway network, and check them before publishing.
- **Usage data.** The HyperFrames command line sends anonymous usage data unless it is switched off (`HYPERFRAMES_NO_TELEMETRY=1`).
- **Large files.** Clips, music and renders stay out of git (the repository is public and its history is permanent); the finished film goes to a release or a video site.

## Music and sound effects

| Source | Licence | Note |
|---|---|---|
| The app's own sounds (`public/sounds`) | Ours | First choice: they are what the player hears |
| Kenney effects bundled with `brag` | CC0 | Cards, chips, impacts |
| Music bundled with `brag` (Sascha Ende) | CC BY 4.0, credit needed | Light business music; fits poorly |
| HeyGen catalogue through HyperFrames | Account needed; terms to be read before use | Large choice |
| Local MusicGen | [Model weights](https://huggingface.co/facebook/musicgen-small) are CC BY-NC 4.0 (non-commercial) | Do not use, see the [asset rules](asset-inventory-and-guidelines.md#rules) |
| A track the owner brings | Must allow use in a published video with edits | **Recommended.** Record the licence and link |

## What the trailer may say

| Claim | Allowed wording | Not allowed |
|---|---|---|
| Offline | "No internet needed to play" | "Works with nothing": the phones need a shared Wi-Fi or a hotspot, and the app must have been opened online once |
| Connecting | "Scan. Scan back. Play." | One scan; "instant"; any number of seconds |
| Players | 2 to 4, in the same room | Online play, playing against the computer |
| Platforms | "Plays in the browser on iPhone and Android", once seen on both | App Store, Google Play, an Android app |
| Maps | Draw the shape of an island, 10 to 60 tiles; every game deals new terrain | Sharing maps by link; ships |
| Replays | Watch finished games with all cards open | Exporting a replay |
| Privacy | No account, no server | |

Also: every app screen is real footage; a montage that skips time is fine, an invented screen is not. Never name, quote or imitate the reference game or compare with it ([legal-and-ip](../01-project-overview/legal-and-ip.md)). Do not feature the Monopoly card: the name is another company's trademark.

## Before it is published

1. **The name.** "Hexlan" is a codename without a trademark search, and the working default of [Q-23](../12-project-management/open-questions.md) is not to promote the address beyond the owner's circle. A public trailer is such promotion.
2. **Connecting on real phones.** No device result is recorded ([platform-compatibility](../04-networking/platform-compatibility.md)). At least the pairing shown in the film must have been done on real phones without internet.
3. **The version.** `package.json` still says 0.0.0; the film should not say "Beta 1.0" before the app does.

## Production plan

The owner chose storyboard B (features first, real gameplay) and gave the go-ahead on 2026-12-24. The storyboards are working papers and are not in git.

| Stage | Who | Work | Ends with |
|---|---|---|---|
| 0. Proof | One agent, alone | The capture tool (stepped clock, chosen game seed, prepared games, stand-in camera), the riskiest shot, and one 5-second piece from capture to finished MP4 | The owner sees the piece. **Stop if it does not look good** |
| 1. Making, in parallel | Capture A: connecting and lobby. Capture B: gameplay. Capture C: maps and replay. Graphics: opening, transitions, end card. Sound: cue sheet, effects, mix | Each works in its own folder against the storyboard's shot numbers and clip lengths. Graphics uses placeholders until the clips arrive. **One 3D capture runs at a time** (more crashed), so the capture agents take turns on the graphics card | Every clip and scene checked by its maker |
| 2. Edit | One agent only | Puts it together on the beat, fixes cuts and levels | A rough cut |
| 3. Review | One new agent that has not seen the storyboard | Says what it understood; checks each claim, reads every pairing code, measures loudness and timing | A list of faults, then fixes |
| 4. Finish | The edit agent | Final render, the 30-second version, licence list and credits | The owner approves the film with sound on |

**Music: "Cat Walk" by Arulo**, chosen by the owner on 2026-12-24, slowed from 129 to 128 BPM and cut to 60 seconds. [Mixkit Stock Music Free License](https://mixkit.co/license/#musicFree): allowed in YouTube videos, social media and online ads, no fee; **not in video games**, television, radio or on disc. So the track may be in the film but never in the app.

The music track must be chosen before stage 1, because every cut is counted from its beat. The film project, clips and renders live outside this repository.

## What was made

Stages 0 to 2 are done. The film is 128 beats at 128 BPM, exactly 60 seconds, with 43 recorded clips in ten scenes. All app screens are real footage; a full-quality render takes about 5 minutes.

What the footage does and does not show:

- The games were planned with the app's own engine, so the dice were known beforehand, and then played through the real controls. The last three of the ten games on the leaderboard were steered to give a close score.
- Pairing used the app's real scanner with a simulated camera on a PC. **It proves nothing about real phones.**
- The two pairing codes were read back from the film: each holds one random `.local` name, a port and one-time keys of a closed connection, and no real network address.
- Some shots hide the on-screen controls, and some use the "Fixed hand" option.

Lessons for a next film: record with a stepped clock, one 3D capture at a time; never let the music stop, because a silence sounds like a fault; start the footage from the standard island and keep a drawn map for its own moment.

Measured on the finished file: 60.000 seconds, 3,600 frames, 1920 x 1080 at 60 frames per second, -13.9 LUFS, true peak -1.2 dBFS, no black frames.

### Status and next steps

**Paused by the owner on 2026-12-24.** The first full cut is delivered and has not been approved yet. Do not continue without the owner's word. Then, in this order:

1. The owner's notes on the first cut, and the changes from them.
2. Stage 3: the review by somebody who has not seen the storyboard.
3. The owner's approval with the sound on; then the 30-second version, and an upright version if wanted.
4. Everything under [Before it is published](#before-it-is-published).

Known small fault: the words "Same Wi-Fi or hotspot" stand for 1.44 seconds, a little under the 1.5 we aim for.

### Where the files are

None of this is in git; it exists only on the owner's PC. **On 2026-12-27 none of it could be found there:** both folders below were gone, and nothing by those names was in the Recycle Bin, Desktop, Documents, Downloads or Videos. Unless the owner has a copy, a new film starts from this page.

| What | Where |
|---|---|
| The finished film, stills, the approved storyboard (`storyboard-b.md`) and the music | `previews/2026-12-24-trailer/`; the film is `hexlan-trailer-v1.mp4` |
| The film project | the folder `hexlan-trailer` next to this repository: `film/` (scenes, sound list, mix), `capture/` (recording tool), `clips/` |
| Final picture and final mix, apart | `hexlan-trailer/scratch/E/keep/` |
| Prepared games for recording a shot again | `hexlan-trailer/scratch/B/` |

The two `scratch` folders are kept until the film is approved.

## Technical target

1920 x 1080 at 60 frames per second, H.264 and AAC in MP4, 48 kHz sound, about -14 LUFS with true peak at or under -1 dBTP. YouTube recommends 12 Mbit/s for this size. An upright version for phones is a second edit, not a crop.

## Sources

[HyperFrames](https://github.com/heygen-com/hyperframes) · [HyperFrames and Remotion compared, by HyperFrames](https://hyperframes.heygen.com/guides/hyperframes-vs-remotion) · [Remotion licence prices](https://www.remotion.dev/docs/license/pricing.md) · [Remotion skills](https://www.remotion.dev/docs/ai/skills) · [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) · [launch-video-kit](https://github.com/Fardeen26/launch-video-kit) · [product-launch-motion](https://github.com/AbubakrChan/product-launch-motion) · [YouTube upload settings](https://support.google.com/youtube/answer/1722171)

## Related Documents

[video-channel](video-channel.md) · [brand-direction](brand-direction.md) · [licensing-and-attribution](licensing-and-attribution.md) · [asset-inventory-and-guidelines](asset-inventory-and-guidelines.md) · [replays](../06-application-features/replays.md) · [map-editor](../06-application-features/map-editor.md) · [qr-connection-flow](../04-networking/qr-connection-flow.md)
