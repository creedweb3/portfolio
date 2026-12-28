"""Build the site's static assets: subset web fonts, resized images and the 1200x630 share image.

Run with a Python that has fonttools, brotli and Pillow:
    python tools/build_assets.py
Source files live outside the repo (system fonts, the CV folder, sibling projects).
"""
import re
from pathlib import Path

from fontTools import subset
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT_FONTS = ROOT / "assets" / "fonts"
OUT_IMG = ROOT / "assets" / "img"
NOTO = Path("/usr/share/fonts/noto")
PROJECTS = Path.home() / "Documents" / "Personal Projects"
PHOTO = Path.home() / "MEGA" / "CV" / "Deep" / "LinkedIn Profile Photo.jpg"

BG = (13, 13, 13)
GRID = (26, 26, 26)
RED = (255, 59, 78)
WHITE = (242, 242, 242)
GREY = (154, 154, 154)

FONTS = {
    "NotoSans-Regular": "noto-sans-400",
    "NotoSans-Medium": "noto-sans-500",
    "NotoSans-Bold": "noto-sans-700",
    "NotoSans-Black": "noto-sans-900",
    "NotoSansMono-Medium": "noto-sans-mono-500",
}
# Basic Latin, Latin-1, general punctuation, arrows, a few symbols used on the page.
UNICODES = "U+0020-007E,U+00A0-00FF,U+2010-2027,U+2030-203A,U+2190-2199,U+2197,U+2605,U+2713,U+00D7,U+2192,U+2039,U+203A"


def build_fonts():
    OUT_FONTS.mkdir(parents=True, exist_ok=True)
    for src, name in FONTS.items():
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["kern", "liga", "calt", "tnum"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        font = subset.load_font(str(NOTO / f"{src}.ttf"), opts)
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=subset.parse_unicodes(UNICODES))
        sub.subset(font)
        subset.save_font(font, str(OUT_FONTS / f"{name}.woff2"), opts)


def webp(img, path, quality=80):
    img.save(path, "WEBP", quality=quality, method=6)


def build_images():
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    photo = ImageOps.exif_transpose(Image.open(PHOTO)).convert("RGB")
    for size in (320, 640):
        webp(photo.resize((size, size), Image.LANCZOS), OUT_IMG / f"deep-{size}.webp", 82)

    a4n = PROJECTS / "Anime4Nerd" / "site" / "assets"
    for name in ("frame-before", "frame-after"):
        webp(Image.open(a4n / f"{name}.webp").convert("RGB"), OUT_IMG / f"a4n-{name}.webp", 82)

    cart = Image.open(PROJECTS / "The Cart Room" / "static-demo" / "site" / "_a" / "og.png").convert("RGB")
    for w in (600, 1200):
        webp(cart.resize((w, round(cart.height * w / cart.width)), Image.LANCZOS), OUT_IMG / f"cartroom-{w}.webp", 80)


def build_sprite():
    """SVG sprite of stack logos (Simple Icons, CC0) taken from the GitHub profile repo."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("icons", PROJECTS / "creedweb3" / "icons.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    parts = ['<svg xmlns="http://www.w3.org/2000/svg">']
    for name, path in mod.ICONS.items():
        sid = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
        parts.append(f'<symbol id="{sid}" viewBox="0 0 24 24"><path d="{path}"/></symbol>')
    # Own line icons for skills that have no brand logo.
    line = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
    extra = {
        "responsive": '<rect x="2" y="4" width="14" height="10" rx="1"/><path d="M6 18h6M9 14v4"/><rect x="17" y="9" width="5" height="11" rx="1"/>',
        "database": '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
        "puzzle": '<path d="M10 4.5a2 2 0 1 1 4 0V6h4v4h-1.5a2 2 0 1 0 0 4H18v4h-4v-1.5a2 2 0 1 0-4 0V18H6v-4h1.5a2 2 0 1 0 0-4H6V6h4z"/>',
        "devtools": '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 8h20M9.5 11.5 7 14l2.5 2.5M14.5 11.5 17 14l-2.5 2.5"/>',
        "bundler": '<circle cx="12" cy="12" r="10"/><path d="m7.5 8 4 4-4 4M12.5 8l4 4-4 4"/>',
        "lambda": '<path d="M6 4h3l9 16M12 10.5 6 20"/>',
    }
    for sid, body in extra.items():
        parts.append(f'<symbol id="{sid}" viewBox="0 0 24 24"><g {line}>{body}</g></symbol>')
    parts.append("</svg>")
    (ROOT / "assets" / "icons.svg").write_text("".join(parts))
    return sorted(re.sub(r"[^a-z0-9]+", "-", n.lower()).strip("-") for n in mod.ICONS)


def font(name, size):
    return ImageFont.truetype(str(NOTO / f"{name}.ttf"), size)


def grid(draw, w, h, step=40):
    for x in range(0, w, step):
        draw.line([(x, 0), (x, h)], fill=GRID, width=1)
    for y in range(0, h, step):
        draw.line([(0, y), (w, y)], fill=GRID, width=1)


def build_og():
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(img)
    grid(d, w, h)

    # Photo, right side, square with a thin red frame.
    ph = ImageOps.exif_transpose(Image.open(PHOTO)).convert("RGB").resize((300, 300), Image.LANCZOS)
    px, py = w - 80 - 300, 150
    d.rectangle([px - 10, py - 10, px + 310, py + 310], outline=RED, width=2)
    img.paste(ph, (px, py))

    x = 80
    d.rectangle([x, 92, x + 30, 122], fill=RED)
    d.text((x - 4, 140), "Deep Patel.", font=font("NotoSans-Black", 104), fill=WHITE)
    d.text((x, 290), "Junior Web Developer, London", font=font("NotoSans-Medium", 38), fill=WHITE)
    d.text((x, 350), "TypeScript · WebGL · Shopify · React", font=font("NotoSans-Regular", 28), fill=GREY)
    d.text((x, 392), "BSc Computer Science · Full right to work in the UK", font=font("NotoSans-Regular", 28), fill=GREY)
    d.text((x, 470), "Built Anime4Nerd: 1,000+ users, rated 4.9/5", font=font("NotoSans-Medium", 28), fill=RED)

    img.save(ROOT / "og.png", optimize=True)


def build_icons():
    # Apple touch icon and PNG favicon: red square mark on dark.
    for size, name in ((180, "apple-touch-icon.png"), (32, "favicon-32.png")):
        img = Image.new("RGB", (size, size), BG)
        d = ImageDraw.Draw(img)
        pad = round(size * 0.3)
        d.rectangle([pad, pad, size - pad, size - pad], fill=RED)
        img.save(ROOT / name, optimize=True)


if __name__ == "__main__":
    build_fonts()
    build_images()
    build_og()
    build_icons()
    print("icons:", ", ".join(build_sprite()))
    print("assets built")
