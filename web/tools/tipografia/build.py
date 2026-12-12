"""Construye la tipografía «Maniobra» (src/fonts/Maniobra.woff2).

Itálica sólida de fantasía: troncos macizos, trazos finos que contrastan y remates
afilados como hojas. La L mayúscula es la inicial del título (su tronco sale por debajo
como una hoja) y el carácter U+E000 es la A que lo cierra, con la misma hoja en espejo.
Las minúsculas son iguales a las mayúsculas, salvo la L, que va sin hoja.

Uso (en un entorno de Python aparte):
  pip install fonttools brotli skia-pathops
  python build.py
"""

from pathlib import Path

import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

OUT = Path(__file__).resolve().parents[2] / "src" / "fonts" / "Maniobra.woff2"
CAP = 700
SIDE = 6  # aire a cada lado de la letra
Z = 4  # unidades reales por unidad de diseño (curvas más limpias)

SLANT = 0.25  # inclinación: cuánto avanza x por cada unidad de alto


# ---------- Formas ----------


def shape(d, *holes):
    """Forma escrita como trazado SVG (con la y hacia arriba), menos sus huecos."""
    out = pathops.Path()
    parse_path(d, out.getPen())
    for h in holes:
        out = pathops.op(out, shape(h), pathops.PathOp.DIFFERENCE)
    return out


def ellipse(cx, cy, rx, ry):
    k = 0.5523
    return (
        f"M{cx + rx} {cy} C{cx + rx} {cy + ry * k} {cx + rx * k} {cy + ry} {cx} {cy + ry} "
        f"C{cx - rx * k} {cy + ry} {cx - rx} {cy + ry * k} {cx - rx} {cy} "
        f"C{cx - rx} {cy - ry * k} {cx - rx * k} {cy - ry} {cx} {cy - ry} "
        f"C{cx + rx * k} {cy - ry} {cx + rx} {cy - ry * k} {cx + rx} {cy} Z"
    )


def diamond(x, y, r=74, k=0.46):
    """Rombo de lados cóncavos: el marco de la gema."""
    out = pathops.Path()
    pen = out.getPen()
    tips = [(x + r, y), (x, y + r * 1.25), (x - r, y), (x, y - r * 1.25)]
    pen.moveTo(tips[0])
    for i in range(4):
        a, b = tips[i], tips[(i + 1) % 4]
        pen.curveTo(
            (x + (a[0] - x) * k + (b[0] - x) * 0.10, y + (a[1] - y) * k + (b[1] - y) * 0.10),
            (x + (b[0] - x) * k + (a[0] - x) * 0.10, y + (b[1] - y) * k + (a[1] - y) * 0.10),
            b,
        )
    pen.closePath()
    return out


# ---------- Piezas que se repiten (x = borde izquierdo del tronco) ----------


def stem(x, w=150, tl=78, tr=0, bl=66, br=66, y0=0, y1=700):
    """Tronco macizo. Cada remate es una cuña afilada; 0 = sin remate en esa esquina."""
    r = x + w
    d = f"M{x - tl} {y1} L{r + tr} {y1} "
    d += f"Q{r + tr * 0.25} {y1 - 14} {r} {y1 - tr * 0.8} L{r} {y0 + br * 0.8} " if tr else f"L{r} {y0 + br * 0.8} "
    d += f"Q{r + br * 0.25} {y0 + 14} {r + br} {y0} L{x - bl} {y0} Q{x - bl * 0.25} {y0 + 14} {x} {y0 + bl * 0.8} "
    d += f"L{x} {y1 - tl * 0.95} Z"
    return shape(d)


def arm_top(x, x2):
    """Brazo superior que termina en una hoja hacia abajo."""
    return shape(f"M{x} 700 L{x2} 700 L{x2 - 6} 492 Q{x2 - 44} 606 {x2 - 108} 628 L{x} 628 Z")


def arm_bottom(x, x2):
    return shape(f"M{x} 0 L{x2 - 34} 0 L{x2 + 24} 214 Q{x2 - 42} 96 {x2 - 118} 72 L{x} 72 Z")


def arm_mid(x, x2, y=356):
    """Brazo medio con doble punta."""
    return shape(
        f"M{x} {y + 34} L{x2 - 84} {y + 34} Q{x2 - 34} {y + 44} {x2} {y + 132} L{x2} {y - 132} Q{x2 - 34} {y - 44} {x2 - 84} {y - 34} L{x} {y - 34} Z"
    )


