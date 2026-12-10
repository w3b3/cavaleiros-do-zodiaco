#!/usr/bin/env python3
"""Generate vector favicon.svg, multi-frame favicon.ico, and full PWA PNG icon suite.

Renders every PNG directly from SVG via rsvg-convert at its target resolution so small
favicons (16x16, 32x32, 48x48) remain crisp, and enforces a strict 80% safe-zone circle
on Android maskable icons.
"""

from __future__ import annotations

import math
import os
import struct
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent

BG_HEX = "#05060f"
BG2_HEX = "#161c52"
GOLD = "#f5c542"
GOLD_LIGHT = "#ffe9a3"
GOLD_DARK = "#b8860b"
COSMO = "#7aa8ff"


def _twelve_house_ticks(cx: float, cy: float, r_inner: float, r_outer: float) -> str:
    """Return 12 subtle radial tick marks representing the 12 Houses of the Zodiac."""
    lines = []
    for i in range(12):
        angle = math.radians(i * 30.0)
        x1 = cx + r_inner * math.cos(angle)
        y1 = cy + r_inner * math.sin(angle)
        x2 = cx + r_outer * math.cos(angle)
        y2 = cy + r_outer * math.sin(angle)
        # Emphasize the 4 cardinal points slightly
        width = 7 if i % 3 == 0 else 4.5
        opacity = "0.95" if i % 3 == 0 else "0.65"
        lines.append(
            f'    <line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" '
            f'stroke="{GOLD_LIGHT}" stroke-width="{width}" stroke-linecap="round" opacity="{opacity}" />'
        )
    return "\n".join(lines)


def build_svg(*, variant: str) -> str:
    """Build SVG markup for 'squircle', 'apple', or 'maskable' icon variants."""
    if variant == "squircle":
        bg_layer = f"""  <defs>
    <radialGradient id="cosmosBg" cx="50%" cy="32%" r="72%">
      <stop offset="0%" stop-color="{BG2_HEX}" />
      <stop offset="100%" stop-color="{BG_HEX}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="{GOLD_LIGHT}" />
      <stop offset="50%" stop-color="{GOLD}" />
      <stop offset="100%" stop-color="{GOLD_DARK}" />
    </linearGradient>
    <radialGradient id="cosmoCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="45%" stop-color="{GOLD_LIGHT}" />
      <stop offset="100%" stop-color="{GOLD}" />
    </radialGradient>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#cosmosBg)" stroke="{GOLD}" stroke-opacity="0.45" stroke-width="8" />"""
        scale = 1.0
    elif variant == "apple":
        bg_layer = f"""  <defs>
    <radialGradient id="cosmosBg" cx="50%" cy="32%" r="72%">
      <stop offset="0%" stop-color="{BG2_HEX}" />
      <stop offset="100%" stop-color="{BG_HEX}" />
    </radialGradient>
    <linearGradient id="goldGrad" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="{GOLD_LIGHT}" />
      <stop offset="50%" stop-color="{GOLD}" />
      <stop offset="100%" stop-color="{GOLD_DARK}" />
    </linearGradient>
    <radialGradient id="cosmoCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="45%" stop-color="{GOLD_LIGHT}" />
      <stop offset="100%" stop-color="{GOLD}" />
    </radialGradient>
  </defs>
  <rect x="0" y="0" width="512" height="512" fill="url(#cosmosBg)" />"""
        scale = 0.96
    elif variant == "maskable":
        # Solid full-bleed background; all artwork strictly inside central 80% circle (r <= 204.8px).
        # Outer ring at r=182 * 0.86 = 156.5px (+ half stroke ~6px = ~163px << 204.8px).
        bg_layer = f"""  <defs>
    <linearGradient id="goldGrad" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="{GOLD_LIGHT}" />
      <stop offset="50%" stop-color="{GOLD}" />
      <stop offset="100%" stop-color="{GOLD_DARK}" />
    </linearGradient>
    <radialGradient id="cosmoCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="45%" stop-color="{GOLD_LIGHT}" />
      <stop offset="100%" stop-color="{GOLD}" />
    </radialGradient>
  </defs>
  <rect x="0" y="0" width="512" height="512" fill="{BG_HEX}" />"""
        scale = 0.82
    else:
        raise ValueError(f"Unknown variant: {variant}")

    ticks = _twelve_house_ticks(256.0, 256.0, 148.0, 166.0)
    transform = f' transform="translate(256 256) scale({scale}) translate(-256 -256)"' if scale != 1.0 else ""

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
{bg_layer}
  <g{transform}>
    <!-- Sanctuary Zodiac Ring -->
    <circle cx="256" cy="256" r="182" fill="{BG2_HEX}" fill-opacity="0.38" stroke="url(#goldGrad)" stroke-width="14" />
    <circle cx="256" cy="256" r="138" fill="none" stroke="{COSMO}" stroke-opacity="0.45" stroke-width="4" />
    <!-- 12 Houses of the Zodiac -->
{ticks}
    <!-- Diagonal Cosmo Star Rays -->
    <polygon points="256,154 276,236 358,256 276,276 256,358 236,276 154,256 236,236"
             fill="{COSMO}" fill-opacity="0.72" transform="rotate(45 256 256)" />
    <!-- Primary 4-Point Sanctuary Gold Cosmo Star -->
    <polygon points="256,88 286,226 424,256 286,286 256,424 226,286 88,256 226,226"
             fill="url(#goldGrad)" stroke="{GOLD_LIGHT}" stroke-width="4" stroke-linejoin="round" />
    <!-- Inner Bright Core -->
    <circle cx="256" cy="256" r="24" fill="url(#cosmoCore)" />
  </g>
