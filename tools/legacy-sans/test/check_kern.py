"""Kerning check with HarfBuzz: for every pair of the character set,
  (1) the extracted value (data/og-outlines.json → kern) = Overused instance shaped with kern on − off,
  (2) the built font (build/legacySans-<Style>.ttf) applies exactly that value.
Usage: python test/check_kern.py <tools/legacy-sans dir>
"""
import io
import itertools
import json
import os
import sys

import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = os.path.abspath(sys.argv[1])
D = json.load(open(os.path.join(HERE, "data", "og-outlines.json")))
SRC = os.path.join(HERE, "..", "..", "public", "fonts", "OverusedGrotesk-VF.woff2")
names = D["names"]
chars = [c for c in names if c not in (" ", "\u00a0")]
MASTER = {"Thin": 200, "Light": 300, "SemiBold": 600}


def kern(font, a, b):
    def width(on):
        buf = hb.Buffer(); buf.add_str(a + b); buf.guess_segment_properties()
        hb.shape(font, buf, {"kern": on, "liga": False, "calt": False})
        return sum(p.x_advance for p in buf.glyph_positions)
    return width(True) - width(False)


bad = 0
for style, w in MASTER.items():
    t = instantiateVariableFont(TTFont(SRC), {"wght": w}); t.flavor = None
    b = io.BytesIO(); t.save(b)
    src = hb.Font(hb.Face(b.getvalue()))
    out = hb.Font(hb.Face(open(os.path.join(HERE, "build", f"legacySans-{style}.ttf"), "rb").read()))
    data = {tuple(k.split(" ")): v for k, v in D["kern"][str(w)].items()}
    m1 = m2 = 0
    for a, c in itertools.product(chars, chars):
        exp = data.get((names[a], names[c]), 0)
        m1 += kern(src, a, c) != exp
        m2 += kern(out, a, c) != exp
    bad += m1 + m2
    print(f"kern {style} (Overused {w}): {len(chars) ** 2} pairs · {len(data)} non-zero · extracted≠Overused {m1} · font≠extracted {m2}")
sys.exit(1 if bad else 0)
