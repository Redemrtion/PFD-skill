#!/usr/bin/env node
/**
 * Publication-Grade Drawn Process Flowsheet Renderer (Track 2)
 * Renders a clean JSON flowsheet spec into crisp SVG + 2x HiDPI PNG
 * supporting Theme 'd40' (D40 header-cell + D27 square drive) and Theme 'd26'
 * (D26/D27 grey wall-to-wall + (M)/(G) motor/generator + boxed stream tags).
 *
 * Usage:
 *   node flowsheet_renderer.mjs --schema
 *   node flowsheet_renderer.mjs --input spec.json --out ./output_prefix [--theme d40|d26] [--scale 2]
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : null,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  for (const cmd of ['google-chrome', 'chromium', 'chromium-browser', 'msedge']) {
    try {
      const found = execFileSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(/\r?\n/)[0];
      if (found && fs.existsSync(found)) return found;
    } catch {}
  }
  return null;
}

const SCHEMA_HELP = `{
  "width": 1040, "height": 560,
  "theme": "d40 | d26",
  "driveStyle": "d27_block | d26_motor",
  "tagMode": "plain | d26box",
  "streamWidth": 1.9,
  "palette": { "hp": "#DC2626", "lp": "#1D4ED8", "pre_hp": "#D97706", "pre_lp": "#059669", "feed": "#111827", "signal": "#64748B", "pid": "#DC2626" },
  "topLegend": [ { "colorKey": "hp", "label": "High-P Stream" } ],
  "zones": [ { "x": 20, "y": 16, "w": 500, "h": 180, "color": "#2563EB", "title": "Compression Section", "titlePos": "tl | tr | bl | br" } ],
  "units": [
    { "type": "coldbox", "id": "HEX1", "x": 220, "y": 240, "w": 62, "pitch": 30, "labelPos": "top|bottom", "passes": [ { "y": 255, "colorKey": "hp" }, { "y": 285, "colorKey": "lp" } ] },
    { "type": "compressor", "id": "C1", "cx": 120, "cy": 80, "dir": "R|L", "labelPos": "bottom|top" },
    { "type": "expander",   "id": "E1", "cx": 500, "cy": 190, "dir": "R|L", "labelPos": "bottom|top" },
    { "type": "cooler | heater | load", "id": "Co1", "cx": 230, "cy": 60, "labelPos": "bottom|top" },
    { "type": "valve",      "id": "V1", "cx": 700, "cy": 255, "labelPos": "top|bottom", "vertical": false },
    { "type": "tee | mixer","id": "TEE1", "cx": 560, "cy": 255, "dir": "L|R", "labelPos": "bottom|top" },
    { "type": "separator",  "id": "S1", "cx": 420, "cy": 210, "w": 26, "h": 64, "labelPos": "bottom|right|left" },
    { "type": "column",     "id": "T1", "cx": 520, "cy": 240, "w": 32, "h": 136, "trays": 7, "labelPos": "bottom|top" },
    { "type": "pump",       "id": "P1", "cx": 300, "cy": 380, "dir": "R|L", "labelPos": "bottom|top" },
    { "type": "reactor",    "id": "R1", "cx": 400, "cy": 240, "w": 26, "h": 58, "labelPos": "bottom|top" },
    { "type": "recycle",    "id": "RCY1", "cx": 450, "cy": 80, "labelPos": "top|bottom" },
    { "type": "controller", "id": "TIC-1", "cx": 640, "cy": 140, "r": 14 }
  ],
  "streams": [
    { "id": "H1", "colorKey": "hp", "pts": [[100,60],[200,60]], "arrow": true, "dashed": false, "width": 1.9,
      "midArrows": [ { "x": 150, "y": 60, "dir": "R|L|U|D" } ],
      "breaks": [ { "x": 300, "y": 255, "axis": "v|h", "gap": 10 } ],
      "tag": { "x": 150, "y": 53, "text": "H1", "mode": "plain|d26box|none" } }
  ],
  "annotations": [ { "x": 800, "y": 330, "text": "Qload (4.2 K)", "color": "#DC2626", "size": 11, "anchor": "middle" } ],
  "legend": { "x": 460, "y": 396, "w": 540, "h": 136, "cols": 3, "items": [ { "icon": "coldbox|compressor|expander|cooler|valve|tee|separator|column|pump|recycle|controller", "label": "Heat Exchanger" } ], "streamLines": [ { "colorKey": "hp", "label": "HP Cycle" } ], "footerNote": "" }
}`;

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = (i + 1 < argv.length && !argv[i + 1].startsWith('--')) ? argv[++i] : true;
      args[k] = v;
    }
  }
  return args;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function sharpZigzag(x1, x2, y, amp = 7.5, teeth = 4, lead = 3.5) {
  const sx = x1 + lead, ex = x2 - lead;
  const n = teeth * 2;
  const step = (ex - sx) / n;
  let d = `M ${x1} ${y} L ${sx.toFixed(1)} ${y}`;
  for (let i = 0; i < n; i++) {
    const mx = sx + step * (i + 0.5);
    const nx = sx + step * (i + 1);
    const py = i % 2 === 0 ? y - amp : y + amp;
    d += ` L ${mx.toFixed(1)} ${py.toFixed(1)}`;
    if (i === n - 1) d += ` L ${nx.toFixed(1)} ${y}`;
  }
  d += ` L ${x2} ${y}`;
  return d;
}

function midArrow(x, y, dir, color, size = 4.8) {
  let pts;
  if (dir === 'R') pts = `${x - size},${y - size * 0.65} ${x + size * 0.45},${y} ${x - size},${y + size * 0.65}`;
  else if (dir === 'L') pts = `${x + size},${y - size * 0.65} ${x - size * 0.45},${y} ${x + size},${y + size * 0.65}`;
  else if (dir === 'U') pts = `${x - size * 0.65},${y + size} ${x},${y - size * 0.45} ${x + size * 0.65},${y + size}`;
  else pts = `${x - size * 0.65},${y - size} ${x},${y + size * 0.45} ${x + size * 0.65},${y - size}`;
  return `<polygon points="${pts}" fill="${color}"/>`;
}

// Helper exported for scripts/authors to compute exact top-edge radial ports of Compressor/Expander
export function turboPorts(cx, cy, dir = 'R', isExpander = false) {
  const wideLeft = isExpander ? (dir === 'L') : (dir === 'R');
  const yWideTop = cy - 11.3;
  const yNarrowTop = cy - 7.4;
  if (dir === 'R') {
    return wideLeft
      ? { inX: cx - 8, inY: yWideTop, outX: cx + 8, outY: yNarrowTop }
      : { inX: cx - 8, inY: yNarrowTop, outX: cx + 8, outY: yWideTop };
  }
  return wideLeft
    ? { inX: cx + 8, inY: yNarrowTop, outX: cx - 8, outY: yWideTop }
    : { inX: cx + 8, inY: yWideTop, outX: cx - 8, outY: yNarrowTop };
}

function resolveColor(spec, keyOrHex) {
  if (!keyOrHex) return '#111827';
  if (keyOrHex.startsWith('#') || keyOrHex.startsWith('rgb')) return keyOrHex;
  return (spec.palette && spec.palette[keyOrHex]) || '#111827';
}

function drawStreamTag(x, y, txt, color, mode, size = 11) {
  if (!txt || mode === 'none') return '';
  if (mode === 'd26box') {
    const bw = Math.max(22, txt.length * 6.8 + 8);
    const bh = 16;
    return `<g><rect x="${(x - bw / 2).toFixed(1)}" y="${(y - bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" fill="#FFFFFF" stroke="${color}" stroke-width="1.4"/><text x="${x}" y="${y + 3.8}" text-anchor="middle" font-family="Times New Roman, serif" font-size="${size}" font-weight="700" fill="${color}">${esc(txt)}</text></g>`;
  }
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="Times New Roman, serif" font-size="${size}" font-weight="700" fill="#111827">${esc(txt)}</text>`;
}

function drawUnit(u, spec) {
  const style = spec.theme || 'd40';
  const drive = spec.driveStyle || (style === 'd26' ? 'd26_motor' : 'd27_block');
  const out = [];

  if (u.type === 'coldbox') {
    const pitch = u.pitch || 30;
    const h = u.h || (u.passes.length * pitch);
    const w = u.w || 62;
    if (style === 'd40') {
      const hdr = 6.5;
      out.push(`<rect x="${u.x}" y="${u.y}" width="${w}" height="${h}" fill="#FFFFFF" stroke="#111827" stroke-width="1.8"/>`);
      out.push(`<line x1="${u.x + hdr}" y1="${u.y}" x2="${u.x + hdr}" y2="${u.y + h}" stroke="#111827" stroke-width="1.3"/>`);
      out.push(`<line x1="${u.x + w - hdr}" y1="${u.y}" x2="${u.x + w - hdr}" y2="${u.y + h}" stroke="#111827" stroke-width="1.3"/>`);
      for (let i = 1; i < u.passes.length; i++) {
        const dy = u.y + i * pitch;
        out.push(`<line x1="${u.x}" y1="${dy}" x2="${u.x + w}" y2="${dy}" stroke="#111827" stroke-width="1.4"/>`);
      }
      for (const p of u.passes) {
        const col = resolveColor(spec, p.colorKey || p.color);
        out.push(`<path d="${sharpZigzag(u.x + hdr, u.x + w - hdr, p.y, Math.min(8.2, pitch * 0.28), 4, 2.5)}" fill="none" stroke="${col}" stroke-width="1.75" stroke-linejoin="miter"/>`);
      }
    } else {
      out.push(`<rect x="${u.x}" y="${u.y}" width="${w}" height="${h}" fill="#DCDFE6" stroke="#111827" stroke-width="2.1"/>`);
      for (const p of u.passes) {
        const col = resolveColor(spec, p.colorKey || p.color);
        out.push(`<path d="${sharpZigzag(u.x, u.x + w, p.y, Math.min(8.5, pitch * 0.29), 3, 3.5)}" fill="none" stroke="${col}" stroke-width="1.9" stroke-linejoin="miter"/>`);
      }
    }
    if (u.id) {
      const lp = u.labelPos || 'top';
      const ly = lp === 'top' ? u.y - 6 : u.y + h + 14;
      out.push(`<text x="${u.x + w / 2}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'compressor' || u.type === 'expander') {
    const isExp = u.type === 'expander';
    const dir = u.dir || 'R';
    const hw = 13, hBig = 12.5, hSmall = 6.2;
    const wideLeft = isExp ? (dir === 'L') : (dir === 'R');
    const pts = wideLeft
      ? `${u.cx - hw},${u.cy - hBig} ${u.cx + hw},${u.cy - hSmall} ${u.cx + hw},${u.cy + hSmall} ${u.cx - hw},${u.cy + hBig}`
      : `${u.cx - hw},${u.cy - hSmall} ${u.cx + hw},${u.cy - hBig} ${u.cx + hw},${u.cy + hBig} ${u.cx - hw},${u.cy + hSmall}`;
    const fill = style === 'd40'
      ? (isExp ? 'url(#expGreenR)' : (dir === 'R' ? 'url(#compRedR)' : 'url(#compRedL)'))
      : (isExp ? '#E5E7EB' : '#C7CCD4');

    if (drive === 'd27_block') {
      // Narrow end carries horizontal shaft + 10x10 square drive/brake block
      const narrowRight = wideLeft;
      const shX = narrowRight ? u.cx + hw : u.cx - hw - 6;
      const sqX = narrowRight ? u.cx + hw + 6 : u.cx - hw - 16;
      out.push(`<rect x="${shX}" y="${u.cy - 2.4}" width="6" height="4.8" fill="#FFFFFF" stroke="#111827" stroke-width="1.3"/>`);
      out.push(`<rect x="${sqX}" y="${u.cy - 5}" width="10" height="10" fill="${style === 'd40' ? '#E5E7EB' : '#D5D8DE'}" stroke="#111827" stroke-width="1.5"/>`);
    } else if (drive === 'd26_motor') {
      // Compressor: wide end carries (M); Expander: narrow end carries (G)
      const onLeft = isExp ? !wideLeft : wideLeft;
      const shX = onLeft ? u.cx - hw - 5 : u.cx + hw;
      const ccX = onLeft ? u.cx - hw - 14.5 : u.cx + hw + 14.5;
      out.push(`<rect x="${shX}" y="${u.cy - 2.2}" width="5" height="4.4" fill="#FFFFFF" stroke="#111827" stroke-width="1.3"/>`);
      out.push(`<circle cx="${ccX}" cy="${u.cy}" r="9.5" fill="${isExp ? '#E5E7EB' : '#D5D8DE'}" stroke="#111827" stroke-width="1.5"/>`);
      out.push(`<text x="${ccX}" y="${u.cy + 3.8}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11" font-weight="700" fill="#111827">${isExp ? 'G' : 'M'}</text>`);
    }
    out.push(`<polygon points="${pts}" fill="${fill}" stroke="#111827" stroke-width="1.6" stroke-linejoin="miter"/>`);
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? u.cy - hBig - 5 : u.cy + hBig + 13;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'cooler' || u.type === 'heater' || u.type === 'load') {
    const isHot = u.type === 'heater' || u.type === 'load';
    const r = u.r || 12;
    const fill = isHot
      ? (style === 'd40' ? 'url(#loadRed)' : '#FECACA')
      : (style === 'd40' ? 'url(#coolBlue)' : '#C7CCD4');
    out.push(`<circle cx="${u.cx}" cy="${u.cy}" r="${r}" fill="${fill}" stroke="#111827" stroke-width="1.6"/>`);
    out.push(`<path d="M ${u.cx - r + 0.5} ${u.cy} L ${u.cx - r * 0.45} ${u.cy - r * 0.45} L ${u.cx + r * 0.45} ${u.cy + r * 0.45} L ${u.cx + r - 0.5} ${u.cy}" fill="none" stroke="#111827" stroke-width="1.5" stroke-linejoin="miter"/>`);
    if (isHot) {
      out.push(`<line x1="${u.cx - r - 2}" y1="${u.cy + r + 2}" x2="${u.cx + r + 1}" y2="${u.cy - r - 1}" stroke="#DC2626" stroke-width="1.6"/>`);
      out.push(`<polygon points="${u.cx + r + 3.5},${u.cy - r - 3.5} ${u.cx + r - 2.5},${u.cy - r - 1.5} ${u.cx + r + 1.5},${u.cy - r + 2.5}" fill="#DC2626"/>`);
    } else {
      out.push(`<line x1="${u.cx + r + 2}" y1="${u.cy - r - 2}" x2="${u.cx - r - 1}" y2="${u.cy + r + 1}" stroke="#111827" stroke-width="1.5"/>`);
      out.push(`<polygon points="${u.cx - r - 3.5},${u.cy + r + 3.5} ${u.cx - r + 2.5},${u.cy + r + 1.5} ${u.cx - r - 1.5},${u.cy + r - 2.5}" fill="#111827"/>`);
    }
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? u.cy - r - 6 : u.cy + r + 14;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'valve') {
    const hw = 11, hh = 7;
    const fill = style === 'd40' ? '#22C55E' : '#FFFFFF';
    if (u.vertical) {
      out.push(`<polygon points="${u.cx - hh},${u.cy - hw} ${u.cx},${u.cy} ${u.cx + hh},${u.cy - hw}" fill="${fill}" stroke="#111827" stroke-width="1.5" stroke-linejoin="miter"/>`);
      out.push(`<polygon points="${u.cx - hh},${u.cy + hw} ${u.cx},${u.cy} ${u.cx + hh},${u.cy + hw}" fill="${fill}" stroke="#111827" stroke-width="1.5" stroke-linejoin="miter"/>`);
    } else {
      out.push(`<polygon points="${u.cx - hw},${u.cy - hh} ${u.cx},${u.cy} ${u.cx - hw},${u.cy + hh}" fill="${fill}" stroke="#111827" stroke-width="1.5" stroke-linejoin="miter"/>`);
      out.push(`<polygon points="${u.cx + hw},${u.cy - hh} ${u.cx},${u.cy} ${u.cx + hw},${u.cy + hh}" fill="${fill}" stroke="#111827" stroke-width="1.5" stroke-linejoin="miter"/>`);
    }
    if (u.id) {
      const lp = u.labelPos || 'top';
      let lx = u.cx, ly = u.cy - hh - 5, anchor = 'middle';
      if (lp === 'bottom') ly = u.cy + hh + 13;
      else if (lp === 'right') { lx = u.cx + (u.vertical ? hh + 6 : hw + 5); ly = u.cy + 4; anchor = 'start'; }
      else if (lp === 'left') { lx = u.cx - (u.vertical ? hh + 6 : hw + 5); ly = u.cy + 4; anchor = 'end'; }
      out.push(`<text x="${lx}" y="${ly}" text-anchor="${anchor}" font-family="Times New Roman, serif" font-size="11.5" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'tee' || u.type === 'mixer') {
    const hw = 9, hh = 11;
    const pointRight = u.dir === 'R';
    const pts = pointRight
      ? `${u.cx + hw},${u.cy} ${u.cx - hw},${u.cy - hh} ${u.cx - hw},${u.cy + hh}`
      : `${u.cx - hw},${u.cy} ${u.cx + hw},${u.cy - hh} ${u.cx + hw},${u.cy + hh}`;
    const fill = style === 'd40' ? (u.type === 'mixer' ? 'url(#mixOrange)' : 'url(#teeYellow)') : '#E5E7EB';
    out.push(`<polygon points="${pts}" fill="${fill}" stroke="#111827" stroke-width="1.5" stroke-linejoin="miter"/>`);
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? u.cy - hh - 5 : u.cy + hh + 13;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'separator') {
    const w = u.w || 26, h = u.h || 62;
    const x = u.cx - w / 2, y = u.cy - h / 2, rx = w / 2;
    const fill = style === 'd40' ? 'url(#sepGold)' : '#DCDFE6';
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${Math.min(11, rx)}" fill="${fill}" stroke="#111827" stroke-width="1.6"/>`);
    out.push(`<line x1="${x}" y1="${y + 11}" x2="${x + w}" y2="${y + 11}" stroke="#111827" stroke-width="1.1"/>`);
    out.push(`<line x1="${x}" y1="${y + h - 11}" x2="${x + w}" y2="${y + h - 11}" stroke="#111827" stroke-width="1.1"/>`);
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      let lx = u.cx, ly = y + h + 14, anchor = 'middle';
      if (lp === 'top') ly = y - 6;
      else if (lp === 'right') { lx = x + w + 6; ly = u.cy + 4; anchor = 'start'; }
      else if (lp === 'left') { lx = x - 6; ly = u.cy + 4; anchor = 'end'; }
      else if (lp === 'inside') { ly = u.cy + 4; }
      out.push(`<text x="${lx}" y="${ly}" text-anchor="${anchor}" font-family="Times New Roman, serif" font-size="11.5" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'column') {
    const w = u.w || 32, h = u.h || 136, trays = u.trays || 7;
    const x = u.cx - w / 2, y = u.cy - h / 2;
    const fill = style === 'd40' ? 'url(#colBlue)' : '#DCDFE6';
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" ry="14" fill="${fill}" stroke="#111827" stroke-width="1.7"/>`);
    const topY = y + 18, botY = y + h - 18;
    for (let i = 0; i < trays; i++) {
      const ty = topY + (botY - topY) * i / Math.max(1, trays - 1);
      const x1 = i % 2 === 0 ? x + 2 : x + 6;
      const x2 = i % 2 === 0 ? x + w - 6 : x + w - 2;
      out.push(`<line x1="${x1}" y1="${ty.toFixed(1)}" x2="${x2}" y2="${ty.toFixed(1)}" stroke="#111827" stroke-width="1.1"/>`);
    }
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? y - 6 : y + h + 14;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="12" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'pump') {
    const r = 11, dir = u.dir || 'R';
    const fill = style === 'd40' ? 'url(#compRedR)' : '#C7CCD4';
    // Stand + circle + tangential discharge nozzle (D27/D40 standard pump!)
    out.push(`<polygon points="${u.cx - 8},${u.cy + r + 3} ${u.cx + 8},${u.cy + r + 3} ${u.cx + 5},${u.cy + 4} ${u.cx - 5},${u.cy + 4}" fill="${fill}" stroke="#111827" stroke-width="1.3"/>`);
    const nx = dir === 'R' ? u.cx : u.cx - 12;
    out.push(`<rect x="${nx}" y="${u.cy - r}" width="12" height="6" fill="${fill}" stroke="#111827" stroke-width="1.3"/>`);
    out.push(`<circle cx="${u.cx}" cy="${u.cy}" r="${r}" fill="${fill}" stroke="#111827" stroke-width="1.6"/>`);
    out.push(`<circle cx="${u.cx}" cy="${u.cy}" r="3.5" fill="#FFFFFF" stroke="#111827" stroke-width="1.2"/>`);
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? u.cy - r - 6 : u.cy + r + 16;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11.5" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'reactor') {
    const w = u.w || 26, h = u.h || 56;
    const x = u.cx - w / 2, y = u.cy - h / 2;
    const fill = style === 'd40' ? 'url(#loadRed)' : '#DCDFE6';
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" ry="10" fill="${fill}" stroke="#111827" stroke-width="1.6"/>`);
    out.push(`<rect x="${x}" y="${y + 11}" width="${w}" height="${h - 22}" fill="#FFFFFF" fill-opacity="0.7" stroke="#111827" stroke-width="1.1"/>`);
    out.push(`<line x1="${x}" y1="${y + 11}" x2="${x + w}" y2="${y + h - 11}" stroke="#111827" stroke-width="1.2"/>`);
    out.push(`<line x1="${x + w}" y1="${y + 11}" x2="${x}" y2="${y + h - 11}" stroke="#111827" stroke-width="1.2"/>`);
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? y - 6 : y + h + 14;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11.5" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'recycle') {
    const s = 13;
    out.push(`<polygon points="${u.cx},${u.cy - s} ${u.cx + s},${u.cy} ${u.cx},${u.cy + s} ${u.cx - s},${u.cy}" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.5"/>`);
    out.push(`<text x="${u.cx}" y="${u.cy + 4}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11" font-style="italic" font-weight="700" fill="#111827">R</text>`);
    if (u.id) {
      const lp = u.labelPos || 'bottom';
      const ly = lp === 'top' ? u.cy - s - 5 : u.cy + s + 13;
      out.push(`<text x="${u.cx}" y="${ly}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11" font-weight="700" fill="#111827">${esc(u.id)}</text>`);
    }
  }
  else if (u.type === 'controller') {
    // H22 Signature: Vivid Red PID Controller Circle with uniform crisp font!
    const r = u.r || 15;
    out.push(`<circle cx="${u.cx}" cy="${u.cy}" r="${r}" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.8"/>`);
    out.push(`<line x1="${u.cx - r}" y1="${u.cy}" x2="${u.cx + r}" y2="${u.cy}" stroke="#DC2626" stroke-width="1.0"/>`);
    const parts = String(u.id || 'PID').split('-');
    if (parts.length >= 2) {
      out.push(`<text x="${u.cx}" y="${u.cy - 2.5}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9.5" font-weight="700" fill="#DC2626">${esc(parts[0])}</text>`);
      out.push(`<text x="${u.cx}" y="${u.cy + 9.5}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" font-weight="700" fill="#DC2626">${esc(parts.slice(1).join('-'))}</text>`);
    } else {
      out.push(`<text x="${u.cx}" y="${u.cy + 3.5}" text-anchor="middle" font-family="Times New Roman, serif" font-size="10" font-weight="700" fill="#DC2626">${esc(u.id)}</text>`);
    }
  }
  return `<g>${out.join('')}</g>`;
}

function drawLegendMiniIcon(kind, cx, cy, style, drive, spec) {
  const hpCol = resolveColor(spec, 'hp');
  const lpCol = resolveColor(spec, 'lp');
  if (kind === 'coldbox') {
    const x = cx - 15, y = cy - 12;
    if (style === 'd40') {
      return `<rect x="${x}" y="${y}" width="30" height="24" fill="#fff" stroke="#111827" stroke-width="1.2"/>
        <line x1="${x + 4}" y1="${y}" x2="${x + 4}" y2="${y + 24}" stroke="#111827" stroke-width="0.9"/>
        <line x1="${x + 26}" y1="${y}" x2="${x + 26}" y2="${y + 24}" stroke="#111827" stroke-width="0.9"/>
        <line x1="${x}" y1="${y + 12}" x2="${x + 30}" y2="${y + 12}" stroke="#111827" stroke-width="1"/>
        <path d="${sharpZigzag(x + 4, x + 26, y + 6, 3.2, 3, 1.2)}" fill="none" stroke="${hpCol}" stroke-width="1.2"/>
        <path d="${sharpZigzag(x + 4, x + 26, y + 18, 3.2, 3, 1.2)}" fill="none" stroke="${lpCol}" stroke-width="1.2"/>`;
    }
    return `<rect x="${x}" y="${y}" width="30" height="24" fill="#DCDFE6" stroke="#111827" stroke-width="1.5"/>
      <path d="${sharpZigzag(x, x + 30, y + 6.5, 3.3, 3, 2)}" fill="none" stroke="${hpCol}" stroke-width="1.3"/>
      <path d="${sharpZigzag(x, x + 30, y + 17.5, 3.3, 3, 2)}" fill="none" stroke="${lpCol}" stroke-width="1.3"/>`;
  }
  if (kind === 'compressor') {
    const fill = style === 'd40' ? 'url(#compRedR)' : '#C7CCD4';
    if (drive === 'd27_block') {
      return `<rect x="${cx + 10}" y="${cy - 2}" width="5" height="4" fill="#fff" stroke="#111827" stroke-width="1.1"/>
        <rect x="${cx + 15}" y="${cy - 4.2}" width="8.5" height="8.5" fill="#E5E7EB" stroke="#111827" stroke-width="1.2"/>
        <polygon points="${cx - 10},${cy - 9.5} ${cx + 10},${cy - 4.8} ${cx + 10},${cy + 4.8} ${cx - 10},${cy + 9.5}" fill="${fill}" stroke="#111827" stroke-width="1.3"/>`;
    }
    return `<rect x="${cx - 14}" y="${cy - 1.8}" width="4" height="3.6" fill="#fff" stroke="#111827" stroke-width="1.1"/>
      <circle cx="${cx - 21}" cy="${cy}" r="7.5" fill="#D5D8DE" stroke="#111827" stroke-width="1.2"/>
      <text x="${cx - 21}" y="${cy + 3.2}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" font-weight="700" fill="#111827">M</text>
      <polygon points="${cx - 10},${cy - 9.5} ${cx + 10},${cy - 4.8} ${cx + 10},${cy + 4.8} ${cx - 10},${cy + 9.5}" fill="${fill}" stroke="#111827" stroke-width="1.3"/>`;
  }
  if (kind === 'expander') {
    const fill = style === 'd40' ? 'url(#expGreenR)' : '#E5E7EB';
    if (drive === 'd27_block') {
      return `<rect x="${cx - 15}" y="${cy - 2}" width="5" height="4" fill="#fff" stroke="#111827" stroke-width="1.1"/>
        <rect x="${cx - 23.5}" y="${cy - 4.2}" width="8.5" height="8.5" fill="#E5E7EB" stroke="#111827" stroke-width="1.2"/>
        <polygon points="${cx - 10},${cy - 4.8} ${cx + 10},${cy - 9.5} ${cx + 10},${cy + 9.5} ${cx - 10},${cy + 4.8}" fill="${fill}" stroke="#111827" stroke-width="1.3"/>`;
    }
    return `<rect x="${cx - 14}" y="${cy - 1.8}" width="4" height="3.6" fill="#fff" stroke="#111827" stroke-width="1.1"/>
      <circle cx="${cx - 21}" cy="${cy}" r="7.5" fill="#E5E7EB" stroke="#111827" stroke-width="1.2"/>
      <text x="${cx - 21}" y="${cy + 3.2}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" font-weight="700" fill="#111827">G</text>
      <polygon points="${cx - 10},${cy - 4.8} ${cx + 10},${cy - 9.5} ${cx + 10},${cy + 9.5} ${cx - 10},${cy + 4.8}" fill="${fill}" stroke="#111827" stroke-width="1.3"/>`;
  }
  if (kind === 'cooler') {
    return `<circle cx="${cx}" cy="${cy}" r="9.5" fill="${style === 'd40' ? 'url(#coolBlue)' : '#C7CCD4'}" stroke="#111827" stroke-width="1.3"/>
      <path d="M ${cx - 8.5} ${cy} L ${cx - 4} ${cy - 4} L ${cx + 4} ${cy + 4} L ${cx + 8.5} ${cy}" fill="none" stroke="#111827" stroke-width="1.1"/>
      <line x1="${cx + 10}" y1="${cy - 10}" x2="${cx - 10}" y2="${cy + 10}" stroke="#111827" stroke-width="1.1"/>`;
  }
  if (kind === 'valve') {
    const f = style === 'd40' ? '#22C55E' : '#fff';
    return `<polygon points="${cx - 9},${cy - 5.5} ${cx},${cy} ${cx - 9},${cy + 5.5}" fill="${f}" stroke="#111827" stroke-width="1.2"/>
      <polygon points="${cx + 9},${cy - 5.5} ${cx},${cy} ${cx + 9},${cy + 5.5}" fill="${f}" stroke="#111827" stroke-width="1.2"/>`;
  }
  if (kind === 'tee' || kind === 'mixer') {
    return `<polygon points="${cx - 7},${cy} ${cx + 8},${cy - 8.5} ${cx + 8},${cy + 8.5}" fill="${style === 'd40' ? 'url(#teeYellow)' : '#E5E7EB'}" stroke="#111827" stroke-width="1.2"/>`;
  }
  if (kind === 'separator') {
    return `<rect x="${cx - 6}" y="${cy - 12}" width="12" height="24" rx="6" ry="5" fill="${style === 'd40' ? 'url(#sepGold)' : '#DCDFE6'}" stroke="#111827" stroke-width="1.2"/>`;
  }
  if (kind === 'column') {
    return `<rect x="${cx - 6}" y="${cy - 13}" width="12" height="26" rx="6" ry="5" fill="${style === 'd40' ? 'url(#colBlue)' : '#DCDFE6'}" stroke="#111827" stroke-width="1.2"/>
      <line x1="${cx - 5}" y1="${cy - 4}" x2="${cx + 3}" y2="${cy - 4}" stroke="#111827" stroke-width="0.9"/>
      <line x1="${cx - 3}" y1="${cy + 4}" x2="${cx + 5}" y2="${cy + 4}" stroke="#111827" stroke-width="0.9"/>`;
  }
  if (kind === 'pump') {
    const f = style === 'd40' ? 'url(#compRedR)' : '#C7CCD4';
    return `<rect x="${cx}" y="${cy - 8}" width="9" height="4.5" fill="${f}" stroke="#111827" stroke-width="1.1"/>
      <circle cx="${cx}" cy="${cy}" r="8" fill="${f}" stroke="#111827" stroke-width="1.2"/>`;
  }
  if (kind === 'recycle') {
    return `<polygon points="${cx},${cy - 9} ${cx + 9},${cy} ${cx},${cy + 9} ${cx - 9},${cy}" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.2"/>
      <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-family="Times New Roman, serif" font-size="8.5" font-style="italic" font-weight="700" fill="#111827">R</text>`;
  }
  if (kind === 'controller') {
    return `<circle cx="${cx}" cy="${cy}" r="9.5" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.4"/>
      <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-family="Times New Roman, serif" font-size="7.5" font-weight="700" fill="#DC2626">PID</text>`;
  }
  return '';
}

function renderFlowsheetSVG(spec) {
  const W = spec.width || 1040;
  const H = spec.height || 560;
  const style = spec.theme || 'd40';
  const drive = spec.driveStyle || (style === 'd26' ? 'd26_motor' : 'd27_block');
  const defaultTagMode = spec.tagMode || (style === 'd26' ? 'd26box' : 'plain');
  const defaultSw = spec.streamWidth || (style === 'd26' ? 2.0 : 1.85);

  const parts = [];
  parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);

  // Collect all unique stream colors for crisp vector arrowheads
  const colorToMarker = new Map();
  let mkIdx = 0;
  function getMarker(hex) {
    if (!colorToMarker.has(hex)) colorToMarker.set(hex, `mk${mkIdx++}`);
    return colorToMarker.get(hex);
  }
  for (const s of (spec.streams || [])) {
    if (s.arrow !== false) getMarker(resolveColor(spec, s.colorKey || s.color));
  }

  parts.push(`<defs>
    <linearGradient id="compRedR" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#FF2222"/></linearGradient>
    <linearGradient id="compRedL" x1="1" y1="0" x2="0" y2="0"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#FF2222"/></linearGradient>
    <linearGradient id="expGreenR" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#22C55E"/></linearGradient>
    <linearGradient id="coolBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E0F2FE"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient>
    <linearGradient id="loadRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FEE2E2"/><stop offset="100%" stop-color="#F87171"/></linearGradient>
    <linearGradient id="teeYellow" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="100%" stop-color="#FACC15"/></linearGradient>
    <linearGradient id="mixOrange" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FFEDD5"/><stop offset="100%" stop-color="#FB923C"/></linearGradient>
    <linearGradient id="sepGold" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FEF3C7"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>
    <linearGradient id="colBlue" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#EFF6FF"/><stop offset="100%" stop-color="#93C5FD"/></linearGradient>`);
  for (const [col, id] of colorToMarker.entries()) {
    parts.push(`<marker id="${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5.4" markerHeight="5.4" orient="auto-start-reverse"><path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="${col}"/></marker>`);
  }
  parts.push(`</defs>`);
  parts.push(`<rect width="${W}" height="${H}" fill="#FFFFFF"/>`);

  // 1. Optional Top Horizontal Legend Bar (D26 style — proportional text-width spacing!)
  if (spec.topLegend && spec.topLegend.length > 0) {
    const items = spec.topLegend;
    const itemW = items.map(it => 31 + Math.ceil((it.label || '').length * 6.8 + 4));
    const sumW = itemW.reduce((a, b) => a + b, 0);
    const gap = items.length > 1 ? Math.max(20, Math.min(44, Math.floor((W - 88 - sumW) / (items.length - 1)))) : 0;
    const totalW = sumW + gap * Math.max(0, items.length - 1);
    let lx = Math.max(20, Math.round((W - totalW) / 2));
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const col = resolveColor(spec, item.colorKey || item.color);
      parts.push(`<rect x="${lx}" y="14" width="24" height="5" fill="${col}"/>`);
      parts.push(`<text x="${lx + 31}" y="21" font-family="Times New Roman, serif" font-size="13" font-weight="700" fill="#111827">${esc(item.label)}</text>`);
      lx += itemW[i] + gap;
    }
  }

  // 2. Dashed Subsystem Frames (D40 style)
  for (const z of (spec.zones || [])) {
    const col = resolveColor(spec, z.colorKey || z.color);
    parts.push(`<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="none" stroke="${col}" stroke-width="1.3" stroke-dasharray="6,4"/>`);
    if (z.title) {
      const pos = z.titlePos || 'tl';
      const tx = (pos === 'tr' || pos === 'br') ? (z.x + z.w - 10) : (z.x + 10);
      const ty = (pos === 'bl' || pos === 'br') ? (z.y + z.h - 9) : (z.y + 16);
      const anc = (pos === 'tr' || pos === 'br') ? 'end' : 'start';
      parts.push(`<text x="${tx}" y="${ty}" text-anchor="${anc}" font-family="Times New Roman, serif" font-size="12.5" font-weight="700" fill="${col}">${esc(z.title)}</text>`);
    }
  }

  // 3. Streams (orthogonal polylines + optional gap breaks + mid-arrows + automated boxed-tag span audit!)
  const warnings = [];
  for (const s of (spec.streams || [])) {
    const col = resolveColor(spec, s.colorKey || s.color);
    const sw = s.width || (s.dashed ? 1.25 : defaultSw);
    const dash = s.dashed ? ` stroke-dasharray="${typeof s.dashed === 'string' ? s.dashed : '4,3'}"` : '';
    const mk = s.arrow !== false ? ` marker-end="url(#${getMarker(col)})"` : '';
    const d = s.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
    parts.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="miter" stroke-linecap="butt"${dash}${mk}/>`);

    // Render crisp white gap breaks at controlled crossings
    for (const br of (s.breaks || [])) {
      const g = br.gap || 10;
      if (br.axis === 'h') {
        parts.push(`<line x1="${br.x - g / 2}" y1="${br.y}" x2="${br.x + g / 2}" y2="${br.y}" stroke="#FFFFFF" stroke-width="${sw + 3.5}"/>`);
      } else {
        parts.push(`<line x1="${br.x}" y1="${br.y - g / 2}" x2="${br.x}" y2="${br.y + g / 2}" stroke="#FFFFFF" stroke-width="${sw + 3.5}"/>`);
      }
    }
    for (const ma of (s.midArrows || [])) {
      parts.push(midArrow(ma.x, ma.y, ma.dir, col));
    }

    // Automated v0.3 Boxed-Tag Minimum Clear Span Audit!
    const tMode = (s.tag && s.tag.mode) || defaultTagMode;
    if (s.tag && tMode === 'd26box' && s.pts.length === 2) {
      const segLen = Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]);
      const bw = Math.max(22, String(s.tag.text || s.id || '').length * 6.8 + 8);
      if (segLen < bw + 26) {
        warnings.push(`Boxed-tag crowding warning on '${s.tag.text || s.id}': net segment ${segLen.toFixed(0)} px < recommended ${(bw + 28).toFixed(0)} px`);
      }
    }
  }

  // 4. Equipment Units (drawn on top of pipe endpoints for razor-crisp junctions!)
  for (const u of (spec.units || [])) {
    parts.push(drawUnit(u, spec));
  }

  // 5. Stream Tags (drawn above units & pipes so boxes never get covered!)
  for (const s of (spec.streams || [])) {
    if (!s.tag) continue;
    const col = resolveColor(spec, s.colorKey || s.color);
    const mode = s.tag.mode || defaultTagMode;
    parts.push(drawStreamTag(s.tag.x, s.tag.y, s.tag.text ?? s.id, col, mode, s.tag.size || 11));
  }

  // 6. Minimal Annotations (e.g. Qload)
  for (const a of (spec.annotations || [])) {
    const col = resolveColor(spec, a.colorKey || a.color);
    parts.push(`<text x="${a.x}" y="${a.y}" text-anchor="${a.anchor || 'middle'}" font-family="Times New Roman, serif" font-size="${a.size || 11}" font-weight="700" fill="${col}">${esc(a.text)}</text>`);
  }

  // 7. Compact Bottom Legend Box (with automatic minimum height safeguard so footer/streamLines NEVER overflow!)
  if (spec.legend) {
    const L = spec.legend;
    const cols = L.cols || 3;
    const items = L.items || [];
    const rows = Math.ceil(items.length / cols);
    const sepY = L.y + 18 + rows * 36;
    const sLines = L.streamLines || [];
    const extraH = sLines.length > 0 ? (Math.ceil(sLines.length / 2) * 18 + 20) : (L.footerNote ? 30 : 8);
    const minLh = (sepY - L.y) + extraH;
    const lh = Math.max(L.h || 0, minLh);
    if (L.h && L.h < minLh) {
      warnings.push(`Legend height auto-expanded from ${L.h} px to ${lh} px to prevent footer/streamLines overflow`);
    }
    if (L.y + lh > H - 8) {
      warnings.push(`Legend bottom (${L.y + lh}) too close to canvas bottom (${H}); increase canvas height to >= ${L.y + lh + 16}`);
    }
    parts.push(`<rect x="${L.x}" y="${L.y}" width="${L.w}" height="${lh}" fill="#FFFFFF" stroke="#111827" stroke-width="1.2" stroke-dasharray="5,3"/>`);
    const colW = (L.w - 24) / cols;
    for (let i = 0; i < items.length; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      const ix = L.x + 36 + c * colW;
      const iy = L.y + 26 + r * 36;
      parts.push(drawLegendMiniIcon(items[i].icon, ix, iy, style, drive, spec));
      const textOff = (items[i].icon === 'compressor' && drive === 'd27_block') ? 30 : 22;
      parts.push(`<text x="${ix + textOff}" y="${iy + 4}" font-family="Times New Roman, serif" font-size="11.5" font-weight="700" fill="#111827">${esc(items[i].label)}</text>`);
    }
    if (sLines.length > 0) {
      parts.push(`<line x1="${L.x + 12}" y1="${sepY}" x2="${L.x + L.w - 12}" y2="${sepY}" stroke="#CBD5E1" stroke-width="1"/>`);
      const sCols = 2;
      const sColW = (L.w - 28) / sCols;
      for (let i = 0; i < sLines.length; i++) {
        const sl = sLines[i];
        const col = resolveColor(spec, sl.colorKey || sl.color);
        const sx = L.x + 18 + (i % sCols) * sColW;
        const sy = sepY + 18 + Math.floor(i / sCols) * 18;
        const dash = sl.dashed ? ' stroke-dasharray="4,3"' : '';
        parts.push(`<line x1="${sx}" y1="${sy}" x2="${sx + 26}" y2="${sy}" stroke="${col}" stroke-width="${sl.dashed ? 1.4 : 2.1}"${dash}/>`);
        parts.push(midArrow(sx + 25, sy, 'R', col, 4.2));
        parts.push(`<text x="${sx + 34}" y="${sy + 3.8}" font-family="Times New Roman, serif" font-size="11" font-weight="700" fill="#111827">${esc(sl.label)}</text>`);
      }
    } else if (L.footerNote) {
      parts.push(`<line x1="${L.x + 12}" y1="${sepY}" x2="${L.x + L.w - 12}" y2="${sepY}" stroke="#CBD5E1" stroke-width="1"/>`);
      parts.push(`<text x="${L.x + L.w / 2}" y="${sepY + 19}" text-anchor="middle" font-family="Times New Roman, serif" font-size="11" font-weight="700" fill="#374151">${esc(L.footerNote)}</text>`);
    }
  }

  // 8. Automatic 4-Quadrant Balance / Diagonal Staircase Dead-Space Audit
  const units = spec.units || [];
  if (units.length >= 6) {
    const topY = (spec.topLegend && spec.topLegend.length) ? 44 : 16;
    const botY = spec.legend ? spec.legend.y : (H - 16);
    const midX = W / 2, midY = (topY + botY) / 2;
    const q = { TL: 0, TR: 0, BL: 0, BR: 0 };
    for (const u of units) {
      let x0, x1, y0, y1;
      if (u.type === 'coldbox') {
        const w = u.w || 62;
        const h = u.h || ((u.passes ? u.passes.length : 2) * (u.pitch || 30));
        x0 = u.x; x1 = u.x + w; y0 = u.y; y1 = u.y + h;
      } else {
        const hw = (u.w || 28) / 2, hh = (u.h || 28) / 2;
        x0 = (u.cx || 0) - hw; x1 = (u.cx || 0) + hw;
        y0 = (u.cy || 0) - hh; y1 = (u.cy || 0) + hh;
      }
      if (x0 < midX && y0 < midY) q.TL++;
      if (x1 > midX && y0 < midY) q.TR++;
      if (x0 < midX && y1 > midY) q.BL++;
      if (x1 > midX && y1 > midY) q.BR++;
    }
    const emptyQs = Object.entries(q).filter(([, c]) => c === 0).map(([k]) => k);
    if (emptyQs.length >= 2) {
      warnings.push(`Layout imbalance: ${emptyQs.join(' & ')} quadrants contain 0 equipment (diagonal staircase dead space); consider folding multi-stage trains into 2 compact rows aligned with main HX/column.`);
    }
  }

  parts.push(`</svg>`);
  return { svg: parts.join('\n'), W, H, warnings };
}

// CLI execution
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const args = parseArgs(process.argv);
  if (args.schema) {
    console.log(SCHEMA_HELP);
    process.exit(0);
  }
  if (!args.input || !args.out) {
    console.error('Usage: node flowsheet_renderer.mjs --input spec.json --out ./prefix [--theme d40|d26] [--scale 2]');
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(args.input, 'utf8').replace(/^\uFEFF/, ''));
  if (args.theme) spec.theme = args.theme;
  const { svg, W, H, warnings } = renderFlowsheetSVG(spec);

  const svgPath = args.out.endsWith('.svg') ? args.out : `${args.out}.svg`;
  const pngPath = svgPath.replace(/\.svg$/i, '.png');
  const htmlPath = svgPath.replace(/\.svg$/i, '_tmp_render.html');

  fs.mkdirSync(path.dirname(path.resolve(svgPath)), { recursive: true });
  fs.writeFileSync(svgPath, svg, 'utf8');

  const scale = Number(args.scale || 2);
  const browser = args['no-png'] ? null : findBrowser();
  if (browser) {
    fs.writeFileSync(htmlPath, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff;overflow:hidden;}</style></head><body>${svg}</body></html>`, 'utf8');
    execFileSync(browser, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars',
      `--window-size=${W},${H}`, `--force-device-scale-factor=${scale}`,
      `--screenshot=${pngPath}`, `file:///${path.resolve(htmlPath).replace(/\\/g, '/')}`
    ], { stdio: 'inherit' });
    try { fs.unlinkSync(htmlPath); } catch {}
    console.log(`Rendered ${svgPath} & ${pngPath} (${W}x${H} @${scale}x, ${Math.round(fs.statSync(pngPath).size / 1024)} KB)`);
  } else {
    console.log(`Rendered ${svgPath} (${W}x${H}); PNG skipped (${args['no-png'] ? '--no-png' : 'Chrome/Edge not found — set CHROME_PATH to enable PNG export'}).`);
  }
  if (warnings.length) {
    console.warn('QUALITY AUDIT WARNINGS:\n  - ' + warnings.join('\n  - '));
  } else {
    console.log('Quality audit: 0 crowding warnings.');
  }
}
