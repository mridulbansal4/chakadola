"""Zero-dependency pure-Python PDF 1.4 builder with Core-14 AFM metrics for Unstop #1849206."""

from __future__ import annotations

import re
from pathlib import Path

A4: tuple[float, float] = (595.0, 842.0)
SLIDE_16_9: tuple[float, float] = (960.0, 540.0)
Color = tuple[float, float, float]
_SYM_SUBS = (
    ("\u2194", "<->"), ("\u2192", "->"), ("\u2190", "<-"), ("\u2264", "<="), ("\u2265", ">="),
    ("\u00d7", "x"), ("\u00b1", "+/-"), ("\u0394", "Delta-"), ("\u00b5", "u"), ("\u03bc", "u"),
    ("\u2318", "Cmd+"), ("\u2248", "~"), ("\u2260", "!="), ("\u00a0", " "),
)

# Exact Adobe Core-14 AFM advance widths (1/1000 em) for Helvetica (/F1) and Helvetica-Bold (/F2).
_AFM_F1: dict[str, int] = {
    " ": 278, "!": 278, '"': 355, "#": 556, "$": 556, "%": 889, "&": 667, "'": 191, "(": 333, ")": 333,
    "*": 389, "+": 584, ",": 278, "-": 333, ".": 278, "/": 278, ":": 278, ";": 278, "<": 584, "=": 584,
    ">": 584, "?": 556, "@": 1015, "A": 667, "B": 667, "C": 722, "D": 722, "E": 667, "F": 611, "G": 778,
    "H": 722, "I": 278, "J": 500, "K": 667, "L": 556, "M": 833, "N": 722, "O": 778, "P": 667, "Q": 778,
    "R": 722, "S": 667, "T": 611, "U": 722, "V": 667, "W": 944, "X": 667, "Y": 611, "Z": 611, "[": 278,
    "\\": 278, "]": 278, "^": 469, "_": 556, "a": 556, "b": 556, "c": 500, "d": 556, "e": 556, "f": 278,
    "g": 556, "h": 556, "i": 222, "j": 222, "k": 500, "l": 222, "m": 833, "n": 556, "o": 556, "p": 556,
    "q": 556, "r": 333, "s": 500, "t": 278, "u": 556, "v": 500, "w": 722, "x": 500, "y": 500, "z": 500,
    "{": 334, "|": 260, "}": 334, "~": 584, "\u2022": 350, "\u2013": 556, "\u2014": 1000, "\u00b7": 278,
    "\u2018": 222, "\u2019": 222, "\u201c": 333, "\u201d": 333, "\u00b0": 400,
    **{str(d): 556 for d in range(10)},
}
_AFM_F2: dict[str, int] = {
    **_AFM_F1, "!": 333, '"': 474, "&": 722, "'": 238, ":": 333, ";": 333, "?": 611, "@": 975,
    "A": 722, "B": 722, "J": 556, "K": 722, "L": 611, "[": 333, "]": 333, "^": 584, "b": 611, "c": 556,
    "d": 611, "f": 333, "g": 611, "h": 611, "i": 278, "j": 278, "k": 556, "l": 278, "m": 889, "n": 611,
    "o": 611, "p": 611, "q": 611, "r": 389, "s": 556, "t": 333, "u": 611, "v": 556, "w": 778, "x": 556,
    "y": 556, "{": 389, "|": 280, "}": 389, "\u2018": 278, "\u2019": 278, "\u201c": 500, "\u201d": 500,
}


def clean_text(text: str) -> str:
    s = re.sub(r"\u20b9\s*", "Rs. ", text).replace("`", "")
    for src, dst in _SYM_SUBS:
        s = s.replace(src, dst)
    return "".join(ch for ch in s if ord(ch) < 128 or ch in "\u2022\u2013\u2014\u00b7\u2018\u2019\u201c\u201d\u00b0")


