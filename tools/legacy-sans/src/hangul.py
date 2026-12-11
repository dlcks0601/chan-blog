"""Hangul for legacy Sans: Pretendard's Hangul, unchanged in shape, fitted to legacy Sans.

Like eyes Sans pairs its own Latin with Pretendard's Hangul, legacy Sans keeps Pretendard's outlines
and only fits three things to the Latin:
  size    — Hangul height ÷ cap height stays Pretendard's: scale = legacy cap / Pretendard cap (0.651 / 0.707)
  place   — raised by RAISE units, so Hangul sits a little higher, like Apple SD Gothic Neo (measured, not copied)
  weight  — the Pretendard instance whose Hangul vertical stem (ㅣ of 이), after scaling, relates to the
            legacy Sans stem the way Pretendard's own Hangul stem relates to its Latin `l` at that weight

Source: Pretendard Variable 1.3.9 (OFL, Reserved Font Name "Pretendard"). Set PRETENDARD_VF to its path;
the default is the Homebrew cask (`brew install --cask font-pretendard`).
"""
import os

import pathops
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

PRETENDARD_VF = os.environ.get(
    "PRETENDARD_VF", "/opt/homebrew/Caskroom/font-pretendard/1.3.9/public/variable/PretendardVariable.ttf")
CAP = 651          # legacy Sans cap height (units of 1000)
RAISE = 16         # Hangul lift, units of 1000
# every Hangul syllable + compatibility jamo + halfwidth-free symbols Korean text commonly needs
CODEPOINTS = list(range(0xAC00, 0xD7A4)) + list(range(0x3131, 0x318F)) + [0x3001, 0x3002, 0x300C, 0x300D, 0x300E, 0x300F]
# curly quotes also come from Pretendard (slanted strokes read better next to Hangul than comma shapes);
# they replace the Latin glyphs of the same name and sit on the Latin cap line (no RAISE)
QUOTES = {0x2018: "quoteleft", 0x2019: "quoteright", 0x201C: "quotedblleft", 0x201D: "quotedblright"}

COPYRIGHT = ("Hangul and curly quotes: Pretendard, Copyright (c) 2021, Kil Hyung-jin (https://github.com/orioncactus/pretendard), "
             "with Reserved Font Name Pretendard; Hangul glyphs from Noto Sans CJK (Source Han Sans)")


def _source():
    if not os.path.exists(PRETENDARD_VF):
        raise SystemExit(f"Pretendard Variable not found at {PRETENDARD_VF}. "
                         "Install it (brew install --cask font-pretendard) or set PRETENDARD_VF.")
    return PRETENDARD_VF


def _instance(wght):
    return instancer.instantiateVariableFont(TTFont(_source()), {"wght": wght})


def _bounds(gs, name, pick=None):
    rec = DecomposingRecordingPen(gs); gs[name].draw(rec)
    contours, cur = [], []
    for op, args in rec.value:
        cur.append((op, args))
        if op in ("closePath", "endPath"):
            contours.append(cur); cur = []
    boxes = []
    for c in contours:
        bp = BoundsPen(None)
        r = RecordingPen(); r.value = c; r.replay(bp)
        boxes.append(bp.bounds)
    return boxes


def _stems(f):
    """(Hangul ㅣ stem, Latin l stem) of an instance, in em."""
    gs, cm, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    hb = max(_bounds(gs, cm[ord("이")]), key=lambda b: b[0])  # rightmost contour of 이 = ㅣ
    lb = _bounds(gs, cm[ord("l")])[0]
    return (hb[2] - hb[0]) / upm, (lb[2] - lb[0]) / upm


_PROBE = None


def _probe(wght):
    """Instance of a two-glyph subset (이, l) — fast enough to bisect on."""
    global _PROBE
    if _PROBE is None:
        from fontTools import subset
        f = TTFont(_source())
        s = subset.Subsetter(subset.Options(layout_features=[], name_IDs=["*"], notdef_outline=True))
        s.populate(unicodes=[ord("이"), ord("l")]); s.subset(f)
        _PROBE = f
    import copy
    return instancer.instantiateVariableFont(copy.deepcopy(_PROBE), {"wght": wght})


def solve_weight(latin_stem, scale):
    """Pretendard wght whose scaled Hangul stem = latin_stem × (Pretendard Hangul/Latin stem ratio at that wght)."""
    lo, hi = 45.0, 930.0
    for _ in range(24):
        mid = (lo + hi) / 2
        h, l = _stems(_probe(mid))
        if h * scale * 1000 < latin_stem * (h / l):
            lo = mid
        else:
            hi = mid
    return round((lo + hi) / 2, 1)


def glyphs(latin_stem):
    """{glyph name: (RecordingPen outline in 1000 units, advance, codepoint)} plus the chosen wght."""
    probe = TTFont(_source())
    upm = probe["head"].unitsPerEm
    cap = probe["OS/2"].sCapHeight / upm * 1000
    scale = CAP / cap                       # relative to 1000 units
    k = scale * 1000 / upm                  # source units → output units
    wght = solve_weight(latin_stem, scale)
    f = _instance(wght)
    gs, cm = f.getGlyphSet(), f.getBestCmap()
    out = {}
    for cp in CODEPOINTS + list(QUOTES):
        if cp not in cm:
            continue
        src = cm[cp]
        path = pathops.Path()
        lift = 0 if cp in QUOTES else RAISE
        gs[src].draw(TransformPen(_DecomposeInto(gs, path.getPen()), (k, 0, 0, k, 0, lift)))
        rec = RecordingPen(); path.draw(rec)
        out[QUOTES.get(cp, f"uni{cp:04X}")] = (rec, round(gs[src].width * k), cp)
    return out, {"wght": wght, "scale": round(scale, 4), "raise": RAISE, "count": len(out)}


class _DecomposeInto(DecomposingRecordingPen):
    """Decompose components while drawing straight into another pen."""
    def __init__(self, gs, pen):
        super().__init__(gs); self._pen = pen

    def moveTo(self, p): self._pen.moveTo(p)
    def lineTo(self, p): self._pen.lineTo(p)
    def qCurveTo(self, *pts): self._pen.qCurveTo(*pts)
    def curveTo(self, *pts): self._pen.curveTo(*pts)
    def closePath(self): self._pen.closePath()
    def endPath(self): self._pen.endPath()
