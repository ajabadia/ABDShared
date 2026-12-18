#!/usr/bin/env python3
"""Optimize and resize hardware/model images into WebP + thumbnail for ABDShared/Assets/models."""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image


def trim_alpha(img: Image.Image, threshold: int, pad: int) -> Image.Image:
    rgba = img.convert("RGBA")
    alpha = rgba.getchannel("A")
    mask = alpha.point(lambda a: 255 if a > threshold else 0)
    bbox = mask.getbbox()
    if not bbox:
        return rgba
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(rgba.width, bbox[2] + pad)
    y1 = min(rgba.height, bbox[3] + pad)
    return rgba.crop((x0, y0, x1, y1))


def resize_to_width(img: Image.Image, target_w: int) -> Image.Image:
    if target_w <= 0 or img.width == target_w:
        return img
    target_h = max(1, round(img.height * (target_w / img.width)))
    return img.resize((target_w, target_h), Image.Resampling.LANCZOS)


def main() -> int:
    default_models = Path(__file__).resolve().parents[2] / "Assets" / "models"
    parser = argparse.ArgumentParser(description="Optimize model image to WebP + thumbnail.")
    parser.add_argument("--input", required=True, help="Input image path (PNG/JPG/WebP)")
    parser.add_argument("--slug", default="", help="Output slug (defaults to input file stem)")
    parser.add_argument("--models-dir", default=str(default_models), help="Target models directory")
    parser.add_argument("--width", type=int, default=512, help="Main WebP width in px (default: 512)")
    parser.add_argument("--thumb-width", type=int, default=256, help="Thumb WebP width in px (default: 256)")
    parser.add_argument("--quality", type=int, default=86, help="WebP quality 0..100 (default: 86)")
    parser.add_argument("--alpha-threshold", type=int, default=16, help="Alpha trim threshold (default: 16)")
    parser.add_argument("--pad", type=int, default=4, help="Transparent padding around trimmed bounds")
    parser.add_argument("--dry-run", action="store_true", help="Print planned outputs without writing")
    args = parser.parse_args()

    src_path = Path(args.input).expanduser().resolve()
    if not src_path.is_file():
        raise FileNotFoundError(f"Input image not found: {src_path}")

    slug = args.slug.strip() or src_path.stem.lower().replace(" ", "-")
    models_dir = Path(args.models_dir).resolve()
    thumbs_dir = models_dir / "thumbs"

    trimmed = trim_alpha(Image.open(src_path), args.alpha_threshold, args.pad)
    main_img = resize_to_width(trimmed, args.width)
    thumb_img = resize_to_width(trimmed, args.thumb_width)

    main_out = models_dir / f"{slug}.webp"
    thumb_out = thumbs_dir / f"{slug}.webp"

    if args.dry_run:
        print(f"[DRY-RUN] main:  {main_out} {main_img.size}")
        print(f"[DRY-RUN] thumb: {thumb_out} {thumb_img.size}")
        return 0

    models_dir.mkdir(parents=True, exist_ok=True)
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    main_img.save(main_out, format="WEBP", quality=args.quality, method=6)
    thumb_img.save(thumb_out, format="WEBP", quality=args.quality, method=6)

    print(f"OK main:  {main_out} ({main_img.size[0]}x{main_img.size[1]}, {main_out.stat().st_size} B)")
    print(f"OK thumb: {thumb_out} ({thumb_img.size[0]}x{thumb_img.size[1]}, {thumb_out.stat().st_size} B)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