def escape_pdf(text: str) -> str:
    out: list[str] = []
    for b in clean_text(text).encode("cp1252", errors="ignore"):
        ch = "\\" + chr(b) if b in (0x5C, 0x28, 0x29) else (chr(b) if 32 <= b <= 126 else f"\\{b:03o}")
        out.append(ch)
    return "".join(out)


def est_width(text: str, size: float, font: str = "F1") -> float:
    s = clean_text(text)
    if font == "F3":
        return len(s) * size * 0.600
    tbl, fallback = (_AFM_F2, 611) if font == "F2" else (_AFM_F1, 556)
    return sum(tbl.get(c, fallback) for c in s) * size * 0.001


def wrap_text(text: str, max_w: float, size: float, font: str = "F1") -> list[str]:
    lines: list[str] = []
    for para in clean_text(text).split("\n"):
        words = para.split()
        if not words:
            lines.append("")
            continue
        cur = words[0]
        for w in words[1:]:
            if est_width(f"{cur} {w}", size, font) <= max_w:
                cur = f"{cur} {w}"
            else:
                lines.append(cur)
                cur = w
        lines.append(cur)
    return lines


class Page:
    """Top-down coordinate canvas (x right, y down from top-left; units in PDF points)."""

    def __init__(self, size: tuple[float, float]) -> None:
        self.w, self.h, self.ops = size[0], size[1], []

    def rect(self, x: float, y: float, w: float, h: float, fill: Color | None = None,
             stroke: Color | None = None, line_w: float = 0.6) -> None:
        cmd = "B" if (fill and stroke) else ("f" if fill else "S")
        f_op = f"{fill[0]:.3f} {fill[1]:.3f} {fill[2]:.3f} rg " if fill else ""
        s_op = f"{stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG " if stroke else ""
        self.ops.append(f"q {line_w:.2f} w {f_op}{s_op}{x:.2f} {self.h - y - h:.2f} {w:.2f} {h:.2f} re {cmd} Q")

    def line(self, x1: float, y1: float, x2: float, y2: float,
             color: Color = (0.88, 0.88, 0.88), width: float = 0.6) -> None:
        c = f"{color[0]:.3f} {color[1]:.3f} {color[2]:.3f}"
        self.ops.append(f"q {width:.2f} w {c} RG {x1:.2f} {self.h - y1:.2f} m {x2:.2f} {self.h - y2:.2f} l S Q")

    def circle(self, cx: float, cy: float, r: float, fill: Color | None = None,
               stroke: Color | None = None, line_w: float = 1.0) -> None:
        py, k, cmd = self.h - cy, 0.55228475 * r, ("B" if (fill and stroke) else ("f" if fill else "S"))
        f_op = f"{fill[0]:.3f} {fill[1]:.3f} {fill[2]:.3f} rg " if fill else ""
        s_op = f"{stroke[0]:.3f} {stroke[1]:.3f} {stroke[2]:.3f} RG " if stroke else ""
        self.ops.append(
            f"q {line_w:.2f} w {f_op}{s_op}{cx + r:.2f} {py:.2f} m "
            f"{cx + r:.2f} {py + k:.2f} {cx + k:.2f} {py + r:.2f} {cx:.2f} {py + r:.2f} c "
            f"{cx - k:.2f} {py + r:.2f} {cx - r:.2f} {py + k:.2f} {cx - r:.2f} {py:.2f} c "
            f"{cx - r:.2f} {py - k:.2f} {cx - k:.2f} {py - r:.2f} {cx:.2f} {py - r:.2f} c "
            f"{cx + k:.2f} {py - r:.2f} {cx + r:.2f} {py - k:.2f} {cx + r:.2f} {py:.2f} c {cmd} Q"
        )

    def eye_emblem(self, cx: float, cy: float, r: float = 8.0) -> None:
        self.circle(cx, cy, r, fill=(1.0, 1.0, 1.0), stroke=(0.851, 0.220, 0.118), line_w=1.3)
        self.circle(cx, cy, r * 0.56, fill=(0.122, 0.122, 0.122))
        self.circle(cx, cy, r * 0.22, fill=(0.980, 0.976, 0.976))

    def text(self, x: float, y: float, txt: str, size: float = 10.0,
             font: str = "F1", color: Color = (0.12, 0.12, 0.12)) -> None:
        c, py = f"{color[0]:.3f} {color[1]:.3f} {color[2]:.3f}", self.h - y
        self.ops.append(f"BT /{font} {size:.2f} Tf {c} rg 1 0 0 1 {x:.2f} {py:.2f} Tm ({escape_pdf(txt)}) Tj ET")

    def draw_wrapped(self, x: float, y: float, txt: str, max_w: float, size: float = 9.5, font: str = "F1",
                     leading: float = 13.5, color: Color = (0.12, 0.12, 0.12), bullet: str | None = None) -> float:
        indent = (size * 1.15) if bullet else 0.0
        for idx, ln in enumerate(wrap_text(txt, max_w - indent, size, font)):
            if idx == 0 and bullet:
                self.text(x, y, bullet, size=size, font="F2", color=color)
            if ln:
                self.text(x + indent, y, ln, size=size, font=font, color=color)
            y += leading
        return y

    def draw_footer(self, left: str, right: str, y: float, rule_color: Color = (0.90, 0.90, 0.90),
                    text_color: Color = (0.34, 0.36, 0.38), margin_x: float = 40.0) -> None:
        self.line(margin_x, y - 11.0, self.w - margin_x, y - 11.0, color=rule_color, width=0.5)
        self.text(margin_x, y, left, size=8.0, font="F1", color=text_color)
        self.text(self.w - margin_x - est_width(right, 8.0, "F3"), y, right, size=8.0, font="F3", color=text_color)