def foot(x, w, l=62, r=62):
    """Pie en cuña para patas delgadas."""
    return shape(f"M{x - l} 0 L{x + w + r} 0 Q{x + w + 8} 12 {x + w} 62 L{x} 62 Q{x - 8} 12 {x - l} 0 Z")


def head(x, w, l=62, r=62):
    return shape(f"M{x - l} 700 L{x + w + r} 700 Q{x + w + 8} 688 {x + w} 638 L{x} 638 Q{x - 8} 688 {x - l} 700 Z")


# ---------- Letras: nombre -> (ancho, piezas), dibujadas derechas; SLANT las inclina ----------

G = {}

_a = [
    shape("M62 40 L330 776 L372 640 L124 40 Z"),
    shape("M330 776 L566 40 L416 40 L262 500 Z"),
    foot(62, 62, 72, 66),
    shape("M150 158 L420 158 L400 224 L170 224 Z"),
]
G["A"] = (610, [*_a, foot(416, 150, 58, 62)])
# La A que cierra el título: su pierna se prolonga en hoja.
G["A.fin"] = (610, [*_a, shape("M492 270 C540 100 640 -120 900 -300 C650 -232 480 -120 400 90 L346 250 Z")])
_b = "M150 700 L306 700 C470 700 528 628 528 540 C528 452 462 400 384 376 C508 360 584 292 584 198 C584 66 470 0 300 0 L150 0 Z"
G["B"] = (
    600,
    [
        stem(80, br=0),
        shape(
            _b,
            "M230 634 L284 634 C350 634 374 590 374 526 C374 452 324 408 230 400 Z",
            "M230 338 L290 338 C384 330 424 276 424 202 C424 120 376 66 290 66 L230 66 Z",
        ),
    ],
)
G["C"] = (
    590,
    [
        shape(
            "M562 706 L552 478 C512 590 440 648 354 648 C248 648 190 540 190 366 C190 186 272 78 392 78 C462 78 522 112 580 186 "
            "C542 60 440 -15 318 -15 C136 -15 20 130 20 340 C20 562 152 715 340 715 C420 715 478 700 516 664 Z"
        )
    ],
)
G["D"] = (
    660,
    [
        stem(80, br=0),
        shape("M150 700 L306 700 C528 700 640 560 640 360 C640 140 498 0 290 0 L150 0 Z", "M230 632 L288 632 C414 632 470 520 470 350 C470 170 402 68 282 68 L230 68 Z"),
    ],
)
G["E"] = (510, [stem(80, br=0), arm_top(200, 494), arm_mid(200, 420), arm_bottom(200, 496)])
G["F"] = (480, [stem(80), arm_top(200, 494), arm_mid(200, 430, 340)])
G["G"] = (
    660,
    [
        shape(
            "M562 706 L552 478 C512 590 440 648 354 648 C248 648 190 540 190 366 C190 160 262 54 372 54 C410 54 436 62 452 78 "
            "L452 240 Q444 300 388 316 L650 316 Q606 300 602 240 L602 60 C520 8 430 -15 330 -15 C136 -15 20 130 20 340 "
            "C20 562 152 715 340 715 C420 715 478 700 516 664 Z"
        )
    ],
)
G["H"] = (720, [stem(80, tr=50), stem(500, tl=60, tr=60), shape("M200 322 L540 322 L540 392 L200 392 Z")])
G["I"] = (310, [stem(80, tr=60)])
G["J"] = (340, [stem(110, tr=60, bl=0, br=0, y0=150), shape("M110 200 C112 20 60 -90 -90 -190 C120 -150 262 -30 260 200 Z")])
G["K"] = (
    650,
    [
        stem(80, tr=50),
        shape("M220 320 L476 640 L552 640 L240 250 Z"),
        head(480, 60, 70, 70),
        shape("M260 372 L386 452 L560 96 Q600 20 664 0 L470 0 Q440 0 420 40 Z"),
    ],
)
# La L mayúscula es la inicial del título: el tronco atraviesa la base y sale como hoja.
_blade = shape("M80 260 C72 30 10 -160 -170 -330 C50 -262 160 -130 196 0 L230 260 Z")
G["L"] = (470, [stem(80, tr=60, bl=0, br=0), _blade, arm_bottom(200, 474)])
G["l"] = (470, [stem(80, tr=60, br=0), arm_bottom(200, 464)])
G["M"] = (
    800,
    [
        shape("M62 40 L122 40 L172 600 L110 660 Z"),
        foot(62, 60, 70, 62),
        shape("M18 700 L262 700 L440 180 L384 -30 L116 620 Z"),
        shape("M384 -30 L650 640 L590 700 L372 150 Z"),
        shape("M572 700 L760 700 Q734 688 728 640 L728 40 L578 40 L578 660 Z"),
        foot(578, 150, 58, 62),
    ],
)
G["N"] = (
    680,
    [
        shape("M72 40 L132 40 L132 640 L72 640 Z"),
        foot(72, 60, 66, 66),
        shape("M4 700 L238 700 L606 130 L606 -30 L548 -30 L90 640 Z"),
        shape("M546 -30 L606 -30 L606 660 L546 660 Z"),
        head(546, 60, 70, 66),
    ],
)
# El hueco es una almendra en punta: un ojo de canto.
_o = shape(ellipse(335, 350, 318, 366), "M404 654 C524 560 500 190 266 46 C146 140 170 510 404 654 Z")
G["O"] = (670, [_o])
G["P"] = (560, [stem(80), shape("M150 700 L306 700 C480 700 552 616 552 502 C552 372 450 290 262 286 L230 350 C340 354 392 412 392 506 C392 590 362 634 286 634 L150 634 Z")])
G["Q"] = (670, [_o, shape("M330 90 C440 90 500 -110 760 -190 C560 -210 400 -130 270 20 Z")])
G["R"] = (
    620,
    [
        stem(80),
        shape("M150 700 L306 700 C474 700 544 622 544 520 C544 414 456 350 340 330 L230 320 L230 388 C336 394 386 440 386 520 C386 596 358 634 286 634 L150 634 Z"),
        shape("M262 356 L430 344 C440 190 506 44 652 0 L500 0 C368 0 320 90 306 200 C298 270 290 310 262 356 Z"),
    ],
)
G["S"] = (
    520,
    [
        shape(
            "M466 706 L452 496 C412 600 350 652 276 652 C214 652 176 620 176 572 C176 512 240 482 322 440 C430 386 496 320 496 214 "
            "C496 74 386 -15 236 -15 C164 -15 112 2 72 36 L30 -8 L34 232 C78 112 146 50 230 50 C302 50 344 84 344 138 "
            "C344 200 284 232 200 276 C96 330 36 396 36 494 C36 626 140 715 280 715 C346 715 392 698 424 666 Z"
        )
    ],
)
G["T"] = (590, [stem(220, tl=0), arm_top(300, 584), shape("M300 700 L10 700 L2 492 Q50 606 120 628 L300 628 Z")])
G["U"] = (
    680,
    [
        shape("M74 660 L74 240 C74 70 176 -15 336 -15 C502 -15 606 74 606 246 L606 660 L546 660 L546 246 C546 124 486 66 386 66 C286 66 224 122 224 244 L224 660 Z"),
        head(74, 150, 70, 60),
        head(546, 60, 68, 66),
    ],
)
G["V"] = (640, [shape("M48 660 L214 660 L372 210 L322 -30 Z"), shape("M322 -30 L590 660 L526 660 L356 200 Z"), head(48, 166, 60, 56), head(520, 62, 66, 66)])
G["W"] = (
    960,
    [
        shape("M48 660 L208 660 L340 210 L296 -30 Z"), shape("M296 -30 L508 660 L440 660 L322 200 Z"),
        shape("M396 660 L556 660 L690 210 L646 -30 Z"), shape("M646 -30 L906 660 L842 660 L676 200 Z"),
        head(48, 160, 60, 56), head(396, 160, 50, 56), head(838, 62, 66, 66),
    ],
)
G["X"] = (640, [shape("M60 670 L236 670 L594 30 L416 30 Z"), shape("M70 30 L136 30 L568 670 L502 670 Z"), head(60, 172, 58, 50), head(500, 64, 64, 64), foot(74, 62, 66, 66), foot(420, 172, 50, 60)])
G["Y"] = (610, [stem(230, y1=330, tl=0), shape("M44 660 L212 660 L380 330 L380 280 L230 280 Z"), shape("M380 330 L556 660 L490 660 L320 340 Z"), head(44, 168, 58, 52), head(486, 64, 66, 66)])
G["Z"] = (560, [shape("M552 700 L70 700 L34 492 Q84 606 160 630 L350 630 L10 0 L510 0 L568 214 Q500 96 410 70 L206 70 Z")])

