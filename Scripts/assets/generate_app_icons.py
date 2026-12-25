#!/usr/bin/env python3
"""
generate_app_icons.py — Reusable ABDSynths standalone/WebUI icon generator.
Generates multi-size .ico, Apple .icns, Win32 .rc, and PNG icons (32, 192, 256, 512).
"""
import argparse
import io
import os
import struct
from PIL import Image

ICO_SIZES = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
ICNS_CHUNKS = [(b"ic07", 128), (b"ic08", 256), (b"ic09", 512), (b"ic10", 1024)]
PNG_SIZES = [32, 192, 256, 512]


def to_square_rgba(img: Image.Image, trim: bool = False) -> Image.Image:
    rgba = img.convert("RGBA")
    if trim:
        r, g, b, a = rgba.split()
        a_clean = a.point(lambda v: v if v > 12 else 0)
        rgba = Image.merge("RGBA", (r, g, b, a_clean))
        bbox = a_clean.point(lambda v: 255 if v > 12 else 0).getbbox()
        if bbox:
            rgba = rgba.crop(bbox)
            bw, bh = rgba.size
            side = max(1, int(round(max(bw, bh) / 0.92)))
            canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
            canvas.paste(rgba, ((side - bw) // 2, (side - bh) // 2))
            return canvas
    w, h = rgba.size
    if w == h:
        return rgba
    side = max(w, h)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(rgba, ((side - w) // 2, (side - h) // 2))
    return canvas


def write_icns(square: Image.Image, out_path: str) -> None:
    chunks = []
    for tag, size in ICNS_CHUNKS:
        resized = square.resize((size, size), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        resized.save(buf, format="PNG", optimize=True)
        data = buf.getvalue()
        chunks.append(tag + struct.pack(">I", 8 + len(data)) + data)
    body = b"".join(chunks)
    with open(out_path, "wb") as f:
        f.write(b"icns" + struct.pack(">I", 8 + len(body)) + body)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate .ico, .icns, .rc, and PNG icons.")
    parser.add_argument("--input", required=True, help="Source image path (PNG/WebP/JPG)")
    parser.add_argument("--name", required=True, help="Icon base slug (e.g. abdpro008)")
    parser.add_argument("--out-dir", required=True, help="Output directory")
    parser.add_argument("--trim", action="store_true", help="Trim transparent margin and center with 4%% padding")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    with Image.open(args.input) as raw:
        square = to_square_rgba(raw, trim=args.trim)

    ico_path = os.path.join(args.out_dir, f"{args.name}.ico")
    square.save(ico_path, format="ICO", sizes=ICO_SIZES)

    icns_path = os.path.join(args.out_dir, f"{args.name}.icns")
    write_icns(square, icns_path)

    rc_path = os.path.join(args.out_dir, f"{args.name}.rc")
    with open(rc_path, "w", encoding="utf-8") as f:
        f.write(f'IDI_ICON1 ICON "{args.name}.ico"\n')

    generated = [ico_path, icns_path, rc_path]
    for sz in PNG_SIZES:
        p = os.path.join(args.out_dir, f"{args.name}_{sz}.png")
        square.resize((sz, sz), Image.Resampling.LANCZOS).save(p, format="PNG", optimize=True)
        generated.append(p)

    for p in generated:
        print(f"OK {os.path.basename(p)}: {os.path.getsize(p)} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
