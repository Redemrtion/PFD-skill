#!/usr/bin/env python3
r"""
Pure-Python (lxml + zipfile) Exporter: Flowsheet JSON -> 100% Native Editable .pptx & .vsdx
Zero external dependencies beyond stdlib + lxml.
Every equipment icon, zigzag pass, orthogonal stream line, arrowhead, boxed stream tag,
dashed zone box, and legend item is exported as an individually selectable, editable vector shape.

Usage:
  python export_pptx_vsdx.py --input spec.json --pptx out.pptx --vsdx out.vsdx
"""
import argparse
import json
import math
import os
import zipfile
from lxml import etree

EMU_PER_INCH = 914400

def hex_rgb(spec, key_or_hex, default="#111827"):
    if not key_or_hex:
        h = default
    elif str(key_or_hex).startswith("#"):
        h = str(key_or_hex)
    else:
        h = (spec.get("palette") or {}).get(key_or_hex, default)
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return h.upper()

def zigzag_points(x1, x2, y, amp=7.5, teeth=4, lead=3.5):
    sx, ex = x1 + lead, x2 - lead
    n = teeth * 2
    step = (ex - sx) / n
    pts = [(x1, y), (sx, y)]
    for i in range(n):
        mx = sx + step * (i + 0.5)
        nx = sx + step * (i + 1)
        py = y - amp if i % 2 == 0 else y + amp
        pts.append((mx, py))
        if i == n - 1:
            pts.append((nx, y))
    pts.append((x2, y))
    return pts

# ==================== UNIFIED VECTOR PRIMITIVE FLATTENER ====================
# Converts flowsheet JSON into clean geometric primitives (rect, ellipse, polygon, polyline, text)
# so BOTH .pptx and .vsdx render 100% identical high-craftsmanship visuals!

