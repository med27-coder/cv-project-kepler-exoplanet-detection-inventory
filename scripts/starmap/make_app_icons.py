"""The installable app's icons (web/icons/), drawn from the site's own pixel favicon (index.html's 16 x 16 star).

    .venv\\Scripts\\python scripts\\starmap\\make_app_icons.py

The same pixels, scaled up without smoothing: 192 and 512 for Android's home screen (the manifest), 180 for the
iPhone's (apple-touch-icon), and a "maskable" 512 with a wider dark margin, so Android's round or squircle crop never
cuts the star.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'web' / 'icons'
BG = '#070b1a'
# The favicon's rectangles (x, y, w, h, colour) on its 16 x 16 grid, as index.html draws them.
FAVICON = [(6, 5, 4, 6, '#ffd34d'), (5, 6, 6, 4, '#ffd34d'), (1, 7, 3, 1, '#3a4888'), (12, 8, 3, 1, '#3a4888'),
           (12, 4, 2, 2, '#4fd17a'), (2, 11, 1, 1, '#ffa64d')]


def icon(size: int, margin: int = 0) -> Image.Image:
    """The 16 x 16 star at `size`, inside `margin` grid cells of dark sky on every side."""
    cells = 16 + 2 * margin
    px = size // cells
    img = Image.new('RGB', (size, size), BG)
    draw = ImageDraw.Draw(img)
    off = (size - px * 16) // 2
    for x, y, w, h, colour in FAVICON:
        draw.rectangle([off + x * px, off + y * px, off + (x + w) * px - 1, off + (y + h) * px - 1], fill=colour)
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, margin in (('icon-192.png', 192, 0), ('icon-512.png', 512, 0), ('apple-touch-icon.png', 180, 1),
                               ('icon-maskable-512.png', 512, 4)):
        icon(size, margin).save(OUT / name, optimize=True)
        print(f'web/icons/{name}')


if __name__ == '__main__':
    main()
