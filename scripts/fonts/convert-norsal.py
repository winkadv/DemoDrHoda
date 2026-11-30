"""Converts the Norsal variable TTF to WOFF2, split by script (Phase 8, plan 4.7 "split WOFF2 fonts").

Each subset keeps every variation axis, every layout feature (Arabic shaping, kerning, ligatures),
the hinting and the notdef glyph, so text renders exactly as with the full font; the browser
downloads only the subsets whose unicode-range the page text uses.
Subsets:
  latin  - Basic Latin, Latin-1, common punctuation and symbols
  arabic - Arabic, Arabic supplement and extended, presentation forms, joiners
  ext    - every other code point in the font (Latin Extended, Vietnamese, symbols)
Output: public/fonts/NorsalGX-{latin,arabic,ext}.woff2, and the unicode-range of each subset,
which must match the @font-face rules in src/styles/site.css (tests/unit/fonts.test.ts checks).
The files are cached for a year under fixed names (next.config.ts): if the font itself changes,
give the outputs new names.
Usage: python scripts/fonts/convert-norsal.py
"""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "reference/fonts/NorsalGX.ttf"
OUT = ROOT / "public/fonts"

LATIN = [(0x0000, 0x00FF), (0x0131, 0x0131), (0x0152, 0x0153), (0x02BB, 0x02BC), (0x02C6, 0x02C6), (0x02DA, 0x02DA),
         (0x02DC, 0x02DC), (0x2000, 0x206F), (0x20AC, 0x20AC), (0x2122, 0x2122), (0x2191, 0x2191), (0x2193, 0x2193),
         (0x2212, 0x2212), (0x2215, 0x2215), (0xFEFF, 0xFEFF), (0xFFFD, 0xFFFD)]
ARABIC = [(0x0600, 0x06FF), (0x0750, 0x077F), (0x0870, 0x08FF), (0xFB50, 0xFDFF), (0xFE70, 0xFEFE)]


def inside(cp, ranges):
    return any(a <= cp <= b for a, b in ranges)


def to_ranges(cps):
    out, cps = [], sorted(cps)
    for cp in cps:
        if out and cp == out[-1][1] + 1:
            out[-1][1] = cp
        else:
            out.append([cp, cp])
    return out


def css_range(ranges):
    return ", ".join(f"U+{a:04X}" if a == b else f"U+{a:04X}-{b:04X}" for a, b in ranges)


cmap = TTFont(str(SRC)).getBestCmap()
groups = {
    "latin": [cp for cp in cmap if inside(cp, LATIN)],
    "arabic": [cp for cp in cmap if inside(cp, ARABIC)],
}
groups["ext"] = [cp for cp in cmap if not inside(cp, LATIN) and not inside(cp, ARABIC)]

for name, cps in groups.items():
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    opts.hinting = True
    opts.glyph_names = False
    font = TTFont(str(SRC))
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=cps)
    sub.subset(font)
    out = OUT / f"NorsalGX-{name}.woff2"
    font.flavor = "woff2"
    font.save(str(out))
    # The declared range is the font's own coverage within the group (unicode-range must not claim
    # code points the subset cannot draw, or the fallback would never be used for them).
    print(f"{out.name} {out.stat().st_size} bytes, {len(cps)} code points")
    print(f"  unicode-range: {css_range(to_ranges(cps))};")
