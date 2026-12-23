# Terminology

> **Maturity:** Planning baseline v0.1 · **Area:** Overview · **Phases:** all · **Last reviewed:** 2026-12-20

## Purpose

One shared vocabulary for humans and agents. Use these terms in code identifiers, docs and (where user-facing) the UI. User-facing names are the **standard names** (D-052, see [UI names](#ui-names)); the **internal ids** below are stable.

## Game terms

| Internal term | Meaning | Notes |
|---|---|---|
| Tile / hex | One terrain hexagon of the board. | Axial coordinates `(q, r)`. |
| Vertex | A corner where up to three hexes meet; a settlement or city sits here. | 54 on the standard board. |
| Edge | A side between two vertices; a road sits here. | 72 on the standard board. |
| Coast | Edges and vertices bordering only one hex. | 30 edges, 30 vertices. |
| Harbour | A coastal trade site giving better bank rates. | 9: four 3:1, five 2:1. The host can change the rates. |
| Resource | One of `brick`, `lumber`, `wool`, `grain`, `ore`. | Internal ids; the UI shows Brick, Lumber, Wool, Grain, Ore. |
| Terrain | `hills`, `forest`, `pasture`, `fields`, `mountains`, `desert`. | Produce brick, lumber, wool, grain, ore, nothing. |
| Token | A number disc on a hex (2-12 except 7). | 18 tokens. |
| Settlement, city | 1 and 2 victory points; city doubles production. | 5 and 4 pieces per player. |
| Road | Edge piece. | 15 per player. |
| Robber | Blocks production on its hex; moved on a 7 or a knight. | |
| Development card | `knight`, `roadBuilding`, `yearOfPlenty`, `monopoly`, `victoryPoint`. | 25-card deck. |
| Bank | The shared supply of resource cards (19 each) and the development deck. | |
| Longest Road, Largest Army | 2-point awards. | |
| Hand | A seat's private resource and development cards. | |
| Turn, phase | One seat's turn; `TurnPhase` is the engine's state-machine step. | |

## UI names

The UI uses the standard names for game things (decision D-052). All of them are catalogue strings in `src/i18n`, never hard-coded.

| Internal id | UI name |
|---|---|
| `brick`, `lumber`, `wool`, `grain`, `ore` | Brick, Lumber, Wool, Grain, Ore |
| `hills`, `forest`, `pasture`, `fields`, `mountains`, `desert` | Hills, Forest, Pasture, Fields, Mountains, Desert |
| settlement, city, road | Settlement, City, Road |
| robber | Robber |
| `knight`, `victoryPoint`, `roadBuilding`, `yearOfPlenty`, `monopoly` | Knight, Victory Point, Road Building, Year of Plenty, Monopoly |
| Longest Road, Largest Army | Longest Road, Largest Army |

Still off limits: the reference game's name, art, icons, card art, rulebook text and any sound-alike product name ([legal-and-ip](legal-and-ip.md)).

## System terms

| Term | Meaning |
|---|---|
| Engine | Pure TypeScript rules module. |
| Action | A request from a seat to the engine (`BUILD_ROAD`...). |
| Event | A fact the engine emits after an accepted action (`DICE_ROLLED`...). |
| State | Full authoritative state, host-only (includes secrets). |
| View / projection | The per-seat filtered state sent to a client. |
| Session | A running game instance. `GameSession` is the UI-facing interface. |
| Host | Device running `HostSession` and the engine. |
| Client | Device running `ClientSession`. |
| Seat | A player slot, identified by `seatId` and secured by a `seatToken`. |
| Hotspot owner | Device providing the Wi-Fi network. |
| Pairing | Establishing a data channel between host and one client. |
| Pairing mode | The state during which the camera is on to scan and to enable raw ICE candidates. |
| Offer / answer | WebRTC session descriptions; here encoded in QR codes. |
| Non-trickle ICE | All candidates gathered before the description is sent. |
| mDNS candidate | An ICE candidate whose IP is replaced by a `.local` name. |
| Compact codec | Our binary format for QR payloads ([qr-payload-codec](../04-networking/qr-payload-codec.md)). |
| Rejoin | Reconnecting a client to its existing seat through a fresh pairing. |
| Projection hash | Hash of a view, used to detect desync in tests. |
| Rules version | Integer identifying engine rule semantics; stored in saves. |
| Protocol version | Integer identifying the wire format. |
| Gate | A go/no-go review at the end of a phase. |
| Walking skeleton | The thinnest end-to-end build that exercises PWA, APK and CI. |
| Reference game | The commercial game this product is inspired by. It is **not named in product, UI or assets**. |

## Related Documents

[overview](overview.md) · [rules-reference](../03-game-engine/rules-reference.md)
