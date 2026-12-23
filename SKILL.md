---
name: process-flowsheet
description: >-
  Organize native Aspen HYSYS process flow diagrams (.hsc) and draw publication-grade
  chemical/cryogenic process flowsheets (SVG, HiDPI PNG, editable PPTX, and Visio VSDX)
  with strict orthogonal minimal-bend routing, collinear multi-stream cold boxes,
  engineering-accurate turbomachinery icons, and semantic cycle stream naming. Use
  whenever the user asks to organize/clean up an Aspen HYSYS flowsheet, generate a
  process flowsheet from text/images/simulation data, redraw a messy flowsheet, or
  export an approved flowsheet to PowerPoint (.pptx) or Visio (.vsdx).
---

# Process Flowsheet Dual-Track Engineering Skill (`process-flowsheet`)

Standardized dual-track workflow, verified Aspen HYSYS V15 automation toolkit, and
publication-grade vector/PPTX/VSDX generator distilled from 71 high-impact journal
flowsheets (`H06/H08/H09/H18/H22` and `D26/D27/D34/D40`) and end-to-end real-case
validation.

## Track Selection & Operating Principles

Always identify which track applies (or offer both when appropriate):

- **Track 1 — Aspen HYSYS Native Organization** (for `.hsc` simulation files):
  - **Never fake a HYSYS screenshot by hand-drawing an SVG.** Always modify a safe copy of the real `.hsc` inside Aspen HYSYS (`NEVER` overwrite the user's original file) and export via native `PFD.ExportSvg` at strict **1:1 `viewBox` ratio**.
  - **Zero thermodynamic drift**: Record key metrics (`MinApproach`, `Duty`, outlet `T`/`P`/`VF`) before and after layout/pass adjustments and confirm 4-decimal invariance.
  - **Two standard HYSYS layout strategies**:
    - **Scheme A (`H09` Slender Resized Cold Boxes, recommended for multi-HEX cryogenic cases)**: Keep **`|Sx1| = 1.0`** (slender, never bloated) and apply a uniform **`|Sy2| = 2.0`** across all `LNG1` cold boxes (`68×136` for 2-pass, `68×176` for 3-pass → `40.0`-unit pass pitch → `Δy = 0` straight lines with zero label-on-pipe overlap).
    - **Scheme B (`H18` Native `1.0×` Sizes + Separated Stream Lanes)**: Keep native `1.0×` icon dimensions (`68×68` / `68×88`), widen inter-HEX gaps (`150–160` units), keep hot streams dead-straight, and step cold return stream arrows down `24–30` units into a dedicated lower lane.
- **Track 2 — Publication-Grade Drawn Flowsheets** (from prose, sketches, tables, messy diagrams, or `.hsc` topology):
  - **Preview-First Gate**: Always render 2× HiDPI PNG previews first and inspect every image via `read_file` before presenting to the user. **Only export `.pptx` / `.vsdx` after the user confirms the preview** (or explicitly asks for direct export).
  - **Two approved publication themes**:
    - **`d40` (`D40` + `D27` Square Drive)**: Compartmented white header-cell cold boxes, crisp red/green/blue gradients, dashed subsystem frames (2–4 word titles), unboxed `Times New Roman` stream tags, `D27` narrow-end square drive/brake block with radial top gas ports.
    - **`d26` (`D26/D27` + `(M)/(G)` Motor/Generator)**: Light-grey solid cold boxes with zero-gap wall-to-wall 60° sharp zigzags, top horizontal cycle legend bar, `D26` `(M)`/`(G)` circular motor/generator badges with radial top ports, boxed white-fill cycle-colored stream tags (`L_net ≥ 58–60 px`).

Full engineering specification and icon/matrix catalogs:
- [spec_v1.0.md](./references/spec_v1.0.md)
- [icon_and_color_catalog.md](./references/icon_and_color_catalog.md)

---

## Non-Negotiable Quality Rules

1. **No Text Clutter**: Never add big title banners, subtitles, long captions, or parameter summary boxes inside drawn flowsheets; papers/slides carry their own figure captions.
2. **Semantic Cycle Naming**: Rename raw jump-numbered simulation streams (`1..10, 12..37`) by process cycle in flow order (e.g., `P1–Pn` Precooling, `H1–Hn` / `L1–Ln` Main/Liquefaction, `MR1–MRn`, `NG1–NGn`).
3. **Engineering-Accurate Turbomachinery**: Never draw bare blunt trapezoids or stab gas pipes straight through a drive shaft. Compressors (wide→narrow) and Expanders (narrow→wide) must use **radial top-edge vertical ports (`↓`/`↑`)** tucked `20–22 px` below the cooler pipe rail, with either **`D27` square drive block** or **`D26` `(M)`/`(G)` circular badge**.
4. **Boxed-Tag Minimum Span (`d26` mode)**: Every segment holding a boxed tag (`w_box ≈ 28 px`) MUST satisfy net clear span $L_{\text{net}} \ge w_{\text{box}} + 30\text{ px} \approx 58\text{–}60\text{ px}$ (especially around `TEE`, `MIX`, `VLV`).
5. **Strict 1:1 Native HYSYS Ratio & GB18030 XML Safety**:
   - Always read/write HYSYS `.xml` in raw byte-preserving `'latin1'` mode (never UTF-8) to preserve `GB18030` Chinese pass names & specs.
   - Always set `$hyApp.Visible = $true`, `$hyCase.Visible = $true`, and `$hyCase.Solver.CanSolve = $true` after `SimulationCases.Open($xml)`.
   - Never non-uniformly stretch exported HYSYS images (avoid `H11` distortion).
6. **Dynamic Control Hierarchy (`H22` mode)**: Main process streams (bold saturated color) > Red circular PID controllers (`TIC`/`PIC`/`LIC`/`FIC`, uniform font) > Thin dashed gray signal lines & muted energy streams; reserve `1.3×–1.5×` horizontal spacing.
7. **4-Quadrant Balance (No Diagonal Staircase Voids)**: Never place a multi-stage compression train high in the top-left and the cold box low in the bottom-right, leaving large empty voids in the bottom-left/top-right quadrants. Fold multi-stage compression/expansion trains into 2 compact rows within the same vertical band as the main cold box (`C-1/Co-1` returning left on the lower row, `C-2/Co-2/S-1` feeding right on the upper row, `Δy = 0` straight into passes) to keep all 4 quadrants balanced and aspect ratio near `1.8:1–2.3:1`.

---

## Workflows & Executable Scripts

All script paths below are relative to this skill directory (`<skill-dir>`). Set `CHROME_PATH` if Google Chrome / Microsoft Edge is installed in a custom location.

### Workflow 1: Organize an Existing Aspen HYSYS `.hsc` File (Track 1)

1. **Inspect topology, nozzles, and baseline thermodynamic metrics** (safe read-only copy):
   ```powershell
   powershell -ExecutionPolicy Bypass -File "scripts/hysys_pfd_tool.ps1" `
     -Action inspect -InputCase "path/to/case.hsc" -OutputJson "./pfd_inspect.json"
   ```
2. **Prepare clean base XML** (copies to working file, optionally swaps mismatched `LNG` passes / renames streams / hides orphan items & stray tables, verifies convergence, saves `GB18030` XML):
   ```powershell
   powershell -ExecutionPolicy Bypass -File "scripts/hysys_pfd_tool.ps1" `
     -Action prep -InputCase "path/to/case.hsc" -ConfigJson "./prep_config.json" -OutputXml "./base_topology.xml"
   ```
3. **Apply exact `<FSO>` affine layout (Scheme A `H09` slender `Sy2=2` and/or Scheme B `H18` native `1×`)**:
   ```powershell
   node "scripts/hysys_xml_layout.mjs" `
     apply --base "./base_topology.xml" --layout "./layout_schemeA.json" --out "./schemeA.xml"
   ```
4. **Re-open in HYSYS V15, re-solve, verify 4-decimal invariance, save `.hsc` + export 1:1 SVG, render HiDPI PNG**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File "scripts/hysys_pfd_tool.ps1" `
     -Action publish -InputXml "./schemeA.xml" -OutputHsc "./case_SchemeA.hsc" -OutputSvg "./case_SchemeA.svg" -VerifyJson "./verify_metrics.json"
   node "scripts/hysys_xml_layout.mjs" `
     render --svg "./case_SchemeA.svg" --png "./case_SchemeA.png" --width 1400
   ```
5. Inspect `case_SchemeA.png` via `read_file` against the minimum-bend & zero-overlap checklist before presenting. (Note: HYSYS COM/XML does not expose per-stream custom RGB colors; if the user wants `H18`-style colored cycle streams, note the 30-second GUI step `PFD -> Format -> Change Stream Color`.)

### Workflow 2: Generate or Redraw a Publication-Grade Flowsheet (Track 2)

1. Extract/verify complete topology (all units, passes, recycles, valves, separators, splits, merges) and assign semantic cycle stream IDs.
2. Author a structured flowsheet JSON (run `--schema` to view all unit types & options):
   ```bash
   node "scripts/flowsheet_renderer.mjs" --schema
   ```
3. Render SVG + 2× HiDPI PNG preview (and check console warnings for any boxed-tag span `< 58 px`, out-of-bounds margin, or diagonal quadrant imbalance):
   ```bash
   node "scripts/flowsheet_renderer.mjs" \
     --input "./flowsheet.json" --out "./preview_d40"
   ```
4. Visually inspect every rendered `.png` via `read_file` (verify zero clipping, zero text/pipe collisions, straight cold-box passes, matching legend icons, tight margins). Fix any defects before showing the user.

### Workflow 3: Export Approved Flowsheet to Editable `.pptx` and `.vsdx`

Only after preview approval (or explicit user request), export 100% native editable DrawingML shapes (`.pptx`) and Visio OPC shapes/connectors (`.vsdx`) from the same flowsheet JSON (requires Python 3 with `lxml`):

```bash
python "scripts/export_pptx_vsdx.py" \
  --input "./flowsheet.json" --pptx "./flowsheet.pptx" --vsdx "./flowsheet.vsdx"
```

---

## Mandatory Visual Self-Check Gate

Before delivering ANY figure (Track 1 or Track 2), inspect the rendered PNG via `read_file` and verify:
- [ ] **Balanced 4 quadrants & 1:1 aspect ratio** (no empty diagonal staircase voids, zero stretching; canvas margins `≥ 14 px`, no clipped bottom/right labels);
- [ ] **Collinear cold boxes** (`Δy = 0` on shared passes, identical single-pass pitch across adjacent multi-stream exchangers);
- [ ] **Zero label/pipe/frame collisions** (stream names clear of adjacent pipes, dashed frames clear of text, boxed tags have `≥ 14 px` pipe margin on both sides);
- [ ] **Minimum-bend orthogonal routing** (`H22`/`P8`-style outer rails & valve/load turns free of hooks or unnecessary crossings);
- [ ] **Accurate icons & 100% matching legend** (radial top ports + `(M)/(G)` or square drive blocks on compressors/expanders; wall-to-wall or header-cell coils on cold boxes);
- [ ] **Track 1 convergence audit** (4-decimal match on `MinApproach`, `Duty`, key `T`/`P`/`VF` vs original `.hsc`).