</svg>
"""


def render_png(svg_markup: str, size: int, out_path: Path, *, rgb_only: bool = False) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False) as tmp:
        tmp.write(svg_markup)
        tmp_path = Path(tmp.name)
    try:
        subprocess.run(
            ["rsvg-convert", "-w", str(size), "-h", str(size), str(tmp_path), "-o", str(out_path)],
            check=True,
        )
    finally:
        tmp_path.unlink(missing_ok=True)

    if rgb_only:
        with Image.open(out_path) as im:
            bg = Image.new("RGB", im.size, (0x05, 0x06, 0x0F))
            if im.mode == "RGBA":
                bg.paste(im, mask=im.split()[3])
            else:
                bg.paste(im)
            bg.save(out_path, format="PNG", optimize=True)


def write_ico(png_paths: list[Path], out_path: Path) -> None:
    """Pack multiple PNG files directly as PNG-encoded frames into an ICO container."""
    frames: list[tuple[int, int, bytes]] = []
    for p in png_paths:
        data = p.read_bytes()
        with Image.open(p) as im:
            w, h = im.size
        frames.append((w, h, data))

    header = struct.pack("<HHH", 0, 1, len(frames))
    offset = 6 + 16 * len(frames)
    entries = bytearray()
    payload = bytearray()
    for w, h, data in frames:
        wb = 0 if w >= 256 else w
        hb = 0 if h >= 256 else h
        entries += struct.pack("<BBBBHHII", wb, hb, 0, 0, 1, 32, len(data), offset)
        payload += data
        offset += len(data)

    out_path.write_bytes(header + bytes(entries) + bytes(payload))


def main() -> None:
    squircle_svg = build_svg(variant="squircle")
    apple_svg = build_svg(variant="apple")
    maskable_svg = build_svg(variant="maskable")

    # 1. Real vector favicon.svg
    (ROOT / "favicon.svg").write_text(squircle_svg, encoding="utf-8")

    # 2. Standard favicons & PWA "any" icons
    for name, size in [
        ("favicon-16x16.png", 16),
        ("favicon-32x32.png", 32),
        ("favicon-48x48.png", 48),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]:
        render_png(squircle_svg, size, ROOT / name)

    # 3. Multi-frame favicon.ico (16, 32, 48)
    write_ico(
        [ROOT / "favicon-16x16.png", ROOT / "favicon-32x32.png", ROOT / "favicon-48x48.png"],
        ROOT / "favicon.ico",
    )

    # 4. Apple Touch Icon (180x180, solid RGB background — no alpha)
    render_png(apple_svg, 180, ROOT / "apple-touch-icon.png", rgb_only=True)

    # 5. Android Maskable Icons (192x192, 512x512, solid RGB background, 80% safe zone)
    render_png(maskable_svg, 192, ROOT / "icon-maskable-192.png", rgb_only=True)
    render_png(maskable_svg, 512, ROOT / "icon-maskable-512.png", rgb_only=True)

    print("Generated favicon & PWA icon suite in", ROOT)


if __name__ == "__main__":
    main()
