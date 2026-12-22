#!/usr/bin/env python3
"""Optimize the 4 registered vintage VU meter PNG layers into 512x512 RGBA WebP assets."""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image

LAYER_MAP = (
    ("fondo-000.png", "fondo.webp"),
    ("aguja-001.png", "aguja.webp"),
    ("cristal-002.png", "cristal.webp"),
    ("carcasa-003.png", "carcasa.webp"),
)


def main() -> int:
    default_out = Path(__file__).resolve().parents[2] / "Assets" / "assets" / "vumeter"
    parser = argparse.ArgumentParser(description="Resize & convert VU meter PNG layers to WebP.")
    parser.add_argument("--input-dir", required=True, help="Source PNG folder containing fondo-000.png, aguja-001.png, cristal-002.png, carcasa-003.png")
    parser.add_argument("--out-dir", default=str(default_out), help="Destination WebP folder")
    parser.add_argument("--size", type=int, default=512, help="Square output dimension in px (default: 512)")
    parser.add_argument("--quality", type=int, default=88, help="WebP quality 0..100 (default: 88)")
    args = parser.parse_args()

    src_dir = Path(args.input_dir).expanduser().resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    total_bytes = 0
    for src_name, dst_name in LAYER_MAP:
        src_path = src_dir / src_name
        if not src_path.is_file():
            raise FileNotFoundError(f"Missing VU layer: {src_path}")
        # Preserve exact 1:1 square registration (never trim alpha!)
        img = Image.open(src_path).convert("RGBA")
        if img.size != (args.size, args.size):
            img = img.resize((args.size, args.size), Image.Resampling.LANCZOS)
        dst_path = out_dir / dst_name
        img.save(dst_path, format="WEBP", quality=args.quality, method=6)
        sz = dst_path.stat().st_size
        total_bytes += sz
        print(f"OK {dst_name}: {img.size[0]}x{img.size[1]} ({sz} B)")

    print(f"Total: {total_bytes} B ({total_bytes / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
