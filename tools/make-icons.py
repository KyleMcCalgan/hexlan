"""Writes every app icon in public/ from assets-src/icon/icon-master.png (D-076).

Run with `npm run icons`. Needs Python 3 with Pillow; only for changing the icon, never for a build.
See docs/13-assets-and-branding/application-icons.md.
"""

from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
BACKGROUND = (0x12, 0x68, 0xB8)  # --color-ocean-600 in src/ui/theme/tokens.css

master = Image.open(ROOT / "assets-src" / "icon" / "icon-master.png").convert("RGBA")
mark = master.crop(master.getchannel("A").getbbox())


def icon(name: str, size: int, height: float, opaque: bool) -> None:
    """Centre the mark at `height` (a fraction of the canvas); opaque icons get a full blue square."""
    h = round(size * height)
    w = round(h * mark.width / mark.height)
    art = mark.resize((w, h), Image.Resampling.LANCZOS)
    if size <= 48:
        art = art.filter(ImageFilter.UnsharpMask(radius=0.6, percent=70, threshold=0))
    canvas = Image.new("RGBA", (size, size), (*BACKGROUND, 255) if opaque else (0, 0, 0, 0))
    canvas.alpha_composite(art, ((size - w) // 2, (size - h) // 2))
    if opaque:
        # iOS wants no alpha channel. A 256-colour palette keeps the painted texture small offline.
        canvas = canvas.convert("RGB").quantize(256, dither=Image.Dither.NONE)
    path = OUT / name
    canvas.save(path, optimize=True)
    print(f"wrote public/icons/{name} ({path.stat().st_size} bytes)")


icon("favicon-16.png", 16, 1, opaque=False)
icon("favicon-32.png", 32, 1, opaque=False)
icon("favicon-48.png", 48, 1, opaque=False)
icon("apple-touch-icon-180.png", 180, 0.88, opaque=True)
icon("icon-192.png", 192, 0.88, opaque=True)
icon("icon-512.png", 512, 0.88, opaque=True)
# Launchers may crop this one to a circle, so the mark stays inside the 66% safe zone.
icon("icon-maskable-512.png", 512, 0.66, opaque=True)
