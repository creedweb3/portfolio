"""Cut Deep out of the profile photo and give him a white sticker outline.

Needs rembg (pip install rembg); its person model (u2net_human_seg, ~170 MB) downloads on first run.
Writes assets/img/deep-sticker-420.webp and deep-sticker-840.webp (transparent). The original photo is only read.

    python tools/make_sticker.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageOps
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
PHOTO = Path.home() / "MEGA" / "CV" / "Deep" / "LinkedIn Profile Photo.jpg"
OUT = ROOT / "assets" / "img"
OUTLINE = 16  # px of white around him, at 800 px


def grow(mask, r):
    return mask.filter(ImageFilter.GaussianBlur(r)).point(lambda v: 255 if v > 6 else 0).filter(ImageFilter.GaussianBlur(1.2))


def main():
    photo = ImageOps.exif_transpose(Image.open(PHOTO)).convert("RGB")
    cut = remove(photo, session=new_session("u2net_human_seg"), post_process_mask=True)
    hard = cut.split()[3].point(lambda v: 255 if v > 110 else 0).filter(ImageFilter.MedianFilter(5))
    cut.putalpha(ImageChops.multiply(cut.split()[3].point(lambda v: min(255, int(v * 1.3))), hard))

    pad = OUTLINE * 2
    canvas = Image.new("RGBA", (cut.width + 2 * pad, cut.height + pad), (0, 0, 0, 0))
    canvas.paste(cut, (pad, pad), cut)
    sticker = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    sticker.paste((255, 255, 255, 255), (0, 0), grow(canvas.split()[3], OUTLINE * 0.6))
    sticker.alpha_composite(canvas)
    sticker = sticker.crop(sticker.getbbox())

    for w in (420, 840):
        h = round(sticker.height * w / sticker.width)
        sticker.resize((w, h), Image.LANCZOS).save(OUT / f"deep-sticker-{w}.webp", "WEBP", quality=84, method=6)
        print(f"deep-sticker-{w}.webp {w}x{h}")


if __name__ == "__main__":
    main()
