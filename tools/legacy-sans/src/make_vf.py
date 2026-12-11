"""legacysans variable font (wght 100–600) for motion on the site → public/fonts/legacysans-VF.woff2

The three static weights are separate files, so a CSS weight animation can only jump 100 → 300 → 600.
For smooth motion (the weight wave on the Collection 'type' page) this builds one variable font from the
same three masters:
  Latin   — the engine contours (build/glyphs-<Style>.json) before overlap removal; all three masters share
            the same points, so they interpolate. Overlaps stay (fine for CFF2 with nonzero fill).
  Hangul  — Pretendard Variable instanced at each master's solved wght, same scale/lift as hangul.py.
            Instances of one variable font share their points. Only the syllables in HANGUL_TEXT.
  Quotes  — Pretendard, like the static fonts.
  Kerning — the union of the three masters' pairs (0 where a master has none), so every master has the
            same GPOS and varLib can merge it.
Outlines are TrueType (glyf + gvar), not CFF2: browsers redraw every weight step of an animation, and
CFF2 blends were slow enough to drop the wave to ~7 redraws a second. Cubic curves become quadratic with
cu2qu, converted for all three masters together so their points still match.

Usage: .venv/bin/python src/make_vf.py   (after src/glyphs.mjs; needs Pretendard Variable like hangul.py)
"""
import json
import os
import sys
import tempfile

from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, SourceDescriptor
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.cu2qu import curves_to_quadratic
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools import varLib

sys.path.insert(0, os.path.dirname(__file__))
import hangul  # noqa: E402
import make_fonts as mf  # noqa: E402

HERE = mf.HERE
OUT = os.path.abspath(os.path.join(HERE, "..", "..", "public", "fonts", "legacysans-VF.woff2"))
STYLES = {"Thin": 100, "Light": 300, "SemiBold": 600}
HANGUL_TEXT = "레거시산스"
QUOTES = hangul.QUOTES


def pretendard_glyphs(latin_stem):
    """{glyph name: (RecordingPen, advance, codepoint)} for HANGUL_TEXT + curly quotes, no overlap removal."""
    probe = TTFont(hangul._source())
    upm = probe["head"].unitsPerEm
    scale = hangul.CAP / (probe["OS/2"].sCapHeight / upm * 1000)
    k = scale * 1000 / upm
    f = hangul._instance(hangul.solve_weight(latin_stem, scale))
    gs, cm = f.getGlyphSet(), f.getBestCmap()
    out = {}
    for cp in sorted({ord(c) for c in HANGUL_TEXT}) + list(QUOTES):
        rec = RecordingPen()
        lift = 0 if cp in QUOTES else hangul.RAISE
        gs[cm[cp]].draw(TransformPen(hangul._DecomposeInto(gs, rec), (k, 0, 0, k, 0, lift)))
        out[QUOTES.get(cp, f"uni{cp:04X}")] = (rec, round(gs[cm[cp]].width * k), cp)
    return out


