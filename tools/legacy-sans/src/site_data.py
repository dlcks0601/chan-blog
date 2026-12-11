"""Drawing data for the Collection 'type' page → src/widgets/legacy-sans-artwork/model/outlines.ts

Everything is in font units (1000/em), y up as in the font; the widget flips y when drawing.
  WORD       'legacy' in Light, shaped with kerning: one SVG path + on-curve points per glyph
  SLOTS      per-letter advances at SemiBold (variable font) for the weight wave
             → its own file, src/shared/config/waveSlots.ts (the site logo uses the wave too)
  FIT        install-window sample: font size (in window widths) that makes the widest line fill 823/932

Usage: .venv/bin/python src/site_data.py
"""
import json
import os

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SITE = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(SITE, "src", "widgets", "legacy-sans-artwork", "model", "outlines.ts")
SLOTS_OUT = os.path.join(SITE, "src", "shared", "config", "waveSlots.ts")
HEAD = "// 생성 파일 — tools/legacy-sans/src/site_data.py 가 글꼴에서 뽑는다. 손으로 고치지 않는다.\n"
STYLES = ["Thin", "Light", "SemiBold"]


def font(style):
    return TTFont(os.path.join(HERE, "fonts", f"legacySans-{style}.otf"))


def r(v):
    return round(v, 1)


def outline(gs, name, dx=0):
    """SVG path (y up), on-curve points, bounds, advance."""
    rec = DecomposingRecordingPen(gs)
    gs[name].draw(rec)
    svg = SVGPathPen(gs, ntos=lambda v: f"{v:g}")
    rec.replay(TransformPen(svg, (1, 0, 0, 1, dx, 0)))
    pts = []
    for op, args in rec.value:
        if args:
            x, y = args[-1]
            pts.append([r(x + dx), r(y)])
    bp = BoundsPen(gs)
    gs[name].draw(bp)
    b = bp.bounds
    return {"d": svg.getCommands(), "points": pts,
            "bounds": [r(b[0] + dx), r(b[1]), r(b[2] + dx), r(b[3])], "adv": gs[name].width}


def shape(path, text):
    blob = hb.Blob.from_file_path(path)
    f = hb.Font(hb.Face(blob))
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(f, buf, {"kern": True})
    return buf


def word(style, text):
    path = os.path.join(HERE, "fonts", f"legacySans-{style}.otf")
    t = TTFont(path)
    gs, order = t.getGlyphSet(), t.getGlyphOrder()
    buf, x, out = shape(path, text), 0, []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        g = outline(gs, name, x + pos.x_offset)
        g["char"] = text[info.cluster]
        out.append(g)
        x += pos.x_advance
    return {"glyphs": out, "width": x}


def slots(text, wght=600):
    """Advance of each character (em, kerning included) in the variable font at wght — the weight wave keeps
    every letter in this slot so the line doesn't move while weights change."""
    f = hb.Font(hb.Face(hb.Blob.from_file_path(os.path.join(HERE, "build", "legacysans-VF.ttf"))))
    f.set_variations({"wght": wght})
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(f, buf, {"kern": True})
    out = [0.0] * len(text)
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        out[info.cluster] += pos.x_advance / 1000
    return [round(v, 4) for v in out]


def widest(style, lines):
    path = os.path.join(HERE, "fonts", f"legacySans-{style}.otf")
    return max(sum(p.x_advance for p in shape(path, line).glyph_positions) for line in lines)


def main():
    light = font("Light")
    gl = light.getGlyphSet()

    data = {
        "WORD": word("Light", "legacy"),
    }
    asc = outline(gl, "l")["bounds"][3]
    desc = outline(gl, "y")["bounds"][1]
    data = {"METRICS": {"baseline": 0, "xHeight": light["OS/2"].sxHeight, "cap": light["OS/2"].sCapHeight,
                        "ascender": asc, "descender": desc}, **data}
    kr = {"Thin": "씬", "Light": "라이트", "SemiBold": "세미볼드"}
    data["FIT"] = {}
    for s in STYLES:
        lines = [f"legacy Sans {s}", "ABCDEFGHIJKLMNO", "PQRSTUVWXYZ", "abcdefghijklmnopqrstu",
                 "vwxyz 0123456789", f"레거시 산스 {kr[s]}", "가나다라마바사아", "자차카타파하"]
        data["FIT"][s] = round(823 / 932 * 1000 / widest(s, lines), 5)  # em per window width

    wave = {t: slots(t) for t in ["legacy Sans 레거시 산스", "legacy"]}
    with open(SLOTS_OUT, "w") as f:
        f.write(HEAD + "// 굵기 물결의 글자 칸 폭 — 가변 글꼴 SemiBold 의 글자 폭(em). 굵기가 바뀌어도 줄이 움직이지 않게 칸을 고정한다.\n\n")
        f.write(f"export const SLOTS = {json.dumps(wave, ensure_ascii=False)} as const;\n\n")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        f.write(HEAD)
        f.write("// 단위는 글꼴 단위(1em = 1000), y 는 위가 + (그릴 때 뒤집는다).\n\n")
        for k, v in data.items():
            f.write(f"export const {k} = {json.dumps(v, ensure_ascii=False)} as const;\n\n")
    print(OUT, os.path.getsize(OUT) // 1024, "KB", data["FIT"])


if __name__ == "__main__":
    main()