def flatten_spec(spec):
    style = spec.get("theme", "d40")
    drive = spec.get("driveStyle") or ("d26_motor" if style == "d26" else "d27_block")
    def_tag_mode = spec.get("tagMode") or ("d26box" if style == "d26" else "plain")
    def_sw = float(spec.get("streamWidth", 2.0 if style == "d26" else 1.85))
    W = float(spec.get("width", 1040))
    H = float(spec.get("height", 560))

    prims = []  # ordered back-to-front

    def add_rect(x, y, w, h, fill=None, stroke="111827", sw=1.5, dash=False, rx=0):
        prims.append(dict(kind="rect", x=x, y=y, w=w, h=h, fill=fill, stroke=stroke, sw=sw, dash=dash, rx=rx))

    def add_ellipse(cx, cy, rx, ry, fill="FFFFFF", stroke="111827", sw=1.5):
        prims.append(dict(kind="ellipse", cx=cx, cy=cy, rx=rx, ry=ry, fill=fill, stroke=stroke, sw=sw))

    def add_poly(pts, fill="FFFFFF", stroke="111827", sw=1.5):
        prims.append(dict(kind="polygon", pts=pts, fill=fill, stroke=stroke, sw=sw))

    def add_line(pts, stroke="111827", sw=1.8, arrow=False, dash=False):
        prims.append(dict(kind="polyline", pts=pts, stroke=stroke, sw=sw, arrow=arrow, dash=dash))

    def add_text(x, y, text, color="111827", size=11.5, align="center", bold=True, italic=False):
        prims.append(dict(kind="text", x=x, y=y, text=str(text), color=color, size=size, align=align, bold=bold, italic=italic))

    # 1. Top Legend Bar (D26 — proportional text-width spacing!)
    top_leg = spec.get("topLegend") or []
    if top_leg:
        item_w = [31 + int(len(it.get("label", "")) * 6.8 + 5) for it in top_leg]
        sum_w = sum(item_w)
        n = len(top_leg)
        gap = max(20, min(44, int((W - 88 - sum_w) / (n - 1)))) if n > 1 else 0
        total_w = sum_w + gap * max(0, n - 1)
        lx = max(20, int(round((W - total_w) / 2)))
        for i, it in enumerate(top_leg):
            col = hex_rgb(spec, it.get("colorKey") or it.get("color"))
            add_rect(lx, 14, 24, 5, fill=col, stroke=None, sw=0)
            add_text(lx + 31, 16, it["label"], color="111827", size=12.5, align="left")
            lx += item_w[i] + gap

    # 2. Dashed Subsystem Zones (D40)
    for z in (spec.get("zones") or []):
        col = hex_rgb(spec, z.get("colorKey") or z.get("color"), "#2563EB")
        add_rect(z["x"], z["y"], z["w"], z["h"], fill=None, stroke=col, sw=1.3, dash=True)
        if z.get("title"):
            pos = z.get("titlePos", "tl")
            tx = z["x"] + z["w"] - 10 if pos in ("tr", "br") else z["x"] + 10
            ty = z["y"] + z["h"] - 13 if pos in ("bl", "br") else z["y"] + 12
            al = "right" if pos in ("tr", "br") else "left"
            add_text(tx, ty, z["title"], color=col, size=12, align=al)

    # 3. Streams
    for s in (spec.get("streams") or []):
        col = hex_rgb(spec, s.get("colorKey") or s.get("color"))
        sw = float(s.get("width", 1.25 if s.get("dashed") else def_sw))
        add_line([tuple(p) for p in s["pts"]], stroke=col, sw=sw, arrow=(s.get("arrow", True) is not False), dash=bool(s.get("dashed")))
        for br in (s.get("breaks") or []):
            g = float(br.get("gap", 10))
            if br.get("axis") == "h":
                add_line([(br["x"] - g / 2, br["y"]), (br["x"] + g / 2, br["y"])], stroke="FFFFFF", sw=sw + 3.5)
            else:
                add_line([(br["x"], br["y"] - g / 2), (br["x"], br["y"] + g / 2)], stroke="FFFFFF", sw=sw + 3.5)

    # 4. Units
    for u in (spec.get("units") or []):
        ut = u["type"]
        if ut == "coldbox":
            pitch = float(u.get("pitch", 30))
            w = float(u.get("w", 62))
            passes = u.get("passes") or []
            h = float(u.get("h", len(passes) * pitch))
            x, y = float(u["x"]), float(u["y"])
            if style == "d40":
                hdr = 6.5
                add_rect(x, y, w, h, fill="FFFFFF", stroke="111827", sw=1.8)
                add_line([(x + hdr, y), (x + hdr, y + h)], stroke="111827", sw=1.3)
                add_line([(x + w - hdr, y), (x + w - hdr, y + h)], stroke="111827", sw=1.3)
                for i in range(1, len(passes)):
                    add_line([(x, y + i * pitch), (x + w, y + i * pitch)], stroke="111827", sw=1.4)
                for p in passes:
                    c = hex_rgb(spec, p.get("colorKey") or p.get("color"))
                    add_line(zigzag_points(x + hdr, x + w - hdr, p["y"], min(8.2, pitch * 0.28), 4, 2.5), stroke=c, sw=1.7)
            else:
                add_rect(x, y, w, h, fill="DCDFE6", stroke="111827", sw=2.1)
                for p in passes:
                    c = hex_rgb(spec, p.get("colorKey") or p.get("color"))
                    add_line(zigzag_points(x, x + w, p["y"], min(8.5, pitch * 0.29), 3, 3.5), stroke=c, sw=1.9)
            if u.get("id"):
                ly = y - 10 if u.get("labelPos", "top") == "top" else y + h + 10
                add_text(x + w / 2, ly, u["id"], size=11.5)

        elif ut in ("compressor", "expander"):
            is_exp = (ut == "expander")
            cx, cy = float(u["cx"]), float(u["cy"])
            d = u.get("dir", "R")
            hw, hbig, hsm = 13.0, 12.5, 6.2
            wide_left = (d == "L") if is_exp else (d == "R")
            pts = [(cx - hw, cy - hbig), (cx + hw, cy - hsm), (cx + hw, cy + hsm), (cx - hw, cy + hbig)] if wide_left \
                else [(cx - hw, cy - hsm), (cx + hw, cy - hbig), (cx + hw, cy + hbig), (cx - hw, cy + hsm)]
            fill = ("86EFAC" if is_exp else "FCA5A5") if style == "d40" else ("E5E7EB" if is_exp else "C7CCD4")
            if drive == "d27_block":
                shx = cx + hw if wide_left else cx - hw - 6
                sqx = cx + hw + 6 if wide_left else cx - hw - 16
                add_rect(shx, cy - 2.4, 6, 4.8, fill="FFFFFF", stroke="111827", sw=1.3)
                add_rect(sqx, cy - 5, 10, 10, fill="E5E7EB", stroke="111827", sw=1.5)
            elif drive == "d26_motor":
                on_left = (not wide_left) if is_exp else wide_left
                shx = cx - hw - 5 if on_left else cx + hw
                ccx = cx - hw - 14.5 if on_left else cx + hw + 14.5
                add_rect(shx, cy - 2.2, 5, 4.4, fill="FFFFFF", stroke="111827", sw=1.3)
                add_ellipse(ccx, cy, 9.5, 9.5, fill="E5E7EB" if is_exp else "D5D8DE", stroke="111827", sw=1.5)
                add_text(ccx, cy, "G" if is_exp else "M", size=10.5)
            add_poly(pts, fill=fill, stroke="111827", sw=1.6)
            if u.get("id"):
                ly = cy - hbig - 10 if u.get("labelPos", "bottom") == "top" else cy + hbig + 10
                add_text(cx, ly, u["id"], size=11.5)

        elif ut in ("cooler", "heater", "load"):
            is_hot = ut in ("heater", "load")
            cx, cy, r = float(u["cx"]), float(u["cy"]), float(u.get("r", 12))
            fill = ("FCA5A5" if is_hot else "7DD3FC") if style == "d40" else ("FECACA" if is_hot else "C7CCD4")
            add_ellipse(cx, cy, r, r, fill=fill, stroke="111827", sw=1.6)
            add_line([(cx - r + 1, cy), (cx - r * 0.45, cy - r * 0.45), (cx + r * 0.45, cy + r * 0.45), (cx + r - 1, cy)], stroke="111827", sw=1.5)
            if is_hot:
                add_line([(cx - r - 2, cy + r + 2), (cx + r + 3, cy - r - 3)], stroke="DC2626", sw=1.6, arrow=True)
            else:
                add_line([(cx + r + 2, cy - r - 2), (cx - r - 3, cy + r + 3)], stroke="111827", sw=1.5, arrow=True)
            if u.get("id"):
                ly = cy - r - 10 if u.get("labelPos", "bottom") == "top" else cy + r + 10
                add_text(cx, ly, u["id"], size=11.5)

        elif ut == "valve":
            cx, cy = float(u["cx"]), float(u["cy"])
            hw, hh = 11.0, 7.0
            fill = "22C55E" if style == "d40" else "FFFFFF"
            if u.get("vertical"):
                add_poly([(cx - hh, cy - hw), (cx, cy), (cx + hh, cy - hw)], fill=fill, stroke="111827", sw=1.5)
                add_poly([(cx - hh, cy + hw), (cx, cy), (cx + hh, cy + hw)], fill=fill, stroke="111827", sw=1.5)
            else:
                add_poly([(cx - hw, cy - hh), (cx, cy), (cx - hw, cy + hh)], fill=fill, stroke="111827", sw=1.5)
                add_poly([(cx + hw, cy - hh), (cx, cy), (cx + hw, cy + hh)], fill=fill, stroke="111827", sw=1.5)
            if u.get("id"):
                lp = u.get("labelPos", "top")
                ly = cy - hh - 9 if lp == "top" else (cy + hh + 10 if lp == "bottom" else cy)
                lx = cx + 16 if lp == "right" else (cx - 16 if lp == "left" else cx)
                al = "left" if lp == "right" else ("right" if lp == "left" else "center")
                add_text(lx, ly, u["id"], size=11, align=al)

        elif ut in ("tee", "mixer"):
            cx, cy = float(u["cx"]), float(u["cy"])
            hw, hh = 9.0, 11.0
            pts = [(cx + hw, cy), (cx - hw, cy - hh), (cx - hw, cy + hh)] if u.get("dir") == "R" \
                else [(cx - hw, cy), (cx + hw, cy - hh), (cx + hw, cy + hh)]
            fill = ("FDBA74" if ut == "mixer" else "FDE047") if style == "d40" else "E5E7EB"
            add_poly(pts, fill=fill, stroke="111827", sw=1.5)
            if u.get("id"):
                ly = cy - hh - 9 if u.get("labelPos", "bottom") == "top" else cy + hh + 10
                add_text(cx, ly, u["id"], size=10.5)

        elif ut == "separator":
            cx, cy, w, h = float(u["cx"]), float(u["cy"]), float(u.get("w", 26)), float(u.get("h", 62))
            fill = "FDE68A" if style == "d40" else "DCDFE6"
            add_rect(cx - w / 2, cy - h / 2, w, h, fill=fill, stroke="111827", sw=1.6, rx=w / 2)
            add_line([(cx - w / 2, cy - h / 2 + 11), (cx + w / 2, cy - h / 2 + 11)], stroke="111827", sw=1.1)
            add_line([(cx - w / 2, cy + h / 2 - 11), (cx + w / 2, cy + h / 2 - 11)], stroke="111827", sw=1.1)
            if u.get("id"):
                lp = u.get("labelPos", "bottom")
                lx = cx + w / 2 + 10 if lp == "right" else (cx - w / 2 - 10 if lp == "left" else cx)
                ly = cy - h / 2 - 10 if lp == "top" else (cy + h / 2 + 10 if lp == "bottom" else cy)
                al = "left" if lp == "right" else ("right" if lp == "left" else "center")
                add_text(lx, ly, u["id"], size=11, align=al)

        elif ut == "column":
            cx, cy, w, h = float(u["cx"]), float(u["cy"]), float(u.get("w", 32)), float(u.get("h", 136))
            trays = int(u.get("trays", 7))
            fill = "BFDBFE" if style == "d40" else "DCDFE6"
            add_rect(cx - w / 2, cy - h / 2, w, h, fill=fill, stroke="111827", sw=1.7, rx=w / 2)
            topy, boty = cy - h / 2 + 18, cy + h / 2 - 18
            for i in range(trays):
                ty = topy + (boty - topy) * i / max(1, trays - 1)
                add_line([(cx - w / 2 + (2 if i % 2 == 0 else 6), ty), (cx + w / 2 - (6 if i % 2 == 0 else 2), ty)], stroke="111827", sw=1.1)
            if u.get("id"):
                ly = cy - h / 2 - 10 if u.get("labelPos", "bottom") == "top" else cy + h / 2 + 10
                add_text(cx, ly, u["id"], size=11.5)

        elif ut == "pump":
            cx, cy, r = float(u["cx"]), float(u["cy"]), 11.0
            fill = "FCA5A5" if style == "d40" else "C7CCD4"
            nx = cx if u.get("dir", "R") == "R" else cx - 12
            add_rect(nx, cy - r, 12, 6, fill=fill, stroke="111827", sw=1.3)
            add_ellipse(cx, cy, r, r, fill=fill, stroke="111827", sw=1.6)
            add_ellipse(cx, cy, 3.5, 3.5, fill="FFFFFF", stroke="111827", sw=1.1)
            if u.get("id"):
                ly = cy - r - 10 if u.get("labelPos", "bottom") == "top" else cy + r + 12
                add_text(cx, ly, u["id"], size=11)

        elif ut == "recycle":
            cx, cy, s = float(u["cx"]), float(u["cy"]), 13.0
            add_poly([(cx, cy - s), (cx + s, cy), (cx, cy + s), (cx - s, cy)], fill="93C5FD", stroke="1E3A8A", sw=1.5)
            add_text(cx, cy, "R", size=10.5, italic=True)
            if u.get("id"):
                ly = cy - s - 9 if u.get("labelPos", "bottom") == "top" else cy + s + 10
                add_text(cx, ly, u["id"], size=10.5)

        elif ut == "controller":
            cx, cy, r = float(u["cx"]), float(u["cy"]), float(u.get("r", 15))
            add_ellipse(cx, cy, r, r, fill="FFFFFF", stroke="DC2626", sw=1.8)
            add_line([(cx - r, cy), (cx + r, cy)], stroke="DC2626", sw=1.0)
            add_text(cx, cy, str(u.get("id", "PID")), color="DC2626", size=8.5)

    # 5. Stream Tags
    for s in (spec.get("streams") or []):
        tag = s.get("tag")
        if not tag:
            continue
        mode = tag.get("mode", def_tag_mode)
        if mode == "none":
            continue
        txt = str(tag.get("text", s.get("id", "")))
        col = hex_rgb(spec, s.get("colorKey") or s.get("color"))
        tx, ty = float(tag["x"]), float(tag["y"])
        if mode == "d26box":
            bw = max(22.0, len(txt) * 6.8 + 8.0)
            bh = 16.0
            add_rect(tx - bw / 2, ty - bh / 2, bw, bh, fill="FFFFFF", stroke=col, sw=1.4)
            add_text(tx, ty, txt, color=col, size=float(tag.get("size", 10.5)))
        else:
            add_text(tx, ty - 3.5, txt, color="111827", size=float(tag.get("size", 10.5)))

    # 6. Annotations
    for a in (spec.get("annotations") or []):
        col = hex_rgb(spec, a.get("colorKey") or a.get("color"))
        al = {"start": "left", "end": "right"}.get(a.get("anchor", "middle"), "center")
        add_text(a["x"], a["y"] - 3.5, a["text"], color=col, size=float(a.get("size", 11)), align=al)

    # 7. Legend Box (100% authentic matching vector mini-icons + auto-height safeguard!)
    L = spec.get("legend")
    if L:
        cols = int(L.get("cols", 3))
        items = L.get("items") or []
        rows = math.ceil(len(items) / cols)
        sepY = L["y"] + 18 + rows * 36
        s_lines = L.get("streamLines") or []
        extra_h = (math.ceil(len(s_lines) / 2) * 18 + 20) if s_lines else (30 if L.get("footerNote") else 8)
        lh = max(float(L.get("h", 0)), (sepY - L["y"]) + extra_h)
        add_rect(L["x"], L["y"], L["w"], lh, fill="FFFFFF", stroke="111827", sw=1.2, dash=True)
        colW = (L["w"] - 24) / cols
        hp_c = hex_rgb(spec, "hp", "#DC2626")
        lp_c = hex_rgb(spec, "lp", "#1D4ED8")
        for i, it in enumerate(items):
            r, c = divmod(i, cols)
            ix, iy = L["x"] + 36 + c * colW, L["y"] + 26 + r * 36
            ic = it.get("icon", "")
            text_off = 22
            if ic == "coldbox":
                bx, by = ix - 15, iy - 12
                if style == "d40":
                    add_rect(bx, by, 30, 24, fill="FFFFFF", stroke="111827", sw=1.2)
                    add_line([(bx + 4, by), (bx + 4, by + 24)], stroke="111827", sw=0.9)
                    add_line([(bx + 26, by), (bx + 26, by + 24)], stroke="111827", sw=0.9)
                    add_line([(bx, by + 12), (bx + 30, by + 12)], stroke="111827", sw=1.0)
                    add_line(zigzag_points(bx + 4, bx + 26, by + 6, 3.2, 3, 1.2), stroke=hp_c, sw=1.2)
                    add_line(zigzag_points(bx + 4, bx + 26, by + 18, 3.2, 3, 1.2), stroke=lp_c, sw=1.2)
                else:
                    add_rect(bx, by, 30, 24, fill="DCDFE6", stroke="111827", sw=1.5)
                    add_line(zigzag_points(bx, bx + 30, by + 6.5, 3.3, 3, 2.0), stroke=hp_c, sw=1.3)
                    add_line(zigzag_points(bx, bx + 30, by + 17.5, 3.3, 3, 2.0), stroke=lp_c, sw=1.3)
            elif ic == "compressor":
                fc = "FCA5A5" if style == "d40" else "C7CCD4"
                if drive == "d27_block":
                    add_rect(ix + 10, iy - 2, 5, 4, fill="FFFFFF", stroke="111827", sw=1.1)
                    add_rect(ix + 15, iy - 4.2, 8.5, 8.5, fill="E5E7EB", stroke="111827", sw=1.2)
                    text_off = 30
                else:
                    add_rect(ix - 14, iy - 1.8, 4, 3.6, fill="FFFFFF", stroke="111827", sw=1.1)
                    add_ellipse(ix - 21, iy, 7.5, 7.5, fill="D5D8DE", stroke="111827", sw=1.2)
                    add_text(ix - 21, iy, "M", size=8.5)
                add_poly([(ix - 10, iy - 9.5), (ix + 10, iy - 4.8), (ix + 10, iy + 4.8), (ix - 10, iy + 9.5)], fill=fc, stroke="111827", sw=1.3)
            elif ic == "expander":
                fe = "86EFAC" if style == "d40" else "E5E7EB"
                if drive == "d27_block":
                    add_rect(ix - 15, iy - 2, 5, 4, fill="FFFFFF", stroke="111827", sw=1.1)
                    add_rect(ix - 23.5, iy - 4.2, 8.5, 8.5, fill="E5E7EB", stroke="111827", sw=1.2)
                else:
                    add_rect(ix - 14, iy - 1.8, 4, 3.6, fill="FFFFFF", stroke="111827", sw=1.1)
                    add_ellipse(ix - 21, iy, 7.5, 7.5, fill="E5E7EB", stroke="111827", sw=1.2)
                    add_text(ix - 21, iy, "G", size=8.5)
                add_poly([(ix - 10, iy - 4.8), (ix + 10, iy - 9.5), (ix + 10, iy + 9.5), (ix - 10, iy + 4.8)], fill=fe, stroke="111827", sw=1.3)
            elif ic == "cooler":
                add_ellipse(ix, iy, 9.5, 9.5, fill="7DD3FC" if style == "d40" else "C7CCD4", stroke="111827", sw=1.3)
                add_line([(ix - 8.5, iy), (ix - 4, iy - 4), (ix + 4, iy + 4), (ix + 8.5, iy)], stroke="111827", sw=1.1)
                add_line([(ix + 10, iy - 10), (ix - 10, iy + 10)], stroke="111827", sw=1.1, arrow=True)
            elif ic == "valve":
                fv = "22C55E" if style == "d40" else "FFFFFF"
                add_poly([(ix - 9, iy - 5.5), (ix, iy), (ix - 9, iy + 5.5)], fill=fv, stroke="111827", sw=1.2)
                add_poly([(ix + 9, iy - 5.5), (ix, iy), (ix + 9, iy + 5.5)], fill=fv, stroke="111827", sw=1.2)
            elif ic in ("tee", "mixer"):
                add_poly([(ix - 7, iy), (ix + 8, iy - 8.5), (ix + 8, iy + 8.5)], fill="FDE047" if style == "d40" else "E5E7EB", stroke="111827", sw=1.2)
            elif ic == "separator":
                add_rect(ix - 6, iy - 12, 12, 24, fill="FDE68A" if style == "d40" else "DCDFE6", stroke="111827", sw=1.2, rx=6)
            elif ic == "column":
                add_rect(ix - 6, iy - 13, 12, 26, fill="BFDBFE" if style == "d40" else "DCDFE6", stroke="111827", sw=1.2, rx=6)
                add_line([(ix - 5, iy - 4), (ix + 3, iy - 4)], stroke="111827", sw=0.9)
                add_line([(ix - 3, iy + 4), (ix + 5, iy + 4)], stroke="111827", sw=0.9)
            elif ic == "pump":
                fp = "FCA5A5" if style == "d40" else "C7CCD4"
                add_rect(ix, iy - 8, 9, 4.5, fill=fp, stroke="111827", sw=1.1)
                add_ellipse(ix, iy, 8, 8, fill=fp, stroke="111827", sw=1.2)
            elif ic == "recycle":
                add_poly([(ix, iy - 9), (ix + 9, iy), (ix, iy + 9), (ix - 9, iy)], fill="93C5FD", stroke="1E3A8A", sw=1.2)
                add_text(ix, iy, "R", size=8.5, italic=True)
            elif ic == "controller":
                add_ellipse(ix, iy, 9.5, 9.5, fill="FFFFFF", stroke="DC2626", sw=1.4)
                add_text(ix, iy, "PID", color="DC2626", size=7.5)
            else:
                add_rect(ix - 10, iy - 7, 20, 14, fill="DCDFE6", stroke="111827", sw=1.1)
            add_text(ix + text_off, iy, it["label"], size=11, align="left")
        if s_lines:
            add_line([(L["x"] + 12, sepY), (L["x"] + L["w"] - 12, sepY)], stroke="CBD5E1", sw=1.0)
            s_colW = (L["w"] - 28) / 2
            for i, sl in enumerate(s_lines):
                col = hex_rgb(spec, sl.get("colorKey") or sl.get("color"))
                sx = L["x"] + 18 + (i % 2) * s_colW
                sy = sepY + 18 + (i // 2) * 18
                add_line([(sx, sy), (sx + 26, sy)], stroke=col, sw=2.0, arrow=True, dash=bool(sl.get("dashed")))
                add_text(sx + 34, sy, sl["label"], size=10.5, align="left")
        elif L.get("footerNote"):
            add_line([(L["x"] + 12, sepY), (L["x"] + L["w"] - 12, sepY)], stroke="CBD5E1", sw=1.0)
            add_text(L["x"] + L["w"] / 2, sepY + 19, L["footerNote"], color="374151", size=10.5)

    return W, H, prims


# ==================== NATIVE EDITABLE .PPTX WRITER ====================

NS_P = "http://schemas.openxmlformats.org/presentationml/2006/main"
NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main"
NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

def write_pptx(spec, out_path):
    W, H, prims = flatten_spec(spec)
    # 16:9 widescreen slide (13.333 in x 7.5 in), centered with strict 1:1 scale!
    slide_w = int(13.333 * EMU_PER_INCH)
    slide_h = int(7.5 * EMU_PER_INCH)
    margin = int(0.35 * EMU_PER_INCH)
    scale = min((slide_w - 2 * margin) / W, (slide_h - 2 * margin) / H)
    off_x = int((slide_w - W * scale) / 2)
    off_y = int((slide_h - H * scale) / 2)
    pt_scale = scale / 12700.0  # px -> pt (1 pt = 12700 EMU)

    def ex(x): return off_x + int(round(x * scale))
    def ey(y): return off_y + int(round(y * scale))
    def el(v): return max(1, int(round(v * scale)))

    spTree = etree.Element(f"{{{NS_P}}}spTree")
    nvGrp = etree.SubElement(spTree, f"{{{NS_P}}}nvGrpSpPr")
    etree.SubElement(nvGrp, f"{{{NS_P}}}cNvPr", id="1", name="")
    etree.SubElement(nvGrp, f"{{{NS_P}}}cNvGrpSpPr")
    etree.SubElement(nvGrp, f"{{{NS_P}}}nvPr")
    grpSpPr = etree.SubElement(spTree, f"{{{NS_P}}}grpSpPr")
    xf = etree.SubElement(grpSpPr, f"{{{NS_A}}}xfrm")
    etree.SubElement(xf, f"{{{NS_A}}}off", x="0", y="0")
    etree.SubElement(xf, f"{{{NS_A}}}ext", cx="0", cy="0")
    etree.SubElement(xf, f"{{{NS_A}}}chOff", x="0", y="0")
    etree.SubElement(xf, f"{{{NS_A}}}chExt", cx="0", cy="0")

    sid = 2

    def make_sp(name, x, y, cx, cy):
        nonlocal sid
        sp = etree.SubElement(spTree, f"{{{NS_P}}}sp")
        nv = etree.SubElement(sp, f"{{{NS_P}}}nvSpPr")
        etree.SubElement(nv, f"{{{NS_P}}}cNvPr", id=str(sid), name=name)
        sid += 1
        etree.SubElement(nv, f"{{{NS_P}}}cNvSpPr")
        etree.SubElement(nv, f"{{{NS_P}}}nvPr")
        spPr = etree.SubElement(sp, f"{{{NS_P}}}spPr")
        xfrm = etree.SubElement(spPr, f"{{{NS_A}}}xfrm")
        etree.SubElement(xfrm, f"{{{NS_A}}}off", x=str(x), y=str(y))
        etree.SubElement(xfrm, f"{{{NS_A}}}ext", cx=str(max(1, cx)), cy=str(max(1, cy)))
        return sp, spPr

    def set_fill_stroke(spPr, fill, stroke, sw, dash=False, arrow=False):
        if fill:
            sf = etree.SubElement(spPr, f"{{{NS_A}}}solidFill")
            etree.SubElement(sf, f"{{{NS_A}}}srgbClr", val=fill)
        else:
            etree.SubElement(spPr, f"{{{NS_A}}}noFill")
        if stroke and sw > 0:
            ln = etree.SubElement(spPr, f"{{{NS_A}}}ln", w=str(max(6350, int(sw * pt_scale * 12700))))
            sf = etree.SubElement(ln, f"{{{NS_A}}}solidFill")
            etree.SubElement(sf, f"{{{NS_A}}}srgbClr", val=stroke)
            if dash:
                etree.SubElement(ln, f"{{{NS_A}}}prstDash", val="dash")
            etree.SubElement(ln, f"{{{NS_A}}}miter", lim="800000")
            if arrow:
                etree.SubElement(ln, f"{{{NS_A}}}tailEnd", type="triangle", w="med", len="med")
        else:
            ln = etree.SubElement(spPr, f"{{{NS_A}}}ln")
            etree.SubElement(ln, f"{{{NS_A}}}noFill")

    for idx, p in enumerate(prims):
        k = p["kind"]
        if k == "rect":
            sp, spPr = make_sp(f"Rect_{idx}", ex(p["x"]), ey(p["y"]), el(p["w"]), el(p["h"]))
            prst = "roundRect" if p.get("rx", 0) > 0 else "rect"
            etree.SubElement(spPr, f"{{{NS_A}}}prstGeom", prst=prst)
            set_fill_stroke(spPr, p.get("fill"), p.get("stroke"), p.get("sw", 1.5), p.get("dash", False))
        elif k == "ellipse":
            sp, spPr = make_sp(f"Oval_{idx}", ex(p["cx"] - p["rx"]), ey(p["cy"] - p["ry"]), el(p["rx"] * 2), el(p["ry"] * 2))
            etree.SubElement(spPr, f"{{{NS_A}}}prstGeom", prst="ellipse")
            set_fill_stroke(spPr, p.get("fill"), p.get("stroke"), p.get("sw", 1.5))
        elif k in ("polygon", "polyline"):
            pts = p["pts"]
            xs = [pt[0] for pt in pts]
            ys = [pt[1] for pt in pts]
            minx, maxx = min(xs), max(xs)
            miny, maxy = min(ys), max(ys)
            bw = max(1.0, maxx - minx)
            bh = max(1.0, maxy - miny)
            sp, spPr = make_sp(f"Path_{idx}", ex(minx), ey(miny), el(bw), el(bh))
            cg = etree.SubElement(spPr, f"{{{NS_A}}}custGeom")
            etree.SubElement(cg, f"{{{NS_A}}}avLst")
            pl = etree.SubElement(cg, f"{{{NS_A}}}pathLst")
            # Use integer local path coordinates scaled by 100
            pw, ph = max(1, int(round(bw * 100))), max(1, int(round(bh * 100)))
            path_el = etree.SubElement(pl, f"{{{NS_A}}}path", w=str(pw), h=str(ph))
            for pi, (px, py) in enumerate(pts):
                cmd = etree.SubElement(path_el, f"{{{NS_A}}}moveTo" if pi == 0 else f"{{{NS_A}}}lnTo")
                etree.SubElement(cmd, f"{{{NS_A}}}pt", x=str(int(round((px - minx) * 100))), y=str(int(round((py - miny) * 100))))
            if k == "polygon":
                etree.SubElement(path_el, f"{{{NS_A}}}close")
            set_fill_stroke(spPr, p.get("fill") if k == "polygon" else None, p.get("stroke"), p.get("sw", 1.6), p.get("dash", False), p.get("arrow", False))
        elif k == "text":
            txt = p["text"]
            fs_pt = max(6.5, p["size"] * pt_scale)
            bw_px = max(24.0, len(txt) * p["size"] * 0.65 + 10.0)
            bh_px = p["size"] * 1.45
            al = p.get("align", "center")
            tx = p["x"] - bw_px / 2 if al == "center" else (p["x"] - bw_px if al == "right" else p["x"])
            ty = p["y"] - bh_px / 2
            sp, spPr = make_sp(f"Text_{idx}", ex(tx), ey(ty), el(bw_px), el(bh_px))
            etree.SubElement(spPr, f"{{{NS_A}}}prstGeom", prst="rect")
            set_fill_stroke(spPr, None, None, 0)
            txBody = etree.SubElement(sp, f"{{{NS_P}}}txBody")
            etree.SubElement(txBody, f"{{{NS_A}}}bodyPr", lIns="0", tIns="0", rIns="0", bIns="0", anchor="ctr", wrap="none")
            etree.SubElement(txBody, f"{{{NS_A}}}lstStyle")
            par = etree.SubElement(txBody, f"{{{NS_A}}}p")
            al_map = {"left": "l", "right": "r", "center": "ctr"}
            etree.SubElement(par, f"{{{NS_A}}}pPr", algn=al_map.get(al, "ctr"))
            run = etree.SubElement(par, f"{{{NS_A}}}r")
            rPr = etree.SubElement(run, f"{{{NS_A}}}rPr", lang="en-US", sz=str(int(round(fs_pt * 100))), b="1" if p.get("bold", True) else "0", i="1" if p.get("italic") else "0")
            sf = etree.SubElement(rPr, f"{{{NS_A}}}solidFill")
            etree.SubElement(sf, f"{{{NS_A}}}srgbClr", val=p["color"])
            etree.SubElement(rPr, f"{{{NS_A}}}latin", typeface="Times New Roman")
            etree.SubElement(rPr, f"{{{NS_A}}}ea", typeface="SimSun")
            t_el = etree.SubElement(run, f"{{{NS_A}}}t")
            t_el.text = txt

    sld = etree.Element(f"{{{NS_P}}}sld", nsmap={"a": NS_A, "r": NS_R, "p": NS_P})
    cSld = etree.SubElement(sld, f"{{{NS_P}}}cSld")
    bg = etree.SubElement(cSld, f"{{{NS_P}}}bg")
    bgPr = etree.SubElement(bg, f"{{{NS_P}}}bgPr")
    bsf = etree.SubElement(bgPr, f"{{{NS_A}}}solidFill")
    etree.SubElement(bsf, f"{{{NS_A}}}srgbClr", val="FFFFFF")
    cSld.append(spTree)
    clrMapOvr = etree.SubElement(sld, f"{{{NS_P}}}clrMapOvr")
    etree.SubElement(clrMapOvr, f"{{{NS_A}}}masterClrMapping")

    # Minimal valid OOXML Presentation package
    content_types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
</Types>'''

    root_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>'''

    pres_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>
  <p:sldSz cx="{slide_w}" cy="{slide_h}" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>'''

    pres_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
</Relationships>'''

    slide_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>'''

    layout_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}" type="blank">
  <p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>'''

    layout_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>'''

    master_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="{NS_A}" xmlns:r="{NS_R}" xmlns:p="{NS_P}">
  <p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>'''

    master_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>'''

    theme_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="{NS_A}" name="FlowsheetTheme">
  <a:themeElements>
    <a:clrScheme name="Office">
      <a:dk1><a:srgbClr val="111827"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1F2937"/></a:dk2><a:lt2><a:srgbClr val="F3F4F6"/></a:lt2>
      <a:accent1><a:srgbClr val="DC2626"/></a:accent1><a:accent2><a:srgbClr val="1D4ED8"/></a:accent2>
      <a:accent3><a:srgbClr val="D97706"/></a:accent3><a:accent4><a:srgbClr val="059669"/></a:accent4>
      <a:accent5><a:srgbClr val="64748B"/></a:accent5><a:accent6><a:srgbClr val="7C3AED"/></a:accent6>
      <a:hlink><a:srgbClr val="1D4ED8"/></a:hlink><a:folHlink><a:srgbClr val="6D28D9"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Academic">
      <a:majorFont><a:latin typeface="Times New Roman"/><a:ea typeface="SimSun"/><a:cs typeface="Times New Roman"/></a:majorFont>
      <a:minorFont><a:latin typeface="Times New Roman"/><a:ea typeface="SimSun"/><a:cs typeface="Times New Roman"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Basic"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>'''

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", root_rels)
        zf.writestr("ppt/presentation.xml", pres_xml)
        zf.writestr("ppt/_rels/presentation.xml.rels", pres_rels)
        zf.writestr("ppt/slides/slide1.xml", etree.tostring(sld, xml_declaration=True, encoding="UTF-8", standalone=True))
        zf.writestr("ppt/slides/_rels/slide1.xml.rels", slide_rels)
        zf.writestr("ppt/slideLayouts/slideLayout1.xml", layout_xml)
        zf.writestr("ppt/slideLayouts/_rels/slideLayout1.xml.rels", layout_rels)
        zf.writestr("ppt/slideMasters/slideMaster1.xml", master_xml)
        zf.writestr("ppt/slideMasters/_rels/slideMaster1.xml.rels", master_rels)
        zf.writestr("ppt/theme/theme1.xml", theme_xml)
    print(f"Exported native editable PPTX ({len(prims)} shapes) -> {out_path} ({os.path.getsize(out_path)//1024} KB)")


# ==================== NATIVE EDITABLE .VSDX WRITER ====================

NS_V = "http://schemas.microsoft.com/office/visio/2012/main"

def write_vsdx(spec, out_path):
    W, H, prims = flatten_spec(spec)
    # 1 px = 1/96 inch -> tight landscape Visio page matching flowsheet 1:1!
    scale = 1.0 / 96.0
    pad = 0.25
    pw = W * scale + 2 * pad
    ph = H * scale + 2 * pad

    def vx(x): return pad + x * scale
    def vy(y): return ph - pad - y * scale  # Visio Y increases UPWARD!

    page_el = etree.Element(f"{{{NS_V}}}PageContents", nsmap={None: NS_V})
    shapes = etree.SubElement(page_el, f"{{{NS_V}}}Shapes")

    def cell(parent, n, v, u=None):
        attrs = {"N": n, "V": str(v)}
        if u:
            attrs["U"] = u
        etree.SubElement(parent, f"{{{NS_V}}}Cell", **attrs)

    sid = 1
    for p in prims:
        k = p["kind"]
        sh = etree.SubElement(shapes, f"{{{NS_V}}}Shape", ID=str(sid), Type="Shape", NameU=f"{k}_{sid}")
        sid += 1

        if k in ("rect", "ellipse"):
            if k == "rect":
                x, y, w, h = p["x"], p["y"], p["w"], p["h"]
                cx, cy = vx(x + w / 2), vy(y + h / 2)
                sw_in, sh_in = max(0.01, w * scale), max(0.01, h * scale)
            else:
                cx, cy = vx(p["cx"]), vy(p["cy"])
                sw_in, sh_in = max(0.01, p["rx"] * 2 * scale), max(0.01, p["ry"] * 2 * scale)
            cell(sh, "PinX", f"{cx:.4f}")
            cell(sh, "PinY", f"{cy:.4f}")
            cell(sh, "Width", f"{sw_in:.4f}")
            cell(sh, "Height", f"{sh_in:.4f}")
            cell(sh, "LocPinX", f"{sw_in/2:.4f}")
            cell(sh, "LocPinY", f"{sh_in/2:.4f}")
            cell(sh, "FillPattern", "1" if p.get("fill") else "0")
            if p.get("fill"):
                cell(sh, "FillForegnd", "#" + p["fill"])
            cell(sh, "LinePattern", ("2" if p.get("dash") else "1") if (p.get("stroke") and p.get("sw", 0) > 0) else "0")
            if p.get("stroke"):
                cell(sh, "LineColor", "#" + p["stroke"])
                cell(sh, "LineWeight", f"{p.get('sw', 1.5) * 0.75 / 72.0:.5f}", "IN")
            if k == "rect" and p.get("rx", 0) > 0:
                cell(sh, "Rounding", f"{min(sw_in, sh_in) * 0.45:.4f}", "IN")
            geom = etree.SubElement(sh, f"{{{NS_V}}}Section", N="Geometry", IX="0")
            cell(geom, "NoFill", "0" if p.get("fill") else "1")
            cell(geom, "NoLine", "0" if (p.get("stroke") and p.get("sw", 0) > 0) else "1")
            if k == "ellipse":
                row = etree.SubElement(geom, f"{{{NS_V}}}Row", T="Ellipse", IX="1")
                cell(row, "X", f"{sw_in/2:.4f}"); cell(row, "Y", f"{sh_in/2:.4f}")
                cell(row, "A", f"{sw_in:.4f}");   cell(row, "B", f"{sh_in/2:.4f}")
                cell(row, "C", f"{sw_in/2:.4f}"); cell(row, "D", f"{sh_in:.4f}")
            else:
                pts_r = [(0, 0), (sw_in, 0), (sw_in, sh_in), (0, sh_in), (0, 0)]
                for ri, (rx_v, ry_v) in enumerate(pts_r, 1):
                    row = etree.SubElement(geom, f"{{{NS_V}}}Row", T="MoveTo" if ri == 1 else "LineTo", IX=str(ri))
                    cell(row, "X", f"{rx_v:.4f}"); cell(row, "Y", f"{ry_v:.4f}")

        elif k in ("polygon", "polyline"):
            pts_in = [(vx(pt[0]), vy(pt[1])) for pt in p["pts"]]
            xs = [pt[0] for pt in pts_in]; ys = [pt[1] for pt in pts_in]
            minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
            sw_in, sh_in = max(0.01, maxx - minx), max(0.01, maxy - miny)
            cell(sh, "PinX", f"{(minx + maxx)/2:.4f}")
            cell(sh, "PinY", f"{(miny + maxy)/2:.4f}")
            cell(sh, "Width", f"{sw_in:.4f}")
            cell(sh, "Height", f"{sh_in:.4f}")
            cell(sh, "LocPinX", f"{sw_in/2:.4f}")
            cell(sh, "LocPinY", f"{sh_in/2:.4f}")
            is_poly = (k == "polygon")
            cell(sh, "FillPattern", "1" if (is_poly and p.get("fill")) else "0")
            if is_poly and p.get("fill"):
                cell(sh, "FillForegnd", "#" + p["fill"])
            cell(sh, "LinePattern", "2" if p.get("dash") else "1")
            cell(sh, "LineColor", "#" + (p.get("stroke") or "111827"))
            cell(sh, "LineWeight", f"{p.get('sw', 1.6) * 0.75 / 72.0:.5f}", "IN")
            if p.get("arrow"):
                cell(sh, "EndArrow", "4")
                cell(sh, "EndArrowSize", "2")
            geom = etree.SubElement(sh, f"{{{NS_V}}}Section", N="Geometry", IX="0")
            cell(geom, "NoFill", "0" if (is_poly and p.get("fill")) else "1")
            cell(geom, "NoLine", "0")
            seq = pts_in + ([pts_in[0]] if is_poly else [])
            for ri, (px, py) in enumerate(seq, 1):
                row = etree.SubElement(geom, f"{{{NS_V}}}Row", T="MoveTo" if ri == 1 else "LineTo", IX=str(ri))
                cell(row, "X", f"{px - minx:.4f}"); cell(row, "Y", f"{py - miny:.4f}")

        elif k == "text":
            txt = p["text"]
            bw_in = max(0.3, (len(txt) * p["size"] * 0.65 + 10) * scale)
            bh_in = max(0.18, p["size"] * 1.5 * scale)
            al = p.get("align", "center")
            cx = vx(p["x"]) + (bw_in / 2 if al == "left" else (-bw_in / 2 if al == "right" else 0))
            cy = vy(p["y"])
            cell(sh, "PinX", f"{cx:.4f}"); cell(sh, "PinY", f"{cy:.4f}")
            cell(sh, "Width", f"{bw_in:.4f}"); cell(sh, "Height", f"{bh_in:.4f}")
            cell(sh, "LocPinX", f"{bw_in/2:.4f}"); cell(sh, "LocPinY", f"{bh_in/2:.4f}")
            cell(sh, "FillPattern", "0"); cell(sh, "LinePattern", "0")
            char_sec = etree.SubElement(sh, f"{{{NS_V}}}Section", N="Character")
            crow = etree.SubElement(char_sec, f"{{{NS_V}}}Row", IX="0")
            cell(crow, "Font", "Times New Roman")
            cell(crow, "Color", "#" + p["color"])
            cell(crow, "Style", "3" if p.get("italic") else ("1" if p.get("bold", True) else "0"))
            cell(crow, "Size", f"{p['size'] * 0.75 / 72.0:.5f}", "PT")
            para_sec = etree.SubElement(sh, f"{{{NS_V}}}Section", N="Paragraph")
            prow = etree.SubElement(para_sec, f"{{{NS_V}}}Row", IX="0")
            cell(prow, "HorzAlign", {"left": "0", "center": "1", "right": "2"}.get(al, "1"))
            t_el = etree.SubElement(sh, f"{{{NS_V}}}Text")
            t_el.text = txt

    content_types = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.drawing.main+xml"/>
  <Override PartName="/visio/pages/pages.xml" ContentType="application/vnd.ms-visio.pages+xml"/>
  <Override PartName="/visio/pages/page1.xml" ContentType="application/vnd.ms-visio.page+xml"/>
</Types>'''

    root_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/document" Target="visio/document.xml"/>
</Relationships>'''

    doc_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<VisioDocument xmlns="{NS_V}" xmlns:r="{NS_R}">
  <FaceNames><FaceName ID="1" Name="Times New Roman" UnicodeRanges="-536859905 -1073711037 9 0" CharSets="536871423 0" Panos="2 2 6 3 5 4 5 2 3 4" Flags="325"/></FaceNames>
</VisioDocument>'''

    doc_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/pages" Target="pages/pages.xml"/>
</Relationships>'''

    pages_xml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Pages xmlns="{NS_V}" xmlns:r="{NS_R}">
  <Page ID="0" NameU="Flowsheet" Name="Flowsheet">
    <PageSheet>
      <Cell N="PageWidth" V="{pw:.4f}" U="IN"/>
      <Cell N="PageHeight" V="{ph:.4f}" U="IN"/>
      <Cell N="PageScale" V="1" U="IN"/>
      <Cell N="DrawingScale" V="1" U="IN"/>
      <Cell N="DrawingSizeType" V="0"/>
      <Cell N="DrawingScaleType" V="0"/>
    </PageSheet>
    <Rel r:id="rId1"/>
  </Page>
</Pages>'''

    pages_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/page" Target="page1.xml"/>
</Relationships>'''

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", root_rels)
        zf.writestr("visio/document.xml", doc_xml)
        zf.writestr("visio/_rels/document.xml.rels", doc_rels)
        zf.writestr("visio/pages/pages.xml", pages_xml)
        zf.writestr("visio/pages/_rels/pages.xml.rels", pages_rels)
        zf.writestr("visio/pages/page1.xml", etree.tostring(page_el, xml_declaration=True, encoding="UTF-8", standalone=True))
    print(f"Exported native editable Visio VSDX ({len(prims)} shapes) -> {out_path} ({os.path.getsize(out_path)//1024} KB)")


def main():
    ap = argparse.ArgumentParser(description="Export flowsheet JSON to editable .pptx and .vsdx")
    ap.add_argument("--input", required=True, help="Input flowsheet JSON path")
    ap.add_argument("--pptx", help="Output PowerPoint .pptx path")
    ap.add_argument("--vsdx", help="Output Visio .vsdx path")
    args = ap.parse_args()
    with open(args.input, "r", encoding="utf-8-sig") as f:
        spec = json.load(f)
    if args.pptx:
        write_pptx(spec, args.pptx)
    if args.vsdx:
        write_vsdx(spec, args.vsdx)

if __name__ == "__main__":
    main()
