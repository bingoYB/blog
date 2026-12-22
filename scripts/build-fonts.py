#!/usr/bin/env python3
"""Rebuild the display fonts from Science Gothic (SIL OFL 1.1).

  public/fonts/bingo-grid.woff2   Monospaced title face. Every glyph gets its own
                                  `wdth` value so it fills exactly half a manuscript
                                  square, which lets Latin titles sit on the grid as
                                  plain, selectable text.
  public/fonts/card.woff2         Digits and capitals for the bingo card, variable in
                                  weight (600-900) and width (50-200).
  assets/fonts/og-*.ttf           Static cuts of both for the social cards, because
                                  resvg reads neither WOFF2 nor variable axes.

Only needed when the look of the display type changes; the results are committed.

  pip install fonttools brotli && python3 scripts/build-fonts.py
"""
from pathlib import Path

from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "node_modules/@fontsource-variable/science-gothic/files/science-gothic-latin-standard-normal.woff2"
OUT = ROOT / "public/fonts"
OG = ROOT / "assets/fonts"
GRID_WEIGHT = 790
WIDTHS = [50, 56, 62, 70, 78, 86, 95, 105, 115, 125, 140, 155, 170, 185, 200]
DROP = ("GPOS", "GSUB", "GDEF", "kern", "STAT", "HVAR", "MVAR", "avar", "gvar", "fvar", "DSIG")


def rename(font: TTFont, family: str, style: str) -> None:
    for record in font["name"].names:
        if record.nameID in (1, 16):
            record.string = family
        elif record.nameID == 4:
            record.string = f"{family} {style}"
        elif record.nameID == 6:
            record.string = f"{family.replace(' ', '')}-{style}"


def bounds(font: TTFont, glyph: str):
    glyphs = font.getGlyphSet()
    pen = BoundsPen(glyphs)
    glyphs[glyph].draw(pen)
    return pen.bounds


def build_grid() -> None:
    upm = TTFont(SRC)["head"].unitsPerEm
    advance, target = round(upm * 0.70), round(upm * 0.60)
    fonts = {
        w: instancer.instantiateVariableFont(TTFont(SRC), {"wght": GRID_WEIGHT, "wdth": w, "slnt": 0})
        for w in WIDTHS
    }
    out = fonts[WIDTHS[0]]
    glyphs = {}
    for name in sorted(set(out.getBestCmap().values())):
        # Widest drawing that still fits the target ink width; stems never get stretched.
        width, box = WIDTHS[0], bounds(fonts[WIDTHS[0]], name)
        for w in WIDTHS:
            b = bounds(fonts[w], name)
            if b and b[2] - b[0] <= target:
                width, box = w, b
        pen = TTGlyphPen(None)
        if box:
            ink = box[2] - box[0]
            scale = min(1, advance * 0.96 / ink)
            shift = (advance - ink * scale) / 2 - box[0] * scale
            source = fonts[width].getGlyphSet()
            recording = DecomposingRecordingPen(source)
            source[name].draw(recording)
            recording.replay(TransformPen(pen, (scale, 0, 0, 1, shift, 0)))
        glyphs[name] = pen.glyph()

    glyf, hmtx = out["glyf"], out["hmtx"]
    for name, glyph in glyphs.items():
        glyf[name] = glyph
        glyph.recalcBounds(glyf)
        hmtx[name] = (advance, glyph.xMin if glyph.numberOfContours else 0)
    for name in out.getGlyphOrder():
        if name not in glyphs:
            hmtx[name] = (advance, hmtx[name][1])
    for table in DROP:
        if table in out:
            del out[table]
    out["post"].isFixedPitch = 1
    rename(out, "Bingo Grid", "Black")
    out.flavor = None
    out.save(OG / "og-grid.ttf")
    out.flavor = "woff2"
    out.save(OUT / "bingo-grid.woff2")


def cut_card(axes: dict, family: str, style: str) -> TTFont:
    font = instancer.instantiateVariableFont(TTFont(SRC), {**axes, "slnt": 0})
    options = subset.Options()
    options.layout_features = ["kern"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(text="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ!?×=+/.,-: ")
    subsetter.subset(font)
    rename(font, family, style)
    font.flavor = None
    return font


def build_card() -> None:
    font = cut_card({"wght": (600, 900)}, "Bingo Card", "Variable")
    font.flavor = "woff2"
    font.save(OUT / "card.woff2")
    cut_card({"wght": 780, "wdth": 50}, "Bingo Tall", "Regular").save(OG / "og-tall.ttf")
    cut_card({"wght": 900, "wdth": 138}, "Bingo Wide", "Regular").save(OG / "og-wide.ttf")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    build_grid()
    build_card()
    for name in ("bingo-grid.woff2", "card.woff2"):
        print(name, (OUT / name).stat().st_size, "bytes")
