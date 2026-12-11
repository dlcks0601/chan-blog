"""Build legacy Sans static fonts from build/glyphs-<Style>.json.

For each style: OTF (CFF, cubic) and woff2 (TrueType glyf via cu2qu). Overlaps are removed with
skia-pathops before either outline format is written. Pair kerning is copied from the Overused
instance at the style's sidebearing master (data/og-outlines.json → kern).

Usage: python make_fonts.py <tools/legacy-sans dir>
"""
import datetime
import json
import os
import sys

import pathops
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hangul  # noqa: E402

HERE = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), ".."))
DATA = json.load(open(os.path.join(HERE, "data", "og-outlines.json")))
SRC = DATA["source"]
OUT = os.path.join(HERE, "fonts")
os.makedirs(OUT, exist_ok=True)

FAMILY = "legacysans"      # the name in font menus, like eyes Sans → "eyessans"
PS_FAMILY = "legacysans"
FILE_FAMILY = "legacySans"  # output file names stay legacySans-<Style>.*
KR_STYLE = {"Thin": "씬", "Light": "라이트", "SemiBold": "세미볼드"}
VERSION = "0.100"
MOD = "legacy Sans modifications (c) 2026 leechan"
COPYRIGHT = f"{SRC['copyright'].rstrip('.')}; {hangul.COPYRIGHT}; {MOD}"
LICENSE = (f"{COPYRIGHT}. This Font Software is licensed under the SIL Open Font License, Version 1.1. "
           "This license is available with a FAQ at: https://openfontlicense.org")
# fixed timestamp → byte-identical rebuilds
STAMP = int((datetime.datetime(2026, 12, 9, tzinfo=datetime.timezone.utc) - datetime.datetime(1904, 1, 1, tzinfo=datetime.timezone.utc)).total_seconds())


def contour_to_pen(c, pen):
    """Lab contour [[x, y, on, cubic], ...] → pen (moveTo/lineTo/qCurveTo/curveTo/closePath).
    Quadratic offs (TrueType) may run several in a row with implied on-points; cubic offs come in pairs."""
    n = len(c)
    at = lambda i: c[i % n]
    s = next((i for i, q in enumerate(c) if q[2]), None)
    if s is None:  # all off-curve quadratic loop
        pen.qCurveTo(*[(q[0], q[1]) for q in c], None)
        return
    pen.moveTo((c[s][0], c[s][1]))
    k = 1
    while k <= n:
        q = at(s + k)
        if q[2]:
            if k < n:
                pen.lineTo((q[0], q[1]))
            k += 1
        elif q[3]:
            q2, q3 = at(s + k + 1), at(s + k + 2)
            pen.curveTo((q[0], q[1]), (q2[0], q2[1]), (q3[0], q3[1]))
            k += 3
        else:
            offs = []
            while not at(s + k)[2]:
                offs.append((at(s + k)[0], at(s + k)[1]))
                k += 1
            end = at(s + k)
            pen.qCurveTo(*offs, (end[0], end[1]))
            k += 1
    pen.closePath()


def simplified(contours, clockwise):
    """Union of all contours (nonzero), overlaps removed; outer contours clockwise or not."""
    path = pathops.Path()
    pen = path.getPen()
    for c in contours:
        contour_to_pen(c, pen)
    path.fillType = pathops.FillType.WINDING
    return pathops.simplify(path, fix_winding=True, keep_starting_points=True, clockwise=clockwise)


def rounded(rec):
    """RecordingPen value with coordinates rounded to integers (drops lines that collapse to a point)."""
    out = RecordingPen()
    last = None
    for op, args in rec.value:
        args = tuple(None if a is None else (round(a[0]), round(a[1])) for a in args)
        if op == "lineTo" and args[0] == last:
            continue
        getattr(out, op)(*args)
        last = args[-1] if args else None
    return out