G["zero"] = (560, [shape(ellipse(280, 350, 262, 366), "M336 656 C444 560 420 190 224 44 C116 140 140 510 336 656 Z")])
G["one"] = (360, [stem(130, tl=0), shape("M130 700 L130 590 L20 540 L24 576 Q150 620 210 700 Z")])
G["two"] = (520, [shape("M30 480 C50 630 150 715 280 715 C416 715 496 640 496 524 C496 400 380 280 230 120 L370 120 Q450 126 506 230 L478 0 L16 0 C200 220 336 380 336 516 C336 596 296 640 232 640 C150 640 80 590 30 480 Z")])
G["three"] = (500, [shape("M40 520 C70 640 150 715 266 715 C394 715 462 650 462 556 C462 470 406 412 330 384 C426 366 484 300 484 208 C484 70 372 -15 220 -15 C130 -15 60 14 14 70 L36 170 C80 90 136 52 204 52 C282 52 326 104 326 190 C326 284 270 330 160 330 L176 396 C264 406 308 456 308 536 C308 602 276 640 220 640 C146 640 86 596 40 520 Z")])
G["four"] = (560, [shape("M310 60 L310 190 L14 190 L420 715 L460 715 L460 262 L546 262 L520 190 L460 190 L460 60 Z", "M310 262 L310 478 L146 262 Z"), foot(310, 150, 56, 56)])
G["five"] = (500, [shape("M90 700 L440 700 L484 760 L440 570 L150 570 L140 440 C340 450 478 380 478 224 C478 76 360 -15 208 -15 C124 -15 54 14 12 66 L34 168 C76 90 130 52 194 52 C276 52 322 108 322 196 C322 310 230 356 70 340 Z")])
G["six"] = (540, [shape("M480 715 C200 660 30 480 30 250 C30 80 130 -15 280 -15 C420 -15 512 74 512 210 C512 340 430 424 310 424 C270 424 232 414 206 396 C236 520 330 630 480 680 Z", "M194 330 C214 348 238 356 266 356 C326 356 358 304 358 204 C358 104 330 50 280 50 C222 50 188 112 188 220 C188 262 190 300 194 330 Z")])
G["seven"] = (500, [shape("M506 700 L60 700 L24 480 Q70 580 150 590 L350 590 L80 0 L250 0 Z")])
G["eight"] = (540, [shape(ellipse(270, 530, 206, 184), "M304 662 C390 600 360 450 250 400 C150 450 180 600 304 662 Z"), shape(ellipse(270, 196, 246, 210), "M310 356 C420 280 390 110 240 46 C130 120 160 290 310 356 Z")])
G["nine"] = (540, [shape("M60 -15 C340 40 510 220 510 450 C510 620 410 715 260 715 C120 715 28 626 28 490 C28 360 110 276 230 276 C270 276 308 286 334 304 C304 180 210 70 60 20 Z", "M346 370 C326 352 302 344 274 344 C214 344 182 396 182 496 C182 596 210 650 260 650 C318 650 352 588 352 480 C352 438 350 400 346 370 Z")])