def align(c, ref):
    """Rotate contour c so its points line up with ref (same flags, least distance) — the engine sometimes
    starts a contour at a different point in one master (Thin 'g'), which would twist the interpolation."""
    n = len(c)
    best, best_d = c, None
    for k in range(n):
        r = c[k:] + c[:k]
        if any(a[2:] != b[2:] for a, b in zip(r, ref)):
            continue
        d = sum((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 for a, b in zip(r, ref))
        if best_d is None or d < best_d:
            best, best_d = r, d
    return best


REF = None


def master(style):
    global REF
    G = json.load(open(os.path.join(HERE, "build", f"glyphs-{style}.json")))
    if REF is None:
        REF = json.load(open(os.path.join(HERE, "build", "glyphs-Light.json")))["glyphs"]
    for n, g in G["glyphs"].items():
        g["contours"] = [align(c, r) for c, r in zip(g["contours"], REF[n]["contours"])]
    p = G["p"]
    names, cmap, adv, recs = [".notdef"], {}, {".notdef": 500}, {".notdef": mf.notdef(500, p["stem"])}
    for n, g in G["glyphs"].items():
        names.append(n)
        adv[n] = g["adv"]
        if g["unicode"] is not None:
            cmap[g["unicode"]] = n
        rec = RecordingPen()
        for c in g["contours"]:
            mf.contour_to_pen(c, rec)
        recs[n] = rec
    for n, (rec, a, cp) in pretendard_glyphs(p["stem"]).items():
        if n not in adv:
            names.append(n)
        cmap[cp], adv[n], recs[n] = n, a, rec

    return names, cmap, adv, recs


def to_quadratic(recs_by_style):
    """Cubic → quadratic for the same glyph in every master at once (cu2qu), so all masters keep one point
    structure. Pretendard is already quadratic and passes through."""
    styles = list(recs_by_style)
    out = {s: RecordingPen() for s in styles}
    ops = [recs_by_style[s].value for s in styles]
    last = [None] * len(styles)
    for segs in zip(*ops):
        op = segs[0][0]
        if op == "curveTo":
            curves = [[last[i], *segs[i][1]] for i in range(len(styles))]
            quads = curves_to_quadratic(curves, [1.0] * len(styles))
            for i, s in enumerate(styles):
                out[s].qCurveTo(*quads[i][1:])
        else:
            for i, s in enumerate(styles):
                getattr(out[s], op)(*segs[i][1])
        for i in range(len(styles)):
            args = segs[i][1]
            last[i] = args[-1] if args else last[i]
    return out


def build_master(style, names, cmap, adv, recs, union_kern):
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    glyphs = {}
    for n in names:
        pen = TTGlyphPen(None)
        recs[n].replay(ReverseContourPen(pen))  # TrueType outer contours run clockwise
        glyphs[n] = pen.glyph()
    fb.setupGlyf(glyphs)
    hm = {}
    for n in names:
        bp = BoundsPen(None)
        recs[n].replay(bp)
        hm[n] = (adv[n], round(bp.bounds[0]) if bp.bounds else 0)
    fb.setupHorizontalMetrics(hm)
    o2 = mf.SRC["os2"]
    fb.setupHorizontalHeader(ascent=mf.SRC["hhea"]["ascent"], descent=mf.SRC["hhea"]["descent"],
                             lineGap=mf.SRC["hhea"]["lineGap"])
    fb.setupNameTable({"familyName": "legacysans VF", "styleName": style, "copyright": mf.COPYRIGHT,
                       "licenseDescription": mf.LICENSE, "licenseInfoURL": "https://openfontlicense.org"})
    fb.setupOS2(usWeightClass=STYLES[style], sTypoAscender=o2["typoAscender"], sTypoDescender=o2["typoDescender"],
                sTypoLineGap=o2["typoLineGap"], usWinAscent=o2["winAscent"], usWinDescent=o2["winDescent"],
                sxHeight=o2["xHeight"], sCapHeight=o2["capHeight"], fsType=0, achVendID="NONE")
    fb.setupPost()
    fb.setupMaxp()
    have = set(names)
    pairs = [f"  pos {a} {b} {union_kern[style].get((a, b), 0)};" for a, b in sorted(union_kern["keys"])
             if a in have and b in have]
    addOpenTypeFeaturesFromString(fb.font, "\n".join(
        ["languagesystem DFLT dflt;", "languagesystem latn dflt;", "feature kern {"] + pairs + ["} kern;"]))
    return fb.font


def union_kern():
    out, keys = {}, set()
    for style in STYLES:
        sb = json.load(open(os.path.join(HERE, "build", f"glyphs-{style}.json")))["p"]["sbMaster"]
        kern = {tuple(k.split(" ")): v for k, v in mf.DATA["kern"][str(sb)].items()}
        out[style] = kern
        keys |= set(kern)
    out["keys"] = keys
    return out


def main():
    kern = union_kern()
    tmp = tempfile.mkdtemp()
    parts = {style: master(style) for style in STYLES}
    names = parts["Light"][0]
    assert all(parts[s][0] == names for s in STYLES), "masters must share one glyph order"
    quad = {n: to_quadratic({s: parts[s][3][n] for s in STYLES}) for n in names}
    ds = DesignSpaceDocument()
    ax = AxisDescriptor()
    ax.tag, ax.name, ax.minimum, ax.default, ax.maximum = "wght", "Weight", 100, 300, 600
    ds.addAxis(ax)
    for style, w in STYLES.items():
        path = os.path.join(tmp, f"{style}.ttf")
        _, cmap, adv, _ = parts[style]
        build_master(style, names, cmap, adv, {n: quad[n][style] for n in names}, kern).save(path)
        src = SourceDescriptor()
        src.path, src.location, src.styleName = path, {"Weight": w}, style
        ds.addSource(src)
    vf, _, _ = varLib.build(ds)
    vf.save(os.path.join(HERE, "build", "legacysans-VF.ttf"))  # for site_data.py (HarfBuzz reads the plain file)
    vf.flavor = "woff2"
    vf.save(OUT)
    print(OUT, os.path.getsize(OUT) // 1024, "KB", len(vf.getGlyphOrder()), "glyphs")


if __name__ == "__main__":
    main()
