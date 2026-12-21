"""Colours and material names for the Blender models.

Our own palette, not another game's resource colours (AGENTS.md rule 5, D-049). The terrain
base colours mirror src/board/palette.ts; keep the two in step when you change one.

Material NAMES are the contract with the renderer (src/board/): for example ``Seat_Colour`` is
replaced with the player colour at runtime and ``Token_Face`` gets the numeral texture.
Each entry: name -> (sRGB hex, roughness, extras).
"""

MATERIALS = {
    # -- shared structure ---------------------------------------------------------------
    "Soil": (0x8A6A52, 0.95, {}),
    "Wood": (0x8B6B4B, 0.85, {}),
    "Wood_Dark": (0x5B4633, 0.9, {}),
    "Rock": (0x8D8C99, 0.95, {}),
    # -- timber (teal-green forest) -------------------------------------------------------
    "Timber_Ground": (0x58A27C, 0.9, {}),
    "Timber_Edge": (0x2D6D58, 0.9, {}),
    "Timber_Leaf": (0x1D6A57, 0.85, {}),
    "Timber_Leaf_Light": (0x37987D, 0.85, {}),
    "Timber_Trunk": (0x7A5A42, 0.9, {}),
    # -- fleece (mint pasture, wool) --------------------------------------------------------
    "Fleece_Ground": (0xA6D88C, 0.9, {}),
    "Fleece_Edge": (0x76AE6A, 0.9, {}),
    "Fleece_Wool": (0xFBF6EA, 0.95, {}),
    "Fleece_Tuft": (0x7FB46C, 0.9, {}),
    # -- grain (amber fields) -----------------------------------------------------------------
    "Grain_Ground": (0xEBBA48, 0.9, {}),
    "Grain_Edge": (0xB9822A, 0.9, {}),
    "Grain_Row": (0xC2832A, 0.9, {}),
    "Grain_Ear": (0xFADF7C, 0.85, {}),
    "Grain_Straw": (0xF0C45A, 0.9, {}),
    # -- clay (terracotta strata) ---------------------------------------------------------------
    "Clay_Ground": (0xCF7A6E, 0.9, {}),
    "Clay_Edge": (0x9E4A45, 0.9, {}),
    "Clay_Strata_A": (0xB5523F, 0.9, {}),
    "Clay_Strata_B": (0xE9B396, 0.9, {}),
    "Clay_Strata_C": (0x8F3D36, 0.9, {}),
    # -- stone (slate-violet crystals) ---------------------------------------------------------
    "Stone_Ground": (0x8D96BD, 0.9, {}),
    "Stone_Edge": (0x5C6488, 0.9, {}),
    "Stone_Crystal": (0x6D74A6, 0.55, {}),
    "Stone_Crystal_Light": (0xB4BBE0, 0.5, {}),
    "Stone_Boulder": (0x59607F, 0.9, {}),
    # -- barren (dunes and a standing stone) -----------------------------------------------------
    "Barren_Ground": (0xDCC285, 0.95, {}),
    "Barren_Edge": (0xC9AC6A, 0.95, {}),
    "Barren_Dune": (0xE9D6A2, 0.95, {}),
    "Barren_Monolith": (0x80786D, 0.9, {}),
    "Barren_Monolith_Light": (0xB1A793, 0.9, {}),
    # -- number token ----------------------------------------------------------------------------
    "Token_Rim": (0xC9A24A, 0.4, {"metallic": 0.55}),
    "Token_Face": (0x17323F, 0.55, {}),
    # -- pieces (Seat_Colour is replaced per player at runtime) --------------------------------------
    "Seat_Colour": (0xE2502B, 0.6, {}),
    "Piece_Roof": (0x3A3A46, 0.7, {}),
    "Piece_Wall": (0xD9CDB4, 0.85, {}),
    # -- harbour ------------------------------------------------------------------------------------
    "Pier_Deck": (0xA27E58, 0.85, {}),
    "Pier_Post": (0x5B4633, 0.9, {}),
    "Lantern_Frame": (0x30343F, 0.6, {}),
    "Lantern_Glass": (0xFFD98A, 0.3, {"emissive": 1.4}),
    # -- island -----------------------------------------------------------------------------------------
    "Island_Grass": (0x6CB25E, 0.9, {}),
    "Island_Sand": (0xE8D3A0, 0.95, {}),
    "Island_Earth": (0x8D6C52, 0.95, {}),
    "Island_Rock_A": (0xA39580, 0.95, {}),
    "Island_Rock_B": (0x85829A, 0.95, {}),
    "Island_Rock_C": (0x6B6F86, 0.95, {}),
    "Island_Foam": (0xFFFFFF, 0.9, {"alpha": 0.55}),
    "Island_Pebble": (0xCFC7B4, 0.9, {}),
}

SEAT_COLOURS = (0x2F62D8, 0xE2502B, 0xD0409A, 0xF1EDE0)
