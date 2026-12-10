#!/usr/bin/env python3
"""Automated verification suite for favicon, PWA icons, screenshots, and Web App Manifest."""

from __future__ import annotations

import json
import math
import struct
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def assert_eq(actual, expected, msg: str) -> None:
    if actual != expected:
        raise AssertionError(f"{msg}: expected {expected!r}, got {actual!r}")


def check_ico_frames(ico_path: Path, expected_sizes: list[tuple[int, int]]) -> None:
    data = ico_path.read_bytes()
    reserved, ico_type, count = struct.unpack_from("<HHH", data, 0)
    assert_eq(reserved, 0, "ICO reserved")
    assert_eq(ico_type, 1, "ICO type")
    assert_eq(count, len(expected_sizes), "ICO frame count")
    found = []
    for i in range(count):
        w, h = struct.unpack_from("<BB", data, 6 + i * 16)
        found.append((256 if w == 0 else w, 256 if h == 0 else h))
    assert_eq(sorted(found), sorted(expected_sizes), "ICO frame sizes")


def check_maskable_safe_zone(img_path: Path) -> None:
    """Verify every non-background pixel stays strictly inside the central 80% circle."""
    with Image.open(img_path) as im:
        assert_eq(im.mode, "RGB", f"{img_path.name} must be opaque RGB")
        w, h = im.size
        cx, cy = (w - 1) / 2.0, (h - 1) / 2.0
        safe_r = 0.40 * min(w, h)
        bg = im.getpixel((0, 0))
        px = im.load()
        max_dist = 0.0
        for y in range(h):
            for x in range(w):
                r, g, b = px[x, y]
                if max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) > 8:
                    dist = math.hypot(x - cx, y - cy)
                    if dist > max_dist:
                        max_dist = dist
        if max_dist > safe_r:
            raise AssertionError(
                f"{img_path.name} has artwork outside 80% safe zone: "
                f"max_dist={max_dist:.2f}px > safe_r={safe_r:.2f}px"
            )
        print(
            f"  [ok] {img_path.name} safe-zone max radius {max_dist:.1f}px / {safe_r:.1f}px "
            f"({max_dist / w * 100:.1f}% of width)"
        )


def main() -> None:
    # 1. Both manifests exist and match identically
    site_m = json.loads((ROOT / "site.webmanifest").read_text(encoding="utf-8"))
    manifest_m = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert_eq(site_m, manifest_m, "site.webmanifest and manifest.webmanifest must match")

    # 2. Core manifest rules
    for key in ("start_url", "scope", "id"):
        assert_eq(site_m[key], "./", f"manifest.{key} must be portable relative './'")
    assert "orientation" not in site_m, "manifest must not lock orientation"

    # 3. Icons: real pixel dimensions, no .ico, no .svg
    for entry in site_m["icons"]:
        src = entry["src"]
        assert not src.endswith(".ico"), f"favicon.ico must not be in manifest icons: {src}"
        assert not src.endswith(".svg"), f"SVG must not be in manifest icons: {src}"
        icon_path = ROOT / src
        assert icon_path.exists(), f"Missing icon file: {src}"
        ew, eh = (int(x) for x in entry["sizes"].split("x"))
        with Image.open(icon_path) as im:
            assert_eq(im.size, (ew, eh), f"{src} pixel size mismatch")
        print(f"  [ok] {src} -> {ew}x{eh}")

    # 4. favicon.svg & 3-frame favicon.ico
    svg_text = (ROOT / "favicon.svg").read_text(encoding="utf-8")
    assert "<svg" in svg_text and "data:image/png" not in svg_text, "favicon.svg must be real vector SVG"
    check_ico_frames(ROOT / "favicon.ico", [(16, 16), (32, 32), (48, 48)])
    print("  [ok] favicon.ico -> 3 frames (16x16, 32x32, 48x48)")

    # 5. Apple touch icon: 180x180, solid RGB (no alpha channel)
    with Image.open(ROOT / "apple-touch-icon.png") as im:
        assert_eq(im.size, (180, 180), "apple-touch-icon.png size")
        assert_eq(im.mode, "RGB", "apple-touch-icon.png must have solid background (RGB, no alpha)")
    print("  [ok] apple-touch-icon.png -> 180x180 RGB (opaque)")

    # 6. Maskable icons: 80% safe-zone pixel check
    check_maskable_safe_zone(ROOT / "icon-maskable-192.png")
    check_maskable_safe_zone(ROOT / "icon-maskable-512.png")

    # 7. Screenshots: at least one wide and one narrow, exact sizes, aspect ratio <= 2.3
    form_factors = set()
    for shot in site_m["screenshots"]:
        shot_path = ROOT / shot["src"]
        assert shot_path.exists(), f"Missing screenshot: {shot['src']}"
        ew, eh = (int(x) for x in shot["sizes"].split("x"))
        with Image.open(shot_path) as im:
            assert_eq(im.size, (ew, eh), f"{shot['src']} size mismatch")
        ratio = max(ew, eh) / min(ew, eh)
        assert ratio <= 2.3, f"{shot['src']} aspect ratio {ratio:.2f} > 2.3"
        form_factors.add(shot["form_factor"])
        print(f"  [ok] {shot['src']} -> {ew}x{eh} ({shot['form_factor']}, ratio {ratio:.2f})")
    assert {"wide", "narrow"}.issubset(form_factors), "Must have both wide and narrow screenshots"

    # 8. Shortcuts: in-scope relative URLs
    for sc in site_m.get("shortcuts", []):
        assert sc["url"].startswith("./"), f"Shortcut URL must be in-scope relative: {sc['url']}"
    print(f"  [ok] {len(site_m.get('shortcuts', []))} in-scope shortcuts")

    # 9. HTML head tags check on index.html and cavaleiros-de-bronze.html
    for html_name in ("index.html", "cavaleiros-de-bronze.html"):
        html = (ROOT / html_name).read_text(encoding="utf-8")
        for needle in (
            f'name="theme-color" content="{site_m["theme_color"]}"',
            'rel="manifest" href="/site.webmanifest"',
            'rel="icon" type="image/svg+xml" href="/favicon.svg"',
            'rel="shortcut icon" href="/favicon.ico"',
            'rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"',
        ):
            assert needle in html, f"{html_name} missing {needle}"
        print(f"  [ok] {html_name} head metadata verified")

    print("✅ All manifest, icon, safe-zone, screenshot, and HTML checks passed!")


if __name__ == "__main__":
    try:
        main()
    except AssertionError as exc:
        print(f"❌ {exc}", file=sys.stderr)
        sys.exit(1)