G["period"] = (190, [diamond(95, 66, 70)])
G["comma"] = (190, [diamond(95, 66, 70), shape("M150 60 C140 -40 90 -100 10 -140 C60 -80 70 -30 60 40 Z")])
G["colon"] = (190, [diamond(95, 80, 70), diamond(95, 420, 70)])
G["periodcentered"] = (230, [diamond(115, 340, 78)])
G["hyphen"] = (320, [shape("M10 300 L300 300 L320 384 L30 384 Z")])
G["exclam"] = (230, [shape("M30 715 L200 715 L130 230 L100 230 Z"), diamond(115, 70, 72)])
G["question"] = (470, [shape("M30 500 C60 640 140 715 250 715 C380 715 450 640 450 530 C450 400 300 360 250 220 L214 220 C200 360 300 410 300 530 C300 602 270 640 214 640 C140 640 80 590 30 500 Z"), diamond(225, 70, 72)])
G["copyright"] = (
    720,
    [
        shape(ellipse(360, 350, 346, 360), ellipse(360, 350, 282, 298)),
        shape("M508 520 L500 420 C480 470 440 496 392 496 C330 496 300 440 300 350 C300 256 340 204 404 204 C444 204 480 220 512 258 C490 176 430 140 356 140 C254 140 186 220 186 344 C186 470 262 560 370 560 C416 560 450 548 478 524 Z"),
    ],
)

