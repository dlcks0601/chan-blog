"""Web subsets of legacysans for the site → public/fonts/legacysans-<Style>-{latin,kr}.woff2

The installable fonts carry all 11,172 Hangul syllables (~0.6 MB per weight as woff2). The site splits each
weight in two files with matching unicode-range in globals.css, so a page only downloads Hangul when it shows
Hangul:
  latin — everything that isn't Hangul (Basic Latin, Latin-1, punctuation, symbols)
  kr    — the 2,350 syllables of KS X 1001 (the everyday set) + compatibility jamo + CJK punctuation

Usage: .venv/bin/python src/web_subsets.py
"""
import os

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.abspath(os.path.join(HERE, "..", "..", "public", "fonts"))
STYLES = ["Thin", "Light", "SemiBold"]

# KS X 1001 syllables = the Hangul block of CP949 that is plain EUC-KR (lead 0xB0–0xC8, trail ≥ 0xA1)
KR = []
for cp in range(0xAC00, 0xD7A4):
    b = chr(cp).encode("cp949")
    if 0xB0 <= b[0] <= 0xC8 and b[1] >= 0xA1:
        KR.append(cp)
KR += list(range(0x3131, 0x318F)) + list(range(0x3000, 0x3040))
LATIN = [cp for cp in range(0x20, 0x3000)]

# unicode-range strings for globals.css
RANGE_LATIN = "U+0020-2FFF"
RANGE_KR = "U+3000-303F, U+3131-318E, U+AC00-D7A3"


def build(style, name, cps):
    f = TTFont(os.path.join(HERE, "fonts", f"legacySans-{style}.woff2"))
    o = subset.Options()
    o.flavor = "woff2"
    o.layout_features = ["*"]
    o.name_IDs = ["*"]
    o.notdef_outline = True
    s = subset.Subsetter(o)
    s.populate(unicodes=cps)
    s.subset(f)
    path = os.path.join(OUT, f"legacysans-{style}-{name}.woff2")
    f.flavor = "woff2"
    f.save(path)
    return path, os.path.getsize(path), len(f.getGlyphOrder())


if __name__ == "__main__":
    assert len([c for c in KR if 0xAC00 <= c <= 0xD7A3]) == 2350
    for style in STYLES:
        for name, cps in (("latin", LATIN), ("kr", KR)):
            path, size, n = build(style, name, cps)
            print(f"{os.path.relpath(path, HERE)}: {n} glyphs, {size / 1024:.0f} KB")
    print("unicode-range latin:", RANGE_LATIN)
    print("unicode-range kr:", RANGE_KR)
