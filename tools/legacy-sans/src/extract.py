"""Extract Overused Grotesk outlines, metrics, names and kerning for legacy Sans.

Same JSON shape as the lab's og-outlines.json (produced by /tmp/typelab/extract.py):
  {weights:[200..900], glyphs:{ch:{end,on,pts:{w:[[x,y]]},adv:{w}}}, upm, xh, cap, asc, desc, space:{w}}
extended with the extra characters from the spec, plus:
  names   : glyph name per character (from the source cmap)
  source  : vertical metrics / post / name strings of the source font
  kern    : {w: {"L R": value}} flattened pair kerning (latn dflt `kern` lookups) for w in KERN_W

Usage: python extract.py <src.woff2> <out-dir>
"""
import json
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

W = [200, 300, 400, 500, 600, 700, 800, 900]
KERN_W = [200, 300, 600]
EXTRA = "\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u2022\u00b7\u00a9\u00ae\u2122\u00b0\u00d7"
CHARS = [chr(c) for c in range(0x21, 0x7F)] + list(EXTRA)  # space + NBSP carry no outlines
SPACES = [" ", "\u00a0"]

base = TTFont(SRC)
cmap = base.getBestCmap()
data = {"weights": W, "glyphs": {}}
data["upm"] = base["head"].unitsPerEm
o2 = base["OS/2"]
data["xh"] = o2.sxHeight
data["cap"] = o2.sCapHeight
data["asc"] = o2.sTypoAscender
data["desc"] = o2.sTypoDescender
data["space"] = {}
data["nbsp"] = {}
data["names"] = {ch: cmap[ord(ch)] for ch in CHARS + SPACES}


def name_str(font, nid):
    r = font["name"].getName(nid, 3, 1, 0x409)
    return r.toUnicode() if r else None


hh = base["hhea"]
data["source"] = {
    "hhea": {"ascent": hh.ascent, "descent": hh.descent, "lineGap": hh.lineGap},
    "os2": {
        "typoAscender": o2.sTypoAscender, "typoDescender": o2.sTypoDescender, "typoLineGap": o2.sTypoLineGap,
        "winAscent": o2.usWinAscent, "winDescent": o2.usWinDescent,
        "xHeight": o2.sxHeight, "capHeight": o2.sCapHeight,
        "ySubscriptXSize": o2.ySubscriptXSize, "ySubscriptYSize": o2.ySubscriptYSize,
        "ySubscriptXOffset": o2.ySubscriptXOffset, "ySubscriptYOffset": o2.ySubscriptYOffset,
        "ySuperscriptXSize": o2.ySuperscriptXSize, "ySuperscriptYSize": o2.ySuperscriptYSize,
        "ySuperscriptXOffset": o2.ySuperscriptXOffset, "ySuperscriptYOffset": o2.ySuperscriptYOffset,
        "yStrikeoutSize": o2.yStrikeoutSize, "yStrikeoutPosition": o2.yStrikeoutPosition,
        "useTypoMetrics": bool(o2.fsSelection & (1 << 7)),
    },
    "post": {"underlinePosition": base["post"].underlinePosition, "underlineThickness": base["post"].underlineThickness},
    "copyright": name_str(base, 0),
    "license": name_str(base, 13),
    "licenseURL": name_str(base, 14),
    "designer": name_str(base, 9),
}


def pair_kerning(font, names):
    """Flatten latn/dflt `kern` PairPos lookups to {(left, right): xAdvance} for glyphs in `names`.
    Lookups apply in LookupList order and their values add up; inside a lookup the first
    subtable that matches the pair wins (format 2 always matches once the left glyph is covered)."""
    gpos = font["GPOS"].table
    fl = gpos.FeatureList.FeatureRecord
    latn = next(s for s in gpos.ScriptList.ScriptRecord if s.ScriptTag == "latn").Script.DefaultLangSys
    lookups = sorted({i for fi in latn.FeatureIndex if fl[fi].FeatureTag == "kern" for i in fl[fi].Feature.LookupListIndex})
    want = set(names)
    total = {}
    for li in lookups:
        lk = gpos.LookupList.Lookup[li]
        subs = [s.ExtSubTable if lk.LookupType == 9 else s for s in lk.SubTable]
        got = {}
        for L in want:
            for R in want:
                for s in subs:
                    cov = s.Coverage.glyphs
                    if L not in cov:
                        continue
                    if s.Format == 1:
                        ps = s.PairSet[cov.index(L)]
                        rec = next((r for r in ps.PairValueRecord if r.SecondGlyph == R), None)
                        if rec is None:
                            continue  # not matched: next subtable
                        v = getattr(rec.Value1, "XAdvance", 0) or 0
                    else:
                        c1 = s.ClassDef1.classDefs.get(L, 0)
                        c2 = s.ClassDef2.classDefs.get(R, 0)
                        v = getattr(s.Class1Record[c1].Class2Record[c2].Value1, "XAdvance", 0) or 0
                    if v:
                        got[(L, R)] = v
                    break
        for k, v in got.items():
            total[k] = total.get(k, 0) + v
    return {k: v for k, v in total.items() if v}, lookups


glyph_names = sorted(set(data["names"].values()))
data["kern"] = {}
for w in W:
    f = instantiateVariableFont(TTFont(SRC), {"wght": w})
    glyf, hmtx = f["glyf"], f["hmtx"]
    data["space"][w] = hmtx[cmap[32]][0]
    data["nbsp"][w] = hmtx[cmap[0xA0]][0]
    for ch in CHARS:
        gn = cmap.get(ord(ch))
        if not gn:
            continue
        coords, endPts, flags = glyf[gn].getCoordinates(glyf)
        g = data["glyphs"].setdefault(ch, {"end": list(endPts), "on": [int(fl & 1) for fl in flags], "pts": {}, "adv": {}})
        g["pts"][w] = [[round(x, 2), round(y, 2)] for x, y in coords]
        g["adv"][w] = hmtx[gn][0]
    if w in KERN_W:
        pairs, lookups = pair_kerning(f, glyph_names)
        data["kern"][w] = {f"{a} {b}": v for (a, b), v in sorted(pairs.items())}
        print(f"kern {w}: lookups {lookups}, {len(pairs)} pairs")

bad = [c for c, g in data["glyphs"].items() if len({len(v) for v in g["pts"].values()}) != 1]
missing = [c for c in CHARS if c not in data["glyphs"]]
print("glyphs", len(data["glyphs"]), "incompatible", bad, "missing", missing, "xh", data["xh"], "asc", data["asc"], "desc", data["desc"])
json.dump(data, open(os.path.join(OUT, "og-outlines.json"), "w"), separators=(",", ":"), ensure_ascii=False)