class PdfDocument:
    def __init__(self, page_size: tuple[float, float] = A4, title: str = "", author: str = "CHAKADOLA Team") -> None:
        self.page_size, self.title, self.author, self.pages = page_size, title, author, []

    def new_page(self, size: tuple[float, float] | None = None) -> Page:
        p = Page(size or self.page_size)
        self.pages.append(p)
        return p

    def to_bytes(self) -> bytes:
        kids = " ".join(f"{7 + 2 * i} 0 R" for i in range(len(self.pages)))
        objs: list[bytes] = [
            b"<< /Type /Catalog /Pages 2 0 R >>",
            f"<< /Type /Pages /Kids [{kids}] /Count {len(self.pages)} >>".encode("ascii"),
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
            f"<< /Title ({escape_pdf(self.title)}) /Author ({escape_pdf(self.author)}) "
            f"/Producer (CHAKADOLA PDF 1.4) >>".encode("ascii"),
        ]
        res = "/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >>"
        for i, p in enumerate(self.pages):
            stream = ("\n".join(p.ops) + "\n").encode("ascii")
            cid = 8 + 2 * i
            pdict = f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {p.w:.1f} {p.h:.1f}] {res} /Contents {cid} 0 R >>"
            objs.append(pdict.encode("ascii"))
            objs.append(f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"endstream")
        buf, offsets = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"), [0]
        for idx, body in enumerate(objs, start=1):
            offsets.append(len(buf))
            buf.extend(f"{idx} 0 obj\n".encode("ascii") + body + b"\nendobj\n")
        xref_pos = len(buf)
        xref_rows = b"".join(f"{o:010d} 00000 n \n".encode("ascii") for o in offsets[1:])
        buf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii") + xref_rows)
        trailer = f"trailer\n<< /Size {len(offsets)} /Root 1 0 R /Info 6 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n"
        buf.extend(trailer.encode("ascii"))
        return bytes(buf)

    def save(self, path: Path) -> int:
        path.parent.mkdir(parents=True, exist_ok=True)
        data = self.to_bytes()
        path.write_bytes(data)
        return len(data)