def snapped(rec, clockwise):
    """Round to the integer grid, then remove what rounding broke (e.g. a 2-unit spike where a curve meets a
    stem at a very sharp crotch, Thin G) by simplifying the rounded outline again; repeat until stable."""
    cur = rounded(rec)
    for _ in range(4):
        path = pathops.Path()
        cur.replay(path.getPen())
        r = RecordingPen()
        pathops.simplify(path, fix_winding=True, keep_starting_points=True, clockwise=clockwise).draw(r)
        nxt = rounded(r)
        if nxt.value == cur.value:
            break
        cur = nxt
    return cur


def build_kern(style, names, master):
    kern = DATA["kern"][str(master)]
    have = set(names)
    alt_of = {b: f"{b}.ss01" for b in ["o", "b", "d", "p", "q"]}
    lines, kept, dropped, rebuilt = [], 0, 0, []
    for key, v in kern.items():
        a, b = key.split(" ")
        if a not in have or b not in have:
            dropped += 1
            continue
        kept += 1
        A = f"[{a} {alt_of[a]}]" if a in alt_of else a
        B = f"[{b} {alt_of[b]}]" if b in alt_of else b
        lines.append(f"  {'enum ' if (a in alt_of or b in alt_of) else ''}pos {A} {B} {v};")
        if a in ("e", "c", "g", "y") or b in ("e", "c", "g", "y"):
            rebuilt.append((a, b, v))
    fea = ["languagesystem DFLT dflt;", "languagesystem latn dflt;", "", "feature kern {"] + lines + ["} kern;", "",
           "feature ss01 {", '  featureNames { name "legacy ellipse o b d p q"; };',
           "  sub [o b d p q] by [o.ss01 b.ss01 d.ss01 p.ss01 q.ss01];", "} ss01;", ""]
    return "\n".join(fea), {"kept": kept, "dropped": dropped, "rebuilt": rebuilt}


def notdef(adv, stem):
    pen = RecordingPen()
    x0, x1, y0, y1, s = 50, adv - 50, 0, 700, max(20, round(stem))
    for (a, b, c, d), cw in [((x0, y0, x1, y1), False), ((x0 + s, y0 + s, x1 - s, y1 - s), True)]:
        pts = [(a, b), (c, b), (c, d), (a, d)]
        if cw:
            pts = pts[::-1]
        pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    return pen


