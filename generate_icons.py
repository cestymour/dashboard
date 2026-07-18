"""Génère les icônes PWA du Dashboard : un motif de mosaïque 2x2 qui reprend
le langage visuel des couleurs de catégories utilisées dans l'app (voir accentForCategory
dans app.js). Rendu en haute résolution puis downscale pour un anti-aliasing propre.
"""
from PIL import Image, ImageDraw

BG_DARK = (11, 13, 18, 255)       # #0B0D12
SQUARES = [
    (242, 169, 59, 255),   # amber
    (43, 179, 163, 255),   # teal
    (139, 124, 246, 255),  # violet
    (239, 100, 97, 255),   # rose
]

SS = 4  # supersampling factor


def rounded_mask(size, radius):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return mask


def draw_mosaic(canvas_size, square_area, square_radius, gap):
    """Draw the 2x2 colored mosaic centered in a canvas_size x canvas_size image,
    occupying a square_area x square_area region, at 'gap' px between squares."""
    img = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    offset = (canvas_size - square_area) // 2
    cell = (square_area - gap) // 2
    positions = [
        (offset, offset),
        (offset + cell + gap, offset),
        (offset, offset + cell + gap),
        (offset + cell + gap, offset + cell + gap),
    ]
    for (x, y), color in zip(positions, SQUARES):
        draw.rounded_rectangle([x, y, x + cell, y + cell], radius=square_radius, fill=color)
    return img


def make_icon(size, maskable=False, out_path=None):
    hi = size * SS
    base = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))

    if maskable:
        # Full-bleed background, content kept within the ~80% safe zone, no rounding
        # (the OS applies its own mask shape).
        bg = Image.new("RGBA", (hi, hi), BG_DARK)
        base.paste(bg, (0, 0))
        square_area = int(hi * 0.5)
        gap = int(hi * 0.045)
        radius = int(hi * 0.045)
        mosaic = draw_mosaic(hi, square_area, radius, gap)
        base.alpha_composite(mosaic)
    else:
        radius = int(hi * 0.22)
        mask = rounded_mask(hi, radius)
        bg = Image.new("RGBA", (hi, hi), BG_DARK)
        base.paste(bg, (0, 0), mask)
        square_area = int(hi * 0.64)
        gap = int(hi * 0.06)
        sq_radius = int(hi * 0.06)
        mosaic = draw_mosaic(hi, square_area, sq_radius, gap)
        base.alpha_composite(mosaic)
        base.putalpha(Image.composite(base.split()[3], Image.new("L", (hi, hi), 0), mask))

    final = base.resize((size, size), Image.LANCZOS)
    final.save(out_path)
    print(f"wrote {out_path} ({size}x{size}, maskable={maskable})")


def make_favicon(size, out_path):
    hi = size * SS
    radius = int(hi * 0.22)
    mask = rounded_mask(hi, radius)
    base = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    bg = Image.new("RGBA", (hi, hi), BG_DARK)
    base.paste(bg, (0, 0), mask)
    square_area = int(hi * 0.64)
    gap = int(hi * 0.07)
    sq_radius = int(hi * 0.08)
    mosaic = draw_mosaic(hi, square_area, sq_radius, gap)
    base.alpha_composite(mosaic)
    final = base.resize((size, size), Image.LANCZOS)
    final.save(out_path)
    print(f"wrote {out_path} ({size}x{size})")


if __name__ == "__main__":
    make_icon(192, maskable=False, out_path="icons/icon-192.png")
    make_icon(512, maskable=False, out_path="icons/icon-512.png")
    make_icon(192, maskable=True, out_path="icons/icon-maskable-192.png")
    make_icon(512, maskable=True, out_path="icons/icon-maskable-512.png")
    make_icon(180, maskable=False, out_path="icons/apple-touch-icon.png")
    make_favicon(48, "icons/favicon.png")
