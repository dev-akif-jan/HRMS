"""Render Code128 SVG for inventory barcodes (printable labels)."""

from io import BytesIO

import barcode
from barcode.writer import SVGWriter


def render_code128_svg(code: str) -> bytes:
    """Return SVG bytes. Code128 supports ASCII; empty input is rejected by caller."""
    clean = "".join(c for c in code if 32 <= ord(c) < 127)
    if not clean:
        clean = "INVALID"
    clean = clean[:48]
    Code128 = barcode.get_barcode_class("code128")
    buf = BytesIO()
    Code128(clean, writer=SVGWriter()).write(buf)
    return buf.getvalue()
