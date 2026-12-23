#!/usr/bin/env node
/**
 * Generic GB18030-lossless ('latin1') Aspen HYSYS <PFDs> XML Affine Layout Tool
 * + Strict 1:1 Aspect-Ratio Chrome HiDPI SVG->PNG Renderer.
 *
 * Commands:
 *   node hysys_xml_layout.mjs apply  --base base.xml --layout layout.json --out out.xml
 *   node hysys_xml_layout.mjs render --svg  out.svg  --png    out.png     [--width 1400] [--scale 2]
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

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = (i + 1 < argv.length && !argv[i + 1].startsWith('--')) ? argv[++i] : true;
      args[k] = v;
    } else {
      args._.push(argv[i]);
    }
  }
  return args;
}

function matForStream(dir) {
  if (dir === 'R') return { Sx1: 1, Sx2: 0, Sy1: 0, Sy2: 1, Tx: 0, Ty: 0 };
  if (dir === 'L') return { Sx1: -1, Sx2: 0, Sy1: 0, Sy2: 1, Tx: 34, Ty: 0 };
  if (dir === 'D') return { Sx1: 0, Sx2: -1, Sy1: 1, Sy2: 0, Tx: 0, Ty: 34 };
  if (dir === 'U') return { Sx1: 0, Sx2: 1, Sy1: -1, Sy2: 0, Tx: 12, Ty: 0 };
  throw new Error(`Invalid stream direction '${dir}' (expected R|L|U|D)`);
}

function matForOp(mode, w, h, sx = 1, sy = 1) {
  if (mode === 'N')  return { Sx1:  sx, Sx2: 0, Sy1: 0, Sy2:  sy, Tx: 0,      Ty: 0 };
  if (mode === 'FH') return { Sx1: -sx, Sx2: 0, Sy1: 0, Sy2:  sy, Tx: w * sx, Ty: 0 };
  if (mode === 'FV') return { Sx1:  sx, Sx2: 0, Sy1: 0, Sy2: -sy, Tx: 0,      Ty: h * sy };
  if (mode === 'R2') return { Sx1: -sx, Sx2: 0, Sy1: 0, Sy2: -sy, Tx: w * sx, Ty: h * sy };
  throw new Error(`Invalid op orientation '${mode}' (expected N|FH|FV|R2)`);
}

function setParam(block, tag, val, valType = 'Real') {
  const re = new RegExp(`(<${tag}\\b[^>]*>\\s*<Value>)([^<]*)(</Value>)`);
  if (re.test(block)) return block.replace(re, `$1${val}$3`);
  const ins = `<${tag} OwnerType="FlowShtObject" OwnerName="Main" Type="Param">\r\n\t\t\t\t\t\t<Value>${val}</Value>\r\n\t\t\t\t\t\t<ValueType>${valType}</ValueType>\r\n\t\t\t\t\t</${tag}>\r\n\t\t\t\t\t`;
  return block.replace('<UserPositioned', ins + '<UserPositioned');
}

function cmdApply(args) {
  if (!args.base || !args.layout || !args.out) {
    throw new Error('Usage: apply --base base.xml --layout layout.json --out out.xml');
  }
  // CRITICAL: Read & write HYSYS XML strictly in 'latin1' to keep GB18030 Chinese bytes 100% lossless!
  const srcXml = fs.readFileSync(args.base, 'latin1');
  const layout = JSON.parse(fs.readFileSync(args.layout, 'utf8').replace(/^\uFEFF/, ''));
  const specMap = {};

  for (const op of (layout.operations || [])) {
    specMap[op.name] = {
      x: op.x,
      y: op.y,
      mat: matForOp(op.mode || 'N', op.w || 68, op.h || 68, op.sx ?? 1, op.sy ?? 1)
    };
  }
  for (const st of (layout.streams || [])) {
    specMap[st.name] = {
      x: st.x,
      y: st.y,
      mat: matForStream(st.dir || 'R')
    };
  }

  const pfdStart = srcXml.indexOf('<PFDs>');
  if (pfdStart < 0) throw new Error('No <PFDs> section found in base XML');
  const before = srcXml.slice(0, pfdStart);
  let pfdSec = srcXml.slice(pfdStart);

  let applied = 0;
  pfdSec = pfdSec.replace(/<FSO\b[\s\S]*?<\/FSO>/g, block => {
    const nm = block.match(/<FSOName[^>]*>\s*<Value>([^<]+)<\/Value>/);
    if (!nm || !specMap[nm[1]]) return block;
    const sp = specMap[nm[1]];
    let b = block;
    b = setParam(b, 'X', String(sp.x));
    b = setParam(b, 'Y', String(sp.y));
    b = setParam(b, 'UserPositioned', 'True', 'Text');
    if (sp.mat) {
      b = setParam(b, 'Sx1', String(sp.mat.Sx1));
      b = setParam(b, 'Sx2', String(sp.mat.Sx2));
      b = setParam(b, 'Sy1', String(sp.mat.Sy1));
      b = setParam(b, 'Sy2', String(sp.mat.Sy2));
      b = setParam(b, 'Tx',  String(sp.mat.Tx));
      b = setParam(b, 'Ty',  String(sp.mat.Ty));
    }
    applied++;
    return b;
  });

  fs.writeFileSync(args.out, before + pfdSec, 'latin1');
  console.log(`Applied ${applied}/${Object.keys(specMap).length} <FSO> entries (GB18030 lossless) -> ${args.out}`);
}

function cmdRender(args) {
  if (!args.svg || !args.png) {
    throw new Error('Usage: render --svg in.svg --png out.png [--width 1400] [--scale 2]');
  }
  let svg = fs.readFileSync(args.svg, 'utf8');
  svg = svg.replace(/^[\s\S]*?(?=<svg\b)/i, '');
  const vbMatch = svg.match(/viewBox=['"]([^'"]+)['"]/i);
  if (!vbMatch) throw new Error('Missing viewBox in HYSYS SVG');
  const [, , vw, vh] = vbMatch[1].trim().split(/[\s,]+/).map(Number);

  const targetW = Number(args.width || 1400);
  const scale = Number(args.scale || 2);
  // Strict 1:1 native aspect ratio (zero distortion!)
  const targetH = Math.round(targetW * vh / vw);

  const htmlPath = args.png.replace(/\.png$/i, '_render.html');
  fs.writeFileSync(
    htmlPath,
    `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff;overflow:hidden;}svg{display:block;width:${targetW}px;height:${targetH}px;}</style></head><body>${svg}</body></html>`,
    'utf8'
  );

  const browser = findBrowser();
  if (!browser) throw new Error('Chrome/Edge executable not found. Set CHROME_PATH environment variable.');
  execFileSync(browser, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    `--window-size=${targetW},${targetH}`, `--force-device-scale-factor=${scale}`,
    `--screenshot=${args.png}`, `file:///${path.resolve(htmlPath).replace(/\\/g, '/')}`
  ], { stdio: 'inherit' });

  try { fs.unlinkSync(htmlPath); } catch {}
  console.log(`Rendered 1:1 HYSYS PNG: ${targetW}x${targetH} @${scale}x (aspect ${(vw / vh).toFixed(3)}) -> ${args.png}`);
}

const args = parseArgs(process.argv);
const cmd = args._[0];
if (cmd === 'apply') cmdApply(args);
else if (cmd === 'render') cmdRender(args);
else {
  console.log('Usage:\n  node hysys_xml_layout.mjs apply --base <base.xml> --layout <layout.json> --out <out.xml>\n  node hysys_xml_layout.mjs render --svg <in.svg> --png <out.png> [--width 1400] [--scale 2]');
  process.exit(1);
}