ACCENT = {"Aacute": ("A", 330), "Eacute": ("E", 260), "Iacute": ("I", 155), "Oacute": ("O", 330), "Uacute": ("U", 320)}
for name, (base, x) in ACCENT.items():
    width, parts = G[base]
    G[name] = (width, [*parts, shape(f"M{x - 50} 780 L{x + 20} 950 L{x + 170} 950 L{x - 20} 780 Z")])
G["Ntilde"] = (G["N"][0], [*G["N"][1], shape("M180 780 C210 900 290 910 350 870 C410 836 450 850 480 900 C470 790 400 750 330 796 C270 834 220 830 180 780 Z")])

CMAP = {c: c for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ"}
CMAP |= dict(zip("0123456789", ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]))
CMAP |= {".": "period", ",": "comma", ":": "colon", "·": "periodcentered", "-": "hyphen", "!": "exclam", "?": "question", "©": "copyright"}
CMAP |= {"Á": "Aacute", "É": "Eacute", "Í": "Iacute", "Ó": "Oacute", "Ú": "Uacute", "Ñ": "Ntilde"}
# Una sola caja: las minúsculas usan la misma forma.
CMAP |= {c.lower(): g for c, g in list(CMAP.items()) if c.isalpha()} | {"l": "l", "\ue000": "A.fin"}


def build():
    order = [".notdef", "space", *G]
    glyphs = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}
    metrics = {".notdef": (400 * Z, 0), "space": (230 * Z, 0)}
    for name, (width, parts) in G.items():
        acc = pathops.Path()
        for p in parts:
            acc = pathops.op(acc, p, pathops.PathOp.UNION, fix_winding=True)
        tt = TTGlyphPen(None)

        class Shift:
            """Inclina la letra sobre su centro y le deja aire a los lados."""

            def __init__(self, pen):
                self.pen = pen

            def __getattr__(self, op):
                fn = getattr(self.pen, op)
                return lambda *pts: fn(*[((x + SIDE + (y - CAP / 2) * SLANT) * Z, y * Z) for x, y in pts])

        acc.draw(Shift(Cu2QuPen(tt, 0.8, reverse_direction=True)))
        g = tt.glyph()
        glyphs[name] = g
        metrics[name] = ((width + SIDE * 2) * Z, 0)

    fb = FontBuilder(1000 * Z, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({32: "space", 160: "space", **{ord(c): g for c, g in CMAP.items()}})
    fb.setupGlyf(glyphs)
    table = fb.font["glyf"]
    fb.setupHorizontalMetrics({n: (w, getattr(table[n], "xMin", 0)) for n, (w, _) in metrics.items()})
    fb.setupHorizontalHeader(ascent=980 * Z, descent=-380 * Z)
    fb.setupNameTable({"familyName": "Maniobra", "styleName": "Regular", "uniqueFontIdentifier": "Maniobra-1.0", "fullName": "Maniobra", "psName": "Maniobra-Regular", "version": "Version 1.000"})
    fb.setupOS2(sTypoAscender=980 * Z, sTypoDescender=-380 * Z, sTypoLineGap=0, usWinAscent=980 * Z, usWinDescent=380 * Z, sCapHeight=CAP * Z, sxHeight=CAP * Z)
    fb.setupPost()
    kern = "\n".join(
        f"pos {a} {b} {v * Z};"
        for a, b, v in [
            ("L", "A", 66), ("l", "A", -56), ("l", "T", -90), ("l", "V", -80), ("T", "A", -80), ("A", "T", -60),
            ("A", "V", -70), ("V", "A", -80), ("P", "A", -90), ("F", "A", -80), ("R", "T", -20), ("A", "C", -24),
            ("A", "O", -20), ("O", "A", -20), ("V", "zero", -30), ("R", "A", -10), ("R", "A.fin", -10),
        ]
    )
    fb.addOpenTypeFeatures("feature kern { " + kern + " } kern;")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    fb.font.flavor = "woff2"
    fb.save(OUT)
    print(OUT, OUT.stat().st_size, "bytes,", len(order), "glifos")


if __name__ == "__main__":
    build()
