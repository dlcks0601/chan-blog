"""Open every output with fontTools, run ots-sanitize, check cmap coverage, compile glyf/CFF,
and dump the final outlines to build/final-<file>.json for test/qa.mjs.

Usage: python test/check_fonts.py <tools/legacy-sans dir>
"""
import json
import os
import sys

import ots
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

HERE = os.path.abspath(sys.argv[1])
EXTRA = "\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u2022\u00b7\u00a9\u00ae\u2122\u00b0\u00d7\u00a0"
CHARSET = [chr(c) for c in range(0x20, 0x7F)] + list(EXTRA)
fail = 0
for fn in sorted(os.listdir(os.path.join(HERE, "fonts"))):
    if not fn.endswith((".otf", ".woff2")):
        continue
    path = os.path.join(HERE, "fonts", fn)
    r = ots.sanitize(path, os.devnull, capture_output=True)
    ots_msg = (r.stdout + r.stderr).decode().strip()
    f = TTFont(path)
    # force full decompile / recompile of outline tables
    if "CFF " in f:
        cff = f["CFF "].cff
        td = cff[cff.fontNames[0]]
        for n in f.getGlyphOrder():
            td.CharStrings[n].decompile()
        outline = "CFF"
    else:
        glyf = f["glyf"]
        for n in f.getGlyphOrder():
            glyf[n].expand(glyf)
        glyf.compile(f)
        outline = "glyf"
    f2 = TTFont(path)
    for tag in f2.keys():  # every table decompiles
        f2[tag]
    cmap = f.getBestCmap()
    missing = [hex(ord(c)) for c in CHARSET if ord(c) not in cmap]
    gs = f.getGlyphSet()
    dump = {}
    for n in f.getGlyphOrder():
        pen = DecomposingRecordingPen(gs)
        gs[n].draw(pen)
        dump[n] = {"adv": f["hmtx"][n][0], "ops": [[op, [list(a) if a is not None else None for a in args]] for op, args in pen.value]}
    json.dump({"file": fn, "outline": outline, "glyphs": dump}, open(os.path.join(HERE, "build", f"final-{fn}.json"), "w"))
    names = {r.nameID: r.toUnicode() for r in f["name"].names if r.platformID == 3}
    ok = r.returncode == 0 and not missing
    fail += not ok
    print(f"{fn}: {outline}, {len(f.getGlyphOrder())} glyphs, cmap {len(cmap)} (missing {missing or 'none'}), "
          f"ots-sanitize {'OK' if r.returncode == 0 else 'FAIL'}{(' — ' + ots_msg) if ots_msg else ''}, "
          f"weight {f['OS/2'].usWeightClass}, name1 '{names.get(1)}' / 16 '{names.get(16)}' / 17 '{names.get(17)}'")
print("copyright:", names.get(0))
sys.exit(1 if fail else 0)