def build(style):
    G = json.load(open(os.path.join(HERE, "build", f"glyphs-{style}.json")))
    p, wc = G["p"], G["weightClass"]
    names = [".notdef"] + list(G["glyphs"].keys())
    cmap = {g["unicode"]: n for n, g in G["glyphs"].items() if g["unicode"] is not None}

    rec_cff, rec_tt, adv = {}, {}, {}
    nd_adv = 500
    rec_cff[".notdef"] = notdef(nd_adv, p["stem"])
    rec_tt[".notdef"] = RecordingPen(); rec_tt[".notdef"].value = list(reversed_contours(rec_cff[".notdef"]))
    adv[".notdef"] = nd_adv
    for n, g in G["glyphs"].items():
        adv[n] = g["adv"]
        if not g["contours"]:
            rec_cff[n] = RecordingPen(); rec_tt[n] = RecordingPen()
            continue
        r1 = RecordingPen(); simplified(g["contours"], clockwise=False).draw(r1)
        r2 = RecordingPen(); simplified(g["contours"], clockwise=True).draw(r2)
        rec_cff[n] = snapped(r1, clockwise=False)
        # TrueType: cubic → quadratic (cu2qu, max error 1 unit) on the float outline, then round + clean
        q = RecordingPen(); r2.replay(Cu2QuPen(q, max_err=1.0, reverse_direction=False, all_quadratic=True))
        rec_tt[n] = snapped(q, clockwise=True)

    kr, kinfo_kr = hangul.glyphs(p["stem"])
    for n, (rec, a, cp) in kr.items():
        if n not in adv:  # Pretendard quotes replace the Latin glyphs of the same name
            names.append(n)
        cmap[cp] = n; adv[n] = a
        p1 = pathops.Path(); rec.replay(p1.getPen()); p1.fillType = pathops.FillType.WINDING
        r1 = RecordingPen(); pathops.simplify(p1, fix_winding=True, keep_starting_points=True, clockwise=False).draw(r1)
        rec_cff[n] = snapped(r1, clockwise=False)
        p2 = pathops.Path(); rec.replay(p2.getPen()); p2.fillType = pathops.FillType.WINDING
        r2 = RecordingPen(); pathops.simplify(p2, fix_winding=True, keep_starting_points=True, clockwise=True).draw(r2)
        q = RecordingPen(); r2.replay(Cu2QuPen(q, max_err=1.0, reverse_direction=False, all_quadratic=True))
        rec_tt[n] = snapped(q, clockwise=True)

    def bounds(rec):
        bp = BoundsPen(None); rec.replay(bp); return bp.bounds

    yMax = max((bounds(r)[3] for r in rec_cff.values() if bounds(r)), default=0)
    yMin = min((bounds(r)[1] for r in rec_cff.values() if bounds(r)), default=0)
    o2 = SRC["os2"]
    sub = style
    full = f"{FAMILY} {sub}"
    ps = f"{PS_FAMILY}-{sub}"
    stem_file = f"{FILE_FAMILY}-{sub}"
    sample = "\n".join([f"legacy Sans {sub}", "ABCDEFGHIJKLMNO", "PQRSTUVWXYZ", "abcdefghijklmnopqrstu",
                        "vwxyz 0123456789", f"레거시 산스 {KR_STYLE[sub]}", "가나다라마바사아", "자차카타파하"])
    nameStrings = dict(
        copyright=COPYRIGHT,
        familyName=full, styleName="Regular",
        uniqueFontIdentifier=f"{VERSION};leechan;{ps}",
        fullName=full, psName=ps, version=f"Version {VERSION}",
        designer="Bao Nguyen (RandomMaerks), Overused Grotesk; Kil Hyung-jin, Pretendard (Hangul); leechan, legacy Sans",
        sampleText=sample,
        licenseDescription=LICENSE, licenseInfoURL="https://openfontlicense.org",
        typographicFamily=FAMILY, typographicSubfamily=sub,
    )
    fea, kinfo = build_kern(style, names, p["sbMaster"])

    def common(fb, recs):
        hm = {}
        for n in names:
            b = bounds(recs[n])
            hm[n] = (adv[n], round(b[0]) if b else 0)
        fb.setupHorizontalMetrics(hm)
        fb.setupHorizontalHeader(ascent=SRC["hhea"]["ascent"], descent=SRC["hhea"]["descent"], lineGap=SRC["hhea"]["lineGap"])
        fb.setupNameTable(nameStrings)
        # sample text also as Korean (Windows, ko-KR): a Mac set to Korean looks for a Korean record and
        # otherwise shows its own default sample in the font install window
        fb.font["name"].setName(nameStrings["sampleText"], 19, 3, 1, 0x412)
        # names also as Korean records with the English values, so a Korean Mac shows "Thin", not "얇은체"
        for nid, key in [(1, "familyName"), (2, "styleName"), (4, "fullName"),
                         (16, "typographicFamily"), (17, "typographicSubfamily")]:
            fb.font["name"].setName(nameStrings[key], nid, 3, 1, 0x412)
        fb.setupOS2(
            version=4, usWeightClass=wc, usWidthClass=5, fsType=0, achVendID="NONE",
            sTypoAscender=o2["typoAscender"], sTypoDescender=o2["typoDescender"], sTypoLineGap=o2["typoLineGap"],
            usWinAscent=max(o2["winAscent"], round(yMax)), usWinDescent=max(o2["winDescent"], -round(yMin)),
            sxHeight=o2["xHeight"], sCapHeight=o2["capHeight"], usDefaultChar=0, usBreakChar=32, usMaxContext=2,
            fsSelection=(1 << 6) | ((1 << 7) if o2["useTypoMetrics"] else 0),
            ulCodePageRange1=1 | (1 << 19), ulCodePageRange2=0,  # Latin 1 + Korean Wansung
            **{k: o2[k] for k in ["ySubscriptXSize", "ySubscriptYSize", "ySubscriptXOffset", "ySubscriptYOffset",
                                  "ySuperscriptXSize", "ySuperscriptYSize", "ySuperscriptXOffset", "ySuperscriptYOffset",
                                  "yStrikeoutSize", "yStrikeoutPosition"]},
        )
        fb.setupPost(underlinePosition=SRC["post"]["underlinePosition"], underlineThickness=SRC["post"]["underlineThickness"])
        f = fb.font
        f["head"].fontRevision = float(VERSION)
        f["head"].created = f["head"].modified = STAMP
        f.recalcTimestamp = False
        f["OS/2"].recalcUnicodeRanges(f)
        f["OS/2"].recalcAvgCharWidth(f)
        addOpenTypeFeaturesFromString(f, fea)

    # ── OTF (CFF) ──
    fb = FontBuilder(1000, isTTF=False)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    cs = {}
    for n in names:
        pen = T2CharStringPen(adv[n], None)
        rec_cff[n].replay(pen)
        cs[n] = pen.getCharString()
    h = G["derived"]["h"]
    fb.setupCFF(ps, {"FullName": full, "FamilyName": FAMILY, "Weight": sub, "Notice": COPYRIGHT, "version": VERSION},
                cs, {"BlueValues": [-10, 0, 500, 510, 650, 660, 700, 710], "StdVW": round(p["stem"]), "StdHW": round(h)})
    common(fb, rec_cff)
    otf = os.path.join(OUT, f"{stem_file}.otf")
    fb.save(otf)

    # ── TTF → woff2 ──
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    glyphs = {}
    for n in names:
        tp = TTGlyphPen(None)
        rec_tt[n].replay(tp)  # already quadratic and on the integer grid
        glyphs[n] = tp.glyph()
    fb.setupGlyf(glyphs)
    common(fb, rec_tt)
    fb.font["gasp"] = gasp = __import__("fontTools.ttLib", fromlist=["newTable"]).newTable("gasp")
    gasp.gaspRange = {0xFFFF: 0x000F}
    fb.font.flavor = "woff2"
    woff2 = os.path.join(OUT, f"{stem_file}.woff2")
    fb.save(woff2)
    # also keep a plain TTF for inspection (same glyf data)
    fb.font.flavor = None
    fb.save(os.path.join(HERE, "build", f"{stem_file}.ttf"))

    rb = sorted(kinfo["rebuilt"], key=lambda t: (t[0], t[1]))
    os.makedirs(os.path.join(HERE, "reports"), exist_ok=True)
    with open(os.path.join(HERE, "reports", f"kern-rebuilt-{style}.txt"), "w") as fh:
        fh.write(f"# {style}: kern pairs (from Overused {p['sbMaster']}) that involve the rebuilt e c g y — values copied unchanged\n")
        for a, b, v in rb:
            fh.write(f"{a} {b} {v}\n")
    print(f"{style}: Hangul {kinfo_kr} · {otf} · {woff2} · kern kept {kinfo['kept']} dropped {kinfo['dropped']} · pairs with e/c/g/y {len(rb)} · yMin {yMin:.0f} yMax {yMax:.0f}")


def reversed_contours(rec):
    """RecordingPen value of straight-line contours, each reversed (for the TrueType .notdef)."""
    out, cur = [], []
    for op, args in rec.value:
        if op in ("moveTo", "lineTo"):
            cur.append(args[0])
        elif op == "closePath":
            pts = [cur[0]] + cur[1:][::-1]
            out.append(("moveTo", (pts[0],)))
            out += [("lineTo", (q,)) for q in pts[1:]]
            out.append(("closePath", ()))
            cur = []
    return out


def write_license():
    """fonts/OFL.txt = Overused Grotesk's OFL text with the legacy Sans modification notice added."""
    src = open(os.path.join(HERE, "..", "..", "public", "fonts", "OverusedGrotesk-OFL.txt")).read()
    first, rest = src.split("\n", 1)
    pre = "Copyright (c) 2021, Kil Hyung-jin (https://github.com/orioncactus/pretendard), with Reserved Font Name Pretendard (Hangul glyphs and curly quotes)."
    open(os.path.join(OUT, "OFL.txt"), "w").write(f"{first}\n{pre}\n{MOD}.\n{rest}")


if __name__ == "__main__":
    for style in ["Thin", "Light", "SemiBold"]:
        build(style)
    write_license()
